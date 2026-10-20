import { skipToken, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { StatusNota } from '@/shared/notas';
import { nomesDosStatus, type StatusConfig } from '@/shared/status-config';
import { CHAVE_CONFIG_STATUS } from '../acesso/usar-sessao';

/**
 * Nomes e cores dos status (Painel Admin › Listas editáveis). Não faz requisição própria:
 * chegam com a sessão (`GET /api/auth/sessao`) e se atualizam quando ela é recarregada.
 * Sem sessão (telas públicas), valem os padrões.
 */
export function useConfigStatus(): StatusConfig | null {
  const { data } = useQuery<StatusConfig>({
    queryKey: CHAVE_CONFIG_STATUS,
    queryFn: skipToken,
    staleTime: Infinity,
  });
  return data ?? null;
}

/** Nome exibido de cada status da nota. */
export function useNomesStatus(): Record<StatusNota, string> {
  const config = useConfigStatus();
  return useMemo(() => nomesDosStatus(config), [config]);
}
