import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TipoLixeira } from '@/shared/lixeira';
import { api, lerResposta } from '@/client/lib/api';

export const CHAVE_LIXEIRA = ['lixeira'] as const;

export function useLixeira() {
  return useQuery({
    queryKey: CHAVE_LIXEIRA,
    queryFn: async () => lerResposta(await api.lixeira.$get()),
  });
}

export type ItemDaLixeira = NonNullable<ReturnType<typeof useLixeira>['data']>['itens'][number];

/** Depois de excluir ou restaurar: notas, transferências e a própria lixeira mudam. */
function useAtualizar() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [CHAVE_LIXEIRA, ['notas'], ['transferencias'], ['busca'], ['comentarios']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

export function useExcluirNotas() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (dados: { ids: number[]; motivo: string }) =>
      lerResposta(await api.lixeira.notas.$post({ json: dados })),
    onSuccess: atualizar,
  });
}

export function useExcluirItem() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (dados: { tipo: 'transferencia' | 'arquivo'; id: number; motivo: string }) =>
      lerResposta(await api.lixeira.excluir.$post({ json: dados })),
    onSuccess: atualizar,
  });
}

export function useRestaurar() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (itens: { tipo: TipoLixeira; id: number }[]) =>
      lerResposta(await api.lixeira.restaurar.$post({ json: { itens } })),
    onSuccess: atualizar,
  });
}

export function useEsvaziar() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async () => lerResposta(await api.lixeira.esvaziar.$post()),
    onSuccess: atualizar,
  });
}
