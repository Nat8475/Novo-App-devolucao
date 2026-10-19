import { useQuery } from '@tanstack/react-query';
import type { FiltrosAuditoria } from '@/shared/auditoria';
import { api, lerResposta } from '@/client/lib/api';

/** Filtros como texto, para a URL da tela e para a API (só os preenchidos). */
export function filtrosParaUrl(f: Partial<FiltrosAuditoria>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(f).flatMap(([k, v]) => (v === undefined || v === '' ? [] : [[k, String(v)]])),
  );
}

type ConsultaAuditoria = Parameters<typeof api.auditoria.$get>[0]['query'];

/** Uma página da auditoria (Painel Admin › Auditoria). */
export function useAuditoria(filtros: FiltrosAuditoria) {
  return useQuery({
    queryKey: ['auditoria', filtros],
    queryFn: async () =>
      lerResposta(
        await api.auditoria.$get({
          // Só os filtros preenchidos; a API aplica os padrões do mesmo schema.
          query: filtrosParaUrl(filtros) as unknown as ConsultaAuditoria,
        }),
      ),
    placeholderData: (anterior) => anterior,
  });
}

export type RegistroAuditoria = NonNullable<
  ReturnType<typeof useAuditoria>['data']
>['registros'][number];

/** Espaço usado no armazenamento de arquivos (Painel Admin › Integrações). */
export function useArmazenamento() {
  return useQuery({
    queryKey: ['armazenamento'],
    queryFn: async () => lerResposta(await api.armazenamento.$get()),
  });
}
