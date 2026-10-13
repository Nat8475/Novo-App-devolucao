import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CategoriaArquivo } from '@/shared/arquivos';
import type { DadosLancamentoManual, NotaDoLancamento } from '@/shared/notas';
import { api, lerResposta } from '@/client/lib/api';

/** Notas lançadas hoje (tela inicial). */
export function useLancadasHoje() {
  return useQuery({
    queryKey: ['lancamentos', 'hoje'],
    queryFn: async () => (await lerResposta(await api.lancamentos.hoje.$get())).notas,
  });
}

export type NotaLancadaHoje = NonNullable<ReturnType<typeof useLancadasHoje>['data']>[number];

/** Motivos de rejeição já usados, para sugerir (rodada 3a, tela 7). */
export function useMotivosRejeicao(habilitado: boolean) {
  return useQuery({
    queryKey: ['lancamentos', 'motivos-rejeicao'],
    queryFn: async () =>
      (await lerResposta(await api.lancamentos['motivos-rejeicao'].$get())).motivos,
    enabled: habilitado,
    staleTime: 60_000,
  });
}

export async function lerPorChave(chave: string) {
  return lerResposta(await api.leitura.chave.$post({ json: { chave } }));
}

export async function lerPorXml(xml: string) {
  return lerResposta(await api.leitura.xml.$post({ json: { xml } }));
}

export function useLancar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (notas: NotaDoLancamento[]) =>
      lerResposta(await api.lancamentos.$post({ json: { notas } })),
    onSuccess: () =>
      Promise.all(
        ['lancamentos', 'fornecedores'].map((chave) =>
          queryClient.invalidateQueries({ queryKey: [chave] }),
        ),
      ),
  });
}

export type ResultadoDoLancamento = NonNullable<ReturnType<typeof useLancar>['data']>;

/**
 * Configurações do Admin que o lançamento usa (fotos e e-mail de NFD). Lidas de novo sempre que
 * a tela abre: uma mudança no Painel Admin vale no próximo lançamento.
 */
export function useConfigLancamento() {
  return useQuery({
    queryKey: ['lancamentos', 'config'],
    queryFn: async () => lerResposta(await api.lancamentos.config.$get()),
    refetchOnMount: 'always',
  });
}

export async function enviarArquivo(arquivo: File, categoria: CategoriaArquivo) {
  return lerResposta(await api.arquivos.$post({ form: { arquivo, categoria } }));
}

/** Tira um arquivo enviado e não lançado. Falha aqui não atrapalha o lançamento. */
export function apagarArquivo(id: number) {
  void api.arquivos[':id'].$delete({ param: { id: String(id) } }).catch(() => undefined);
}

/** Fornecedores ativos do cadastro, para o lançamento manual. */
export function useBuscaFornecedores(busca: string) {
  const termo = busca.trim();
  return useQuery({
    queryKey: ['lancamentos', 'fornecedores', termo],
    queryFn: async () =>
      (await lerResposta(await api.lancamentos.fornecedores.$get({ query: { busca: termo } })))
        .fornecedores,
    enabled: termo.length >= 2,
    staleTime: 30_000,
    placeholderData: (anterior) => anterior,
  });
}

export type FornecedorDaBusca = NonNullable<
  ReturnType<typeof useBuscaFornecedores>['data']
>[number];

export function useLancarManual() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (dados: DadosLancamentoManual) =>
      lerResposta(await api.lancamentos.manual.$post({ json: dados })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['lancamentos'] }),
  });
}
