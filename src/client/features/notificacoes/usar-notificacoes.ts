import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FILTROS_NOTIFICACOES, type FiltroNotificacoes } from '@/shared/notificacoes';
import { api, lerResposta } from '@/client/lib/api';

/** Avisos novos chegam sem recarregar a tela: contagem e lista aberta se atualizam neste ritmo. */
const ATUALIZAR_A_CADA = 30_000;

/** Contagem do sininho: atualiza sozinha e ao voltar para a janela. */
export function useContagemNotificacoes() {
  return useQuery({
    queryKey: ['notificacoes', 'contagem'],
    queryFn: async () => (await lerResposta(await api.notificacoes.contagem.$get())).naoLidas,
    refetchInterval: ATUALIZAR_A_CADA,
  });
}

/** Lista (no sininho aberto ou na tela Avisos): também se atualiza sozinha enquanto aparece. */
export function useNotificacoes(filtro: FiltroNotificacoes, ativo = true) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['notificacoes', 'lista', filtro],
    queryFn: async () => {
      const resposta = await lerResposta(await api.notificacoes.$get({ query: { filtro } }));
      // A bolinha do sininho mostra o mesmo número da lista que acabou de chegar.
      queryClient.setQueryData(['notificacoes', 'contagem'], resposta.naoLidas);
      return resposta;
    },
    enabled: ativo,
    refetchInterval: ATUALIZAR_A_CADA,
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
