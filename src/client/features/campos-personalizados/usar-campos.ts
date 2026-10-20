import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import type {
  AlteracaoCampo,
  EntidadeCampo,
  NovoCampo,
  ValoresCampos,
} from '@/shared/campos-personalizados';
import { api, lerResposta } from '@/client/lib/api';

const chave = (entidade: EntidadeCampo) => ['campos-personalizados', entidade];

/** Definições da entidade (ativas e desativadas), na ordem do Admin. */
export function useCamposPersonalizados(entidade: EntidadeCampo) {
  return useQuery({
    queryKey: chave(entidade),
    queryFn: async () =>
      (await lerResposta(await api['campos-personalizados'].$get({ query: { entidade } }))).campos,
  });
}

export function useSalvarCampo(entidade: EntidadeCampo) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (dados: { id: number; campo: AlteracaoCampo } | { campo: NovoCampo }) =>
      'id' in dados
        ? lerResposta(
            await api['campos-personalizados'][':id'].$patch({
              param: { id: String(dados.id) },
              json: dados.campo,
            }),
          )
        : lerResposta(await api['campos-personalizados'].$post({ json: dados.campo })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chave(entidade) }),
  });
}

export function useOrdenarCampos(entidade: EntidadeCampo) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: number[]) =>
      lerResposta(await api['campos-personalizados'].ordem.$put({ json: { entidade, ids } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: chave(entidade) }),
  });
}

/** Grava os valores de um registro; `atualizar` = consultas da tela que mostram o registro. */
export function useSalvarValoresCampos(entidade: EntidadeCampo, id: number, atualizar: QueryKey) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (valores: ValoresCampos) =>
      lerResposta(
        await api['campos-personalizados'].valores[':entidade'][':id'].$put({
          param: { entidade, id: String(id) },
          json: { valores },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: atualizar }),
  });
}
