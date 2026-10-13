import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AlteracaoFornecedor, DadosNovoFornecedor } from '@/shared/fornecedores';
import { api, lerResposta } from '@/client/lib/api';

export function useFornecedores({ habilitado = true }: { habilitado?: boolean } = {}) {
  return useQuery({
    queryKey: ['fornecedores'],
    queryFn: async () => lerResposta(await api.fornecedores.$get()),
    enabled: habilitado,
  });
}

export type FornecedorDaLista = NonNullable<
  ReturnType<typeof useFornecedores>['data']
>['fornecedores'][number];

export function useFornecedor(id: number) {
  return useQuery({
    queryKey: ['fornecedores', id],
    queryFn: async () =>
      lerResposta(await api.fornecedores[':id'].$get({ param: { id: String(id) } })),
  });
}

export type FichaFornecedor = NonNullable<ReturnType<typeof useFornecedor>['data']>;

function useAoMudar() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ['fornecedores', 'filiais', 'comerciais'].map((chave) =>
        queryClient.invalidateQueries({ queryKey: [chave] }),
      ),
    );
}

export function useCriarFornecedor() {
  const aoMudar = useAoMudar();
  return useMutation({
    mutationFn: async (dados: DadosNovoFornecedor) =>
      lerResposta(await api.fornecedores.$post({ json: dados })),
    onSuccess: aoMudar,
  });
}

export function useAlterarFornecedor(id: number) {
  const aoMudar = useAoMudar();
  return useMutation({
    mutationFn: async (dados: AlteracaoFornecedor) =>
      lerResposta(await api.fornecedores[':id'].$patch({ param: { id: String(id) }, json: dados })),
    onSuccess: aoMudar,
  });
}
