import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { descreverAparelho } from '@/shared/aparelho';
import { formatarHora } from '@/shared/formatacao';
import { Aviso } from '@/client/components/ui/aviso';
import { Button } from '@/client/components/ui/button';
import { Confirmacao } from '@/client/components/ui/confirmacao';
import { Etiqueta } from '@/client/components/ui/etiqueta';
import { api, lerResposta } from '@/client/lib/api';

const quando = (ms: number) =>
  `${new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${formatarHora(ms)}`;

/**
 * Onde a pessoa está conectada, com "Encerrar" nos outros aparelhos (ex.: celular ou coletor
 * perdido). A sessão deste aparelho sai pelo "Sair" do menu.
 */
export function Sessoes() {
  const queryClient = useQueryClient();
  const { data, error } = useQuery({
    queryKey: ['perfil', 'sessoes'],
    queryFn: async () => (await lerResposta(await api.perfil.sessoes.$get())).sessoes,
  });
  const encerrar = useMutation({
    mutationFn: async (id: string) =>
      lerResposta(await api.perfil.sessoes[':id'].$delete({ param: { id } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['perfil', 'sessoes'] }),
  });
  const [escolhida, setEscolhida] = useState<{ id: string; aparelho: string } | null>(null);

  return (
    <div className="mt-5 rounded-l border-(length:--border_w) border-line bg-surface p-5">
      <h2 className="t-h3 text-title">Onde você está conectado</h2>
      <p className="mt-1 text-[0.88rem] text-ink2">
        Perdeu um celular ou coletor? Encerre a sessão dele aqui.
      </p>
      {error && (
        <Aviso tom="alerta" className="mt-3">
          {error.message}
        </Aviso>
      )}
      <ul className="mt-3 flex flex-col">
        {data?.map((s) => {
          const aparelho = descreverAparelho(s.userAgent);
          return (
            <li
              key={s.id}
              className="flex flex-wrap items-center gap-3 border-b border-line2 py-2.5 last:border-0"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[0.9rem] font-semibold text-ink">{aparelho}</p>
                <p className="text-[0.8rem] text-ink3">
                  Último uso {quando(s.ultimoUsoEm)} · entrou {quando(s.criadaEm)}
                </p>
              </div>
              {s.atual ? (
                <Etiqueta tom="ok">Este aparelho</Etiqueta>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEscolhida({ id: s.id, aparelho })}
                >
                  <LogOut aria-hidden />
                  Encerrar
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <Confirmacao
        aberto={escolhida != null}
        aoFechar={() => {
          setEscolhida(null);
          encerrar.reset();
        }}
        titulo="Encerrar esta sessão?"
        rotuloConfirmar="Encerrar sessão"
        ocupado={encerrar.isPending}
        aoConfirmar={() =>
          escolhida && encerrar.mutate(escolhida.id, { onSuccess: () => setEscolhida(null) })
        }
      >
        {escolhida?.aparelho} vai sair do sistema e precisará entrar de novo.
        {encerrar.error && (
          <p role="alert" className="mt-2 font-medium text-err">
            {encerrar.error.message}
          </p>
        )}
      </Confirmacao>
    </div>
  );
}
