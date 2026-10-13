import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DadosCargo } from '@/shared/cargos';
import type { AlteracaoUsuario, NovoUsuario } from '@/shared/usuarios';
import { api, lerResposta } from '@/client/lib/api';
import { CHAVE_SESSAO } from '../acesso/usar-sessao';

export function useUsuarios() {
  return useQuery({
    queryKey: ['usuarios'],
    queryFn: async () => (await lerResposta(await api.usuarios.$get())).usuarios,
  });
}

export type UsuarioDaLista = NonNullable<ReturnType<typeof useUsuarios>['data']>[number];

export function useCargos() {
  return useQuery({
    queryKey: ['cargos'],
    queryFn: async () => (await lerResposta(await api.cargos.$get())).cargos,
  });
}

export type CargoDaLista = NonNullable<ReturnType<typeof useCargos>['data']>[number];

/** Depois de mudar usuários ou cargos, recarrega listas e a própria sessão (permissões). */
function useAoMudar() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['usuarios'] }),
      queryClient.invalidateQueries({ queryKey: ['cargos'] }),
      queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO }),
    ]);
}

export function useCriarUsuario() {
  const aoMudar = useAoMudar();
  return useMutation({
    mutationFn: async (dados: NovoUsuario) =>
      lerResposta(await api.usuarios.$post({ json: dados })),
    onSuccess: aoMudar,
  });
}

export function useAlterarUsuario() {
  const aoMudar = useAoMudar();
  return useMutation({
    mutationFn: async ({ id, ...dados }: AlteracaoUsuario & { id: number }) =>
      lerResposta(await api.usuarios[':id'].$patch({ param: { id: String(id) }, json: dados })),
    onSuccess: aoMudar,
  });
}

export function useSalvarCargo() {
  const aoMudar = useAoMudar();
  return useMutation({
    mutationFn: async ({ id, ...dados }: DadosCargo & { id?: number }) => {
      if (id) {
        await lerResposta(
          await api.cargos[':id'].$patch({ param: { id: String(id) }, json: dados }),
        );
        return { id };
      }
      return lerResposta(await api.cargos.$post({ json: dados }));
    },
    onSuccess: aoMudar,
  });
}

export function useExcluirCargo() {
  const aoMudar = useAoMudar();
  return useMutation({
    mutationFn: async (id: number) =>
      lerResposta(await api.cargos[':id'].$delete({ param: { id: String(id) } })),
    onSuccess: aoMudar,
  });
}
