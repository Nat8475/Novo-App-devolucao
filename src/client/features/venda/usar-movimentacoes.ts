import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DadosLocalizada, DadosReabertura, DadosVenda } from '@/shared/movimentacoes';
import { api, lerResposta } from '@/client/lib/api';

/** Motivos da venda (lista editável do Admin). */
export function useMotivosVenda() {
  return useQuery({
    queryKey: ['movimentacoes', 'motivos-venda'],
    queryFn: async () =>
      (await lerResposta(await api.movimentacoes['motivos-venda'].$get())).motivos,
  });
}

/** Transferências concluídas das notas a reabrir (aviso "continua no histórico"). */
export function useTransferenciasConcluidas(notas: number[]) {
  return useQuery({
    queryKey: ['movimentacoes', 'transferencias-concluidas', notas],
    queryFn: async () =>
      (
        await lerResposta(
          await api.movimentacoes['transferencias-concluidas'].$get({
            query: { notas: notas.join(',') },
          }),
        )
      ).transferencias,
  });
}

function useMovimentacao<D, R>(enviar: (dados: D) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: enviar,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notas'] }),
        queryClient.invalidateQueries({ queryKey: ['transferencias'] }),
      ]),
  });
}

export function useVender() {
  return useMovimentacao(async (json: DadosVenda) =>
    lerResposta(await api.movimentacoes.venda.$post({ json })),
  );
}

export function useReabrir() {
  return useMovimentacao(async (json: DadosReabertura) =>
    lerResposta(await api.movimentacoes.reabertura.$post({ json })),
  );
}

export function useLocalizar() {
  return useMovimentacao(async (json: DadosLocalizada) =>
    lerResposta(await api.movimentacoes['localizada-no-cd'].$post({ json })),
  );
}
