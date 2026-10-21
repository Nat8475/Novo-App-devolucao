import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import {
  pedidoExportacaoSchema,
  selecaoExportacaoSchema,
  type PedidoExportacao,
  type SelecaoExportacao,
} from '@/shared/exportacao';
import { pedidoRelatorioSchema, type PedidoRelatorio } from '@/shared/relatorios';
import { envioRelatorioSchema } from '@/shared/relatorios-config';
import { api, ErroApi, lerResposta } from '@/client/lib/api';

/** Valida na tela com o mesmo schema da API (erro com a mensagem pronta). */
function validar<S extends z.ZodType>(schema: S, valor: z.input<S>): z.output<S> {
  const r = schema.safeParse(valor);
  if (!r.success) throw new ErroApi(r.error.issues[0]?.message ?? 'Dados inválidos.', 400);
  return r.data;
}

/** Tela de relatórios: gerados, opções dos filtros e agendamentos. */
export function useRelatorios() {
  return useQuery({
    queryKey: ['relatorios'],
    queryFn: async () => lerResposta(await api.relatorios.$get()),
  });
}

export type DadosRelatorios = NonNullable<ReturnType<typeof useRelatorios>['data']>;

/** "Já existe um PDF deste período". */
export function useRelatorioExistente(pedido: PedidoRelatorio | null) {
  return useQuery({
    queryKey: ['relatorios', 'existente', pedido],
    enabled: pedido != null,
    queryFn: async () => {
      const json = validar(pedidoRelatorioSchema, pedido!);
      return (await lerResposta(await api.relatorios.existente.$post({ json }))).relatorio;
    },
  });
}

export function useGerarRelatorio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (pedido: PedidoRelatorio) =>
      lerResposta(await api.relatorios.$post({ json: validar(pedidoRelatorioSchema, pedido) })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['relatorios'] }),
  });
}

/** "Enviar por e-mail": agora ou numa data e hora. */
export function useEnviarRelatorio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (envio: z.input<typeof envioRelatorioSchema>) =>
      lerResposta(
        await api.relatorios.enviar.$post({ json: validar(envioRelatorioSchema, envio) }),
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['relatorios'] }),
  });
}

/** Endereço do PDF guardado (abre no navegador; `baixar` força o download). */
export const enderecoPdf = (id: number, baixar = false) =>
  `/api/relatorios/${id}/pdf${baixar ? '?baixar=1' : ''}`;

/** Baixa a resposta como arquivo, com o nome do cabeçalho `content-disposition`. */
export async function baixarResposta(
  resposta: {
    ok: boolean;
    status: number;
    headers: Headers;
    json(): Promise<unknown>;
    blob(): Promise<Blob>;
  },
  nomePadrao: string,
) {
  if (!resposta.ok) {
    const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string };
    throw new ErroApi(corpo.erro ?? 'Não foi possível baixar o arquivo.', resposta.status);
  }
  const nome = decodeURIComponent(
    /filename\*=UTF-8''([^;]+)/.exec(resposta.headers.get('content-disposition') ?? '')?.[1] ??
      nomePadrao,
  );
  const url = URL.createObjectURL(await resposta.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function useExcelRelatorio() {
  return useMutation({
    mutationFn: async (pedido: PedidoRelatorio) =>
      baixarResposta(
        await api.relatorios.excel.$post({ json: validar(pedidoRelatorioSchema, pedido) }),
        'relatorio.xlsx',
      ),
  });
}

// --- Exportação ---

export function useDadosExportacao(ativo: boolean) {
  return useQuery({
    queryKey: ['relatorios', 'exportacao'],
    enabled: ativo,
    queryFn: async () => lerResposta(await api.relatorios.exportacao.$get()),
  });
}

export type DadosExportacao = NonNullable<ReturnType<typeof useDadosExportacao>['data']>;

export type TabelaPdf = {
  colunas: { rotulo: string; formato?: 'moeda' | 'numero' }[];
  linhas: (string | number | null)[][];
  nome: string;
};

/** CSV e Excel baixam o arquivo; PDF devolve a tabela para imprimir. */
export function useExportar() {
  return useMutation({
    mutationFn: async (pedido: PedidoExportacao): Promise<TabelaPdf | null> => {
      const resposta = await api.relatorios.exportar.$post({
        json: validar(pedidoExportacaoSchema, pedido),
      });
      if (pedido.formato === 'pdf') return (await lerResposta(resposta)) as unknown as TabelaPdf;
      await baixarResposta(resposta, `notas.${pedido.formato}`);
      return null;
    },
  });
}

export function useSalvarSelecao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (selecao: SelecaoExportacao) =>
      lerResposta(
        await api.relatorios.selecoes.$post({ json: validar(selecaoExportacaoSchema, selecao) }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['relatorios', 'exportacao'] }),
  });
}

export function useExcluirSelecao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) =>
      lerResposta(await api.relatorios.selecoes[':id'].$delete({ param: { id: String(id) } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['relatorios', 'exportacao'] }),
  });
}

// --- Painel Admin › Integrações ---

export function useIntegracaoPdf() {
  return useQuery({
    queryKey: ['relatorios', 'integracao'],
    queryFn: async () => lerResposta(await api.relatorios.integracao.$get()),
  });
}

export function useSalvarChavePdfshift() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (apiKey: string) =>
      lerResposta(await api.relatorios.integracao.pdfshift.$put({ json: { apiKey } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['relatorios', 'integracao'] }),
  });
}

export function useTirarChavePdfshift() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => lerResposta(await api.relatorios.integracao.pdfshift.$delete()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['relatorios', 'integracao'] }),
  });
}

export function useTestarGeradorPdf() {
  return useMutation({
    mutationFn: async () => lerResposta(await api.relatorios.integracao.testar.$post()),
  });
}
