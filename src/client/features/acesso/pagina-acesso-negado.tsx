import { useQuery } from '@tanstack/react-query';
import { ShieldX, UserX } from 'lucide-react';
import { Avatar } from '@/client/components/avatar';
import { api } from '@/client/lib/api';
import { BotaoGoogle, LayoutAcesso } from './layout-acesso';

/**
 * "Acesso não autorizado" e "Acesso desativado" (requisitos §5.1; rodada 7).
 * Não mostra nome nem e-mail do administrador.
 */
export function PaginaAcessoNegado() {
  const { data: tentativa, isPending } = useQuery({
    queryKey: ['auth-tentativa'],
    queryFn: async () => {
      const resposta = await api.auth.tentativa.$get();
      return resposta.ok ? (await resposta.json()).tentativa : null;
    },
  });

  if (isPending) return <LayoutAcesso>{null}</LayoutAcesso>;

  const desativado = tentativa?.motivo === 'desativado';
  const Icone = desativado ? UserX : ShieldX;

  return (
    <LayoutAcesso>
      <div className="flex flex-col gap-4">
        <span
          aria-hidden
          className={
            desativado
              ? 'grid size-15 place-items-center rounded-l border-(length:--border_w) border-line bg-surface2 text-ink2'
              : 'grid size-15 place-items-center rounded-l bg-err-bg text-err'
          }
        >
          <Icone className="size-6" />
        </span>
        <h1 className="t-h2 text-[2.2rem] text-title">
          {desativado ? 'Acesso desativado' : 'Acesso não autorizado'}
        </h1>
        <p className="text-ink2">
          {desativado ? (
            <>
              O usuário <strong className="text-ink">{tentativa?.nome}</strong> foi desativado pelo
              administrador. As sessões abertas foram encerradas.
            </>
          ) : (
            <>
              Esta conta Google não está cadastrada no RMS Transben.{' '}
              <strong className="text-ink">Fale com o administrador</strong> do sistema para liberar
              o acesso.
            </>
          )}
        </p>

        {tentativa && (
          <div className="flex items-center gap-3 rounded-l border-(length:--border_w) border-line bg-surface2 px-4 py-3">
            <Avatar nome={tentativa.nome} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{tentativa.nome}</p>
              <p className="truncate text-[0.84rem] text-ink3">{tentativa.email}</p>
            </div>
          </div>
        )}

        {desativado ? (
          <p className="text-[0.9rem] text-ink2">
            Se isso foi um engano, fale com o administrador para reativar o acesso.
          </p>
        ) : (
          <div>
            <p className="t-label">O que fazer</p>
            <ol className="mt-1 list-decimal pl-5 text-[0.95rem] text-ink2">
              <li>Fale com o administrador do sistema e peça o cadastro deste e-mail.</li>
              <li>Se você usa outra conta no trabalho, entre com ela.</li>
            </ol>
          </div>
        )}

        <BotaoGoogle href="/api/auth/entrar">Entrar com outra conta</BotaoGoogle>

        {tentativa && !desativado && (
          <p className="text-[0.8rem] text-ink3">
            A tentativa foi registrada na auditoria (
            {new Date(tentativa.quando).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            })}
            ).
          </p>
        )}
      </div>
    </LayoutAcesso>
  );
}
