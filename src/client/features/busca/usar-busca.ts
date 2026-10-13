import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { interpretarBusca } from '@/shared/busca';
import { api, lerResposta } from '@/client/lib/api';

const chaveBusca = (q: string) => ['busca', q] as const;

async function consultar(q: string) {
  return lerResposta(await api.busca.$get({ query: { q } }));
}

export type ResultadoBusca = Awaited<ReturnType<typeof consultar>>;

/** Resultados da busca rápida, consultados depois de uma pausa na digitação. */
export function useBusca(texto: string) {
  const [termo, setTermo] = useState(texto.trim());
  useEffect(() => {
    const espera = setTimeout(() => setTermo(texto.trim()), 200);
    return () => clearTimeout(espera);
  }, [texto]);

  const habilitado = interpretarBusca(termo).tipo !== 'vazio';
  const consulta = useQuery({
    queryKey: chaveBusca(termo),
    queryFn: () => consultar(termo),
    enabled: habilitado,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
  return {
    ...consulta,
    /** O texto digitado ainda não foi consultado (pausa ou consulta em andamento). */
    atualizando: habilitado && (termo !== texto.trim() || consulta.isFetching),
    habilitado: interpretarBusca(texto).tipo !== 'vazio',
  };
}

/** Consulta na hora, sem esperar a pausa (leitura do código de barras seguida de Enter). */
export function useBuscarAgora() {
  const queryClient = useQueryClient();
  return (texto: string) =>
    queryClient.fetchQuery({
      queryKey: chaveBusca(texto.trim()),
      queryFn: () => consultar(texto.trim()),
      staleTime: 30_000,
    });
}
