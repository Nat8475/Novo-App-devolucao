import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AlteracaoComercial, DadosFilial } from '@/shared/filiais';
import { api, lerResposta } from '@/client/lib/api';

export function useFiliais() {
  return useQuery({
    queryKey: ['filiais'],
    queryFn: async () => (await lerResposta(await api.filiais.$get())).filiais,
  });
}

export type FilialDaLista = NonNullable<ReturnType<typeof useFiliais>['data']>[number];

export function useComerciais() {
  return useQuery({
    queryKey: ['comerciais'],
    queryFn: async () => (await lerResposta(await api.comerciais.$get())).comerciais,
  });
}

export type ComercialDaLista = NonNullable<ReturnType<typeof useComerciais>['data']>[number];

export function useSalvarFilial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...dados }: DadosFilial & { id?: number }) =>
      id
        ? lerResposta(await api.filiais[':id'].$patch({ param: { id: String(id) }, json: dados }))
        : lerResposta(await api.filiais.$post({ json: dados })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['filiais'] }),
  });
}

export function useSalvarComercial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...dados }: AlteracaoComercial & { id?: number }) =>
      id
        ? lerResposta(
            await api.comerciais[':id'].$patch({ param: { id: String(id) }, json: dados }),
          )
        : lerResposta(await api.comerciais.$post({ json: dados })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['comerciais'] }),
        queryClient.invalidateQueries({ queryKey: ['fornecedores'] }),
      ]),
  });
}
