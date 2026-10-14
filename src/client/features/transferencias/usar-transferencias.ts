import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DadosReagendar,
  FiltrosTransferencias,
  FormNovaTransferencia,
} from '@/shared/transferencias';
import { api, ErroApi, lerResposta } from '@/client/lib/api';

/** Filtros como texto, para a URL e a consulta (só os preenchidos). */
export function filtrosParaQuery(filtros: Partial<FiltrosTransferencias>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filtros)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => [k, String(v)]),
  );
}

export function useTransferencias(filtros: Partial<FiltrosTransferencias>) {
  const query = filtrosParaQuery(filtros);
  return useQuery({
    queryKey: ['transferencias', 'lista', query],
    queryFn: async () => lerResposta(await api.transferencias.$get({ query: query as never })),
    placeholderData: keepPreviousData,
  });
}

export type ListaTransferencias = NonNullable<ReturnType<typeof useTransferencias>['data']>;
export type TransferenciaDaLista = ListaTransferencias['transferencias'][number];

export function useTransferencia(id: number | null) {
  return useQuery({
    queryKey: ['transferencias', id],
    queryFn: async () =>
      lerResposta(await api.transferencias[':id'].$get({ param: { id: String(id) } })),
    enabled: id !== null,
    retry: (tentativas, erro) =>
      !(erro instanceof ErroApi && erro.status === 404) && tentativas < 3,
  });
}

export type DetalheDaTransferencia = NonNullable<ReturnType<typeof useTransferencia>['data']>;

export function usePrepararTransferencia(pedido: { notas?: number[]; fornecedorId?: number }) {
  const query = filtrosParaQuery({
    notas: pedido.notas?.join(','),
    fornecedorId: pedido.fornecedorId,
  } as never);
  return useQuery({
    queryKey: ['transferencias', 'preparar', query],
    queryFn: async () =>
      lerResposta(await api.transferencias.preparar.$get({ query: query as never })),
    placeholderData: keepPreviousData,
  });
}

export type PreparoTransferencia = NonNullable<ReturnType<typeof usePrepararTransferencia>['data']>;

/** Onde está a nota (transferência atual ou última). */
export function useTransferenciaDaNota(notaId: number, habilitado = true) {
  return useQuery({
    queryKey: ['transferencias', 'da-nota', notaId],
    queryFn: async () =>
      lerResposta(
        await api.transferencias['da-nota'][':notaId'].$get({
          param: { notaId: String(notaId) },
        }),
      ),
    enabled: habilitado,
    retry: false,
  });
}

/** Depois de mudar uma transferência: listas de transferências e de notas desatualizam. */
function useAtualizar() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['transferencias'] }),
      queryClient.invalidateQueries({ queryKey: ['notas'] }),
    ]);
}

export function useCriarTransferencia() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (dados: FormNovaTransferencia) =>
      lerResposta(await api.transferencias.$post({ json: dados as never })),
    onSuccess: atualizar,
  });
}

export function useReagendar(id: number) {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (dados: Partial<DadosReagendar>) =>
      lerResposta(
        await api.transferencias[':id'].reagendar.$post({
          param: { id: String(id) },
          json: dados as never,
        }),
      ),
    onSuccess: atualizar,
  });
}

export function useCancelar(id: number) {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (motivo: string) =>
      lerResposta(
        await api.transferencias[':id'].cancelar.$post({
          param: { id: String(id) },
          json: { motivo },
        }),
      ),
    onSuccess: atualizar,
  });
}

export type ComprovanteEscolhido = { tipo: 'canhoto' | 'comunicado'; arquivo: File };

export function useRegistrarEntrega(id: number) {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (dados: {
      entregueEm: string;
      recebedor: string;
      observacao: string;
      comprovantes: ComprovanteEscolhido[];
    }) => {
      const canhoto = dados.comprovantes.filter((c) => c.tipo === 'canhoto').map((c) => c.arquivo);
      const comunicado = dados.comprovantes
        .filter((c) => c.tipo === 'comunicado')
        .map((c) => c.arquivo);
      return lerResposta(
        await api.transferencias[':id'].entrega.$post({
          param: { id: String(id) },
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
    onSuccess: atualizar,
  });
}

export function useRegistrarProtocolo() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: async (transferencias: number[]) =>
      lerResposta(await api.transferencias.protocolo.$post({ json: { transferencias } })),
    onSuccess: atualizar,
  });
}

/** Endereço do arquivo do comprovante. */
export function enderecoComprovante(transferenciaId: number, comprovanteId: number) {
  return `/api/transferencias/${transferenciaId}/comprovantes/${comprovanteId}`;
}

/** "Frota 2856/1365" ou nada. */
export function textoFrota(frota: readonly string[]) {
  const texto = frota.filter(Boolean).join('/');
  return texto ? `Frota ${texto}` : '';
}
