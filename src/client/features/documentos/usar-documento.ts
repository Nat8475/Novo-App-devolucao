import { useQuery } from '@tanstack/react-query';
import type { Documento } from '@/shared/documentos';
import { api, lerResposta } from '@/client/lib/api';

type Consulta = Record<string, string>;

const BUSCAS = {
  comunicado: (query: Consulta) => api.documentos.comunicado.$get({ query }),
  'carga-transferencia': (query: Consulta) => api.documentos['carga-transferencia'].$get({ query }),
  'carga-venda': (query: Consulta) => api.documentos['carga-venda'].$get({ query }),
  protocolo: (query: Consulta) => api.documentos.protocolo.$get({ query }),
  'ficha-002': (query: Consulta) => api.documentos['ficha-002'].$get({ query }),
  'relacao-notas': (query: Consulta) => api.documentos['relacao-notas'].$get({ query }),
  etiquetas: (query: Consulta) => api.documentos.etiquetas.$get({ query }),
} satisfies Record<Documento, unknown>;

/** Dados que a API devolve para cada documento. */
export type DadosDocumento<D extends Documento> = Exclude<
  Awaited<ReturnType<Awaited<ReturnType<(typeof BUSCAS)[D]>>['json']>>,
  { erro: string }
>;

/** Busca os dados do documento com os mesmos parâmetros do endereço da página. */
export function useDocumento<D extends Documento>(documento: D, parametros: URLSearchParams) {
  const query = Object.fromEntries(parametros);
  return useQuery({
    queryKey: ['documentos', documento, query],
    queryFn: async () => (await lerResposta(await BUSCAS[documento](query))) as DadosDocumento<D>,
    retry: false,
  });
}

export type NotaDoDocumento = DadosDocumento<'ficha-002'>['notas'][number];
