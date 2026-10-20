import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, lerResposta } from '@/client/lib/api';
import { Button } from '@/client/components/ui/button';

/**
 * Admin › Usuários (rodada 7, tela 7): quando a pessoa concluiu o tour e o botão que o
 * reapresenta no próximo acesso.
 */
export function ReapresentarTour({ usuarioId }: { usuarioId: number }) {
  const queryClient = useQueryClient();
  const chave = ['ajuda', 'tour', usuarioId];
  const param = { id: String(usuarioId) };
  const { data } = useQuery({
    queryKey: chave,
    queryFn: async () => lerResposta(await api.ajuda.tour[':id'].$get({ param })),
  });
  const reapresentar = useMutation({
    mutationFn: async () => lerResposta(await api.ajuda.tour[':id'].reapresentar.$post({ param })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chave }),
  });

  const concluidoEm = data?.concluidoEm ?? null;
  return (
    <section aria-labelledby="ajuda-usuario" className="flex flex-col gap-2">
      <p id="ajuda-usuario" className="text-[0.9rem] font-semibold text-ink">
        Ajuda
      </p>
      <p className="text-[0.84rem] text-ink2">
        {!data
          ? 'Consultando o tour…'
          : concluidoEm
            ? `Tour do primeiro acesso concluído em ${new Date(concluidoEm).toLocaleDateString('pt-BR')}.`
            : 'O tour aparece no próximo acesso.'}
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        disabled={!concluidoEm || reapresentar.isPending}
        onClick={() => reapresentar.mutate()}
      >
        Reapresentar o tour no próximo acesso
      </Button>
      <p className="text-[0.8rem] text-ink3">
        Útil quando a pessoa muda de cargo ou quando uma tela muda bastante.
      </p>
      {reapresentar.error && (
        <p role="alert" className="text-[0.84rem] font-medium text-err">
          {reapresentar.error.message}
        </p>
      )}
    </section>
  );
}
