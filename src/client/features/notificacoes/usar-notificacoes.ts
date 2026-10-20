import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FILTROS_NOTIFICACOES, type FiltroNotificacoes } from '@/shared/notificacoes';
import { api, lerResposta } from '@/client/lib/api';

/** Contagem do sininho: atualiza a cada minuto e ao voltar para a janela. */
export function useContagemNotificacoes() {
  return useQuery({
    queryKey: ['notificacoes', 'contagem'],
    queryFn: async () => (await lerResposta(await api.notificacoes.contagem.$get())).naoLidas,
    refetchInterval: 60_000,
  });
}

export function useNotificacoes(filtro: FiltroNotificacoes, ativo = true) {
  return useQuery({
    queryKey: ['notificacoes', 'lista', filtro],
    queryFn: async () => lerResposta(await api.notificacoes.$get({ query: { filtro } })),
    enabled: ativo,
  });
}

export type NotificacaoDaLista = NonNullable<
  ReturnType<typeof useNotificacoes>['data']
>['notificacoes'][number];

/** Marca as escolhidas ou, sem ids, todas como lidas. */
export function useMarcarLidas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids?: number[]) =>
      lerResposta(await api.notificacoes.lidas.$post({ json: ids ? { ids } : {} })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notificacoes'] }),
  });
}

export const ABAS_NOTIFICACOES = Object.entries(FILTROS_NOTIFICACOES).map(([valor, titulo]) => ({
  valor: valor as FiltroNotificacoes,
  titulo,
}));
