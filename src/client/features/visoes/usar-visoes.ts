import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import type { ajustesVisaoSchema, atualizarVisaoSchema, novaVisaoSchema } from '@/shared/visoes';
import { api, lerResposta } from '@/client/lib/api';

const CHAVE = ['visoes'];

/**
 * Visões que a pessoa vê na lista de notas, na ordem dela (requisitos §16.2). `habilitado` é
 * falso para quem não pode ver as notas (ex.: o menu de um cargo sem "Consultar").
 */
export function useVisoes(habilitado = true) {
  return useQuery({
    queryKey: CHAVE,
    queryFn: async () => lerResposta(await api.visoes.$get()),
    enabled: habilitado,
  });
}

/** Quantas notas cada aba de visão mostra (rodada 8). Volta a contar quando as visões mudam. */
export function useContadoresVisoes(habilitado: boolean) {
  return useQuery({
    queryKey: [...CHAVE, 'contadores'],
    queryFn: async () => (await lerResposta(await api.visoes.contadores.$get())).contadores,
    enabled: habilitado,
  });
}

export type DadosVisoes = NonNullable<ReturnType<typeof useVisoes>['data']>;
export type Visao = DadosVisoes['visoes'][number];

function useAtualizar() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: CHAVE });
}

export function useCriarVisao() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (dados: z.input<typeof novaVisaoSchema>) =>
      lerResposta(await api.visoes.$post({ json: dados as never })),
    onSuccess: atualizar,
  });
}

/** "Salvar alterações": grava na visão os filtros, colunas, ordem e modo da lista aberta. */
export function useAtualizarVisao() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async ({ id, ...dados }: { id: number } & z.input<typeof atualizarVisaoSchema>) =>
      lerResposta(
        await api.visoes[':id'].filtros.$put({ param: { id: String(id) }, json: dados as never }),
      ),
    onSuccess: atualizar,
  });
}

export function useRenomearVisao() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async ({ id, nome }: { id: number; nome: string }) =>
      lerResposta(await api.visoes[':id'].$patch({ param: { id: String(id) }, json: { nome } })),
    onSuccess: atualizar,
  });
}

export function useExcluirVisao() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (id: number) =>
      lerResposta(await api.visoes[':id'].$delete({ param: { id: String(id) } })),
    onSuccess: atualizar,
  });
}

/** Aba visível, favorito e visão inicial da pessoa. Muda na tela antes de o servidor responder. */
export function useAjustarVisao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...ajustes }: { id: number } & z.input<typeof ajustesVisaoSchema>) =>
      lerResposta(
        await api.visoes[':id'].ajustes.$patch({ param: { id: String(id) }, json: ajustes }),
      ),
    onMutate: ({ id, ...ajustes }) => {
      queryClient.setQueryData<DadosVisoes>(CHAVE, (dados) =>
        dados
          ? {
              ...dados,
              visoes: dados.visoes.map((v) =>
                v.id === id ? { ...v, ...ajustes } : ajustes.inicial ? { ...v, inicial: false } : v,
              ),
            }
          : dados,
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

/** Nova ordem das abas (mostra na hora). */
export function useOrdenarVisoes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: number[]) =>
      lerResposta(await api.visoes.ordem.$put({ json: { ids } })),
    onMutate: (ids) => {
      queryClient.setQueryData<DadosVisoes>(CHAVE, (dados) =>
        dados
          ? {
              ...dados,
              visoes: [...dados.visoes].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)),
            }
          : dados,
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CHAVE }),
  });
}

/** Visões publicadas por todos (Painel Admin). */
export function useVisoesPublicadas() {
  return useQuery({
    queryKey: [...CHAVE, 'publicadas'],
    queryFn: async () => lerResposta(await api.visoes.publicadas.$get()),
  });
}
