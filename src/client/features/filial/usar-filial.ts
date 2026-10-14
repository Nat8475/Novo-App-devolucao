import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DadosEntrega } from '@/shared/transferencias';
import { api, lerResposta } from '@/client/lib/api';

/** Página da filial (sem login): estado do link e dados da transferência. */
export function usePaginaFilial(token: string) {
  return useQuery({
    queryKey: ['filial', token],
    queryFn: async () => lerResposta(await api.filial[':token'].$get({ param: { token } })),
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export type DadosPaginaFilial = NonNullable<ReturnType<typeof usePaginaFilial>['data']>;

export type FotoFilial = { tipo: 'canhoto' | 'comunicado'; arquivo: File };

export function useConfirmarEntregaFilial(token: string) {
  return useMutation({
    mutationFn: async (dados: DadosEntrega & { fotos: FotoFilial[] }) => {
      const canhoto = dados.fotos.filter((f) => f.tipo === 'canhoto').map((f) => f.arquivo);
      const comunicado = dados.fotos.filter((f) => f.tipo === 'comunicado').map((f) => f.arquivo);
      return lerResposta(
        await api.filial[':token'].confirmar.$post({
          param: { token },
          form: {
            entregueEm: dados.entregueEm,
            recebedor: dados.recebedor,
            observacao: dados.observacao,
            ...(canhoto.length ? { canhoto } : {}),
            ...(comunicado.length ? { comunicado } : {}),
          },
        }),
      );
    },
  });
}

// --- Matriz: cartão "Link da filial" ---------------------------------------------------------

export function useLinkFilial(transferenciaId: number) {
  return useQuery({
    queryKey: ['transferencias', transferenciaId, 'link-filial'],
    queryFn: async () =>
      lerResposta(
        await api['links-filial'].transferencia[':id'].$get({
          param: { id: String(transferenciaId) },
        }),
      ),
  });
}

export type SituacaoDoLink = NonNullable<ReturnType<typeof useLinkFilial>['data']>;

/** Depois de mudar o link ou a confirmação: o detalhe e as listas desatualizam. */
function useAtualizar() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['transferencias'] }),
      queryClient.invalidateQueries({ queryKey: ['notas'] }),
    ]);
}

export function useCriarLinkFilial(transferenciaId: number) {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async () =>
      lerResposta(
        await api['links-filial'].transferencia[':id'].$post({
          param: { id: String(transferenciaId) },
        }),
      ),
    onSuccess: atualizar,
  });
}

export function useRevogarLinkFilial(transferenciaId: number) {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async () =>
      lerResposta(
        await api['links-filial'].transferencia[':id'].revogar.$post({
          param: { id: String(transferenciaId) },
        }),
      ),
    onSuccess: atualizar,
  });
}

export function useValidarConfirmacao() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async ({ id, ...correcao }: Partial<DadosEntrega> & { id: number }) =>
      lerResposta(
        await api['links-filial'].confirmacoes[':id'].validar.$post({
          param: { id: String(id) },
          json: correcao,
        }),
      ),
    onSuccess: atualizar,
  });
}

export function useRecusarConfirmacao() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async ({ id, motivo }: { id: number; motivo: string }) =>
      lerResposta(
        await api['links-filial'].confirmacoes[':id'].recusar.$post({
          param: { id: String(id) },
          json: { motivo },
        }),
      ),
    onSuccess: atualizar,
  });
}
