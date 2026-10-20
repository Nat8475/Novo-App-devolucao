import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { FiltrosDashboard, IdBloco, PeriodoDashboard } from '@/shared/dashboard';
import { api, lerResposta } from '@/client/lib/api';

/** Remove os filtros vazios e passa os números a texto, como a URL. */
function paraQuery(valores: Record<string, string | number | undefined>) {
  return Object.fromEntries(
    Object.entries(valores)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => [k, String(v)]),
  );
}

/** Blocos de uma visão do dashboard; só os ligados são calculados. Atualiza a cada 5 minutos. */
export function useDashboard(
  filtros: FiltrosDashboard & { periodo: PeriodoDashboard },
  blocos: IdBloco[],
) {
  const query = paraQuery({ ...filtros, blocos: blocos.join(',') });
  return useQuery({
    queryKey: ['dashboard', query],
    queryFn: async () =>
      lerResposta(
        await api.dashboard.$get({
          query: query as typeof query & { visao: FiltrosDashboard['visao']; blocos: string },
        }),
      ),
    enabled: blocos.length > 0,
    placeholderData: keepPreviousData,
    refetchInterval: 5 * 60_000,
  });
}

export function useOpcoesDashboard() {
  return useQuery({
    queryKey: ['dashboard', 'opcoes'],
    queryFn: async () => lerResposta(await api.dashboard.opcoes.$get()),
    staleTime: 5 * 60_000,
  });
}

export function useFichaFornecedor(id: number) {
  return useQuery({
    queryKey: ['dashboard', 'fornecedor', id],
    queryFn: async () =>
      lerResposta(await api.dashboard.fornecedores[':id'].$get({ param: { id: String(id) } })),
  });
}

export function useProdutividade(periodo: PeriodoDashboard) {
  return useQuery({
    queryKey: ['dashboard', 'produtividade', periodo],
    queryFn: async () =>
      lerResposta(await api.dashboard.produtividade.$get({ query: { periodo } })),
  });
}

export function useConsumo() {
  return useQuery({
    queryKey: ['dashboard', 'consumo'],
    queryFn: async () => lerResposta(await api.dashboard.consumo.$get()),
  });
}
