import { useQuery } from '@tanstack/react-query';
import { api } from './api';

/** Situação do sistema (ambiente e banco). Muda raramente: carregada uma vez. */
export function useSaude() {
  return useQuery({
    queryKey: ['saude'],
    queryFn: async () => (await api.saude.$get()).json(),
    staleTime: Infinity,
  });
}
