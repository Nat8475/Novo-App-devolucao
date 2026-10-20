import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { formatarDiaHora, formatarHora } from '@/shared/formatacao';
import { FaixaAviso } from '@/client/features/sistema/faixa-aviso';
import { useSistemaPublico, useSituacaoManutencao } from '@/client/features/sistema/usar-sistema';
import { api } from '@/client/lib/api';
import { BotaoGoogle, LayoutAcesso } from './layout-acesso';
import { useSessao } from './usar-sessao';

const MENSAGENS_ERRO: Record<string, string> = {
  cancelado: 'O login com Google foi cancelado. Clique em "Entrar com Google" para tentar de novo.',
  falhou:
    'Não foi possível entrar com o Google. Tente de novo; se continuar, fale com o administrador.',
  indisponivel: 'O login ainda não está configurado neste ambiente. Fale com o administrador.',
};

/** Login (requisitos §5.1; rodada 7). */
export function PaginaEntrar() {
  const [parametros] = useSearchParams();
  const sessao = useSessao();
  const [manter, setManter] = useState(false);
  const { data: config } = useQuery({
    queryKey: ['auth-config'],
    queryFn: async () => (await api.auth.config.$get()).json(),
  });
  const { data: sistema } = useSistemaPublico();
  const manutencao = sistema?.manutencao;
  const situacao = useSituacaoManutencao(manutencao);

  if (sessao.data) return <Navigate to="/" replace />;

  const erro =
    MENSAGENS_ERRO[parametros.get('erro') ?? ''] ??
    (config?.modo === 'indisponivel' ? MENSAGENS_ERRO.indisponivel : null);

  return (
    <LayoutAcesso>
      <div className="flex flex-col items-center gap-6 text-center">
        <div>
          <h1 className="t-h2 text-[2.2rem] text-title">Entrar</h1>
          <p className="mt-2 text-ink2">Use a conta Google cadastrada pelo administrador.</p>
        </div>

        {erro && (
          <p
            role="alert"
            className="w-full rounded-m border-(length:--border_w) border-err bg-err-bg px-4 py-3 text-left text-[0.9rem] text-err"
          >
            {erro}
          </p>
        )}

        {sistema?.avisoLogin && (
          <FaixaAviso
            tipo={sistema.avisoLogin.tipo}
            texto={sistema.avisoLogin.texto}
            className="w-full rounded-m text-left"
          />
        )}

        {situacao !== 'nenhuma' && manutencao?.inicio != null && manutencao.fim != null && (
          <FaixaAviso
            tipo="manutencao"
            texto={
              situacao === 'em-andamento'
                ? `Sistema em manutenção até ${formatarHora(manutencao.fim)}: só o administrador consegue usar agora.`
                : `Manutenção programada: o sistema fica fora do ar de ${formatarDiaHora(manutencao.inicio)} até ${formatarHora(manutencao.fim)}.`
            }
            className="w-full rounded-m text-left"
          />
        )}

        {config?.modo === 'simulado' && (
          <p className="w-full rounded-m border-(length:--border_w) border-warn bg-warn-bg px-4 py-3 text-left text-[0.9rem] text-warn">
            <strong>Login simulado.</strong> O Google ainda não está configurado: na próxima tela
            você informa o e-mail. Não funciona na produção.
          </p>
        )}

        <BotaoGoogle href={`/api/auth/entrar${manter ? '?manter=1' : ''}`}>
          Entrar com Google
        </BotaoGoogle>

        {config?.permitirManterConectado && (
          <label className="flex items-center gap-2 text-[0.9rem] text-ink2">
            <input
              type="checkbox"
              checked={manter}
              onChange={(e) => setManter(e.target.checked)}
              className="size-4 accent-(--primary)"
            />
            Manter conectado neste computador
          </label>
        )}

        <p className="max-w-sm text-[0.84rem] text-ink3">
          Acesso restrito à equipe da Matriz. Se o seu e-mail não estiver cadastrado, fale com o
          administrador do sistema.
        </p>
      </div>
    </LayoutAcesso>
  );
}
