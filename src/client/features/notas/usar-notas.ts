import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FiltrosNotas } from '@/shared/lista-notas';
import { api, ErroApi, lerResposta } from '@/client/lib/api';

/** Filtros como texto, para a URL e a consulta (só os que mudam algo). */
export function filtrosParaQuery(filtros: FiltrosNotas): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filtros)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => [k, String(v)]),
  );
}

export function useNotas(filtros: FiltrosNotas) {
  const query = filtrosParaQuery(filtros);
  return useQuery({
    queryKey: ['notas', 'lista', query],
    // O servidor completa os padrões e ignora valor inválido; aqui vai só o que mudou.
    queryFn: async () => lerResposta(await api.notas.$get({ query: query as never })),
    placeholderData: keepPreviousData,
  });
}

export type ListaNotas = NonNullable<ReturnType<typeof useNotas>['data']>;
export type NotaDaLista = ListaNotas['notas'][number];

export function useNota(id: number | null) {
  return useQuery({
    queryKey: ['notas', id],
    queryFn: async () => lerResposta(await api.notas[':id'].$get({ param: { id: String(id) } })),
    enabled: id !== null,
    // Nota que não existe não aparece tentando de novo: mostra logo "Nota não encontrada".
    retry: (tentativas, erro) =>
      !(erro instanceof ErroApi && erro.status === 404) && tentativas < 3,
  });
}

export type DetalheDaNota = NonNullable<ReturnType<typeof useNota>['data']>;

/** Busca o XML da nota manual e as diferenças com o digitado (rodada 3a, tela 6). */
export function useXmlEncontrado(id: number, habilitado: boolean) {
  return useQuery({
    queryKey: ['notas', id, 'xml-encontrado'],
    queryFn: async () =>
      lerResposta(await api.notas[':id']['xml-encontrado'].$get({ param: { id: String(id) } })),
    enabled: habilitado,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useCompletarComXml(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (campos: string[]) =>
      lerResposta(
        await api.notas[':id'].completar.$post({
          param: { id: String(id) },
          json: { campos: campos as never },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notas'] }),
  });
}
