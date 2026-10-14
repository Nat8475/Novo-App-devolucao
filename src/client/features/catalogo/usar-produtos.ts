import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AlteracaoProduto, DadosNovoProduto } from '@/shared/produtos';
import { api, lerResposta } from '@/client/lib/api';

export function useProdutos() {
  return useQuery({
    queryKey: ['produtos'],
    queryFn: async () => lerResposta(await api.produtos.$get({ query: {} })),
  });
}

export type ProdutoDaLista = NonNullable<
  ReturnType<typeof useProdutos>['data']
>['produtos'][number];

function useAoMudar() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['produtos'] });
}

export function useCriarProduto() {
  const aoMudar = useAoMudar();
  return useMutation({
    mutationFn: async (dados: DadosNovoProduto) =>
      lerResposta(await api.produtos.$post({ json: dados })),
    onSuccess: aoMudar,
  });
}

export function useAlterarProduto(id: number) {
  const aoMudar = useAoMudar();
  return useMutation({
    mutationFn: async (dados: AlteracaoProduto) =>
      lerResposta(await api.produtos[':id'].$patch({ param: { id: String(id) }, json: dados })),
    onSuccess: aoMudar,
  });
}

export function useExcluirProduto(id: number) {
  const aoMudar = useAoMudar();
  return useMutation({
    mutationFn: async () =>
      lerResposta(await api.produtos[':id'].$delete({ param: { id: String(id) } })),
    onSuccess: aoMudar,
  });
}
