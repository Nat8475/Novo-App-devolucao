import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, lerResposta } from '@/client/lib/api';

/** Painel Admin › Modo TV: o link ativo (endereço para copiar de novo e última abertura). */
export function useLinkTv() {
  return useQuery({
    queryKey: ['links-tv'],
    queryFn: async () => lerResposta(await api['links-tv'].$get()),
  });
}

export function useGerarLinkTv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => lerResposta(await api['links-tv'].$post()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['links-tv'] }),
  });
}

export function useRevogarLinkTv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => lerResposta(await api['links-tv'].revogar.$post()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['links-tv'] }),
  });
}

/** A API respondeu que o token não existe (não adianta tentar de novo). */
export const linkInexistente = (erro: Error) => /não encontrado/i.test(erro.message);

/** Dados da TV (sem login). Atualiza sozinho no intervalo escolhido no Admin. */
export function useDadosTv(token: string) {
  return useQuery({
    queryKey: ['tv', token],
    queryFn: async () => lerResposta(await api.tv[':token'].$get({ param: { token } })),
    refetchInterval: (q) => {
      if (q.state.data?.estado === 'ativo') return q.state.data.config.atualizarMinutos * 60_000;
      // Sem dados por falha de rede ou manutenção: tenta de novo a cada minuto.
      return q.state.error && !linkInexistente(q.state.error) ? 60_000 : false;
    },
    // Sem rede por um momento: mantém os últimos dados na tela e tenta de novo.
    refetchIntervalInBackground: true,
    retry: (falhas, erro) => !linkInexistente(erro) && falhas < 3,
  });
}

export type DadosTv = Extract<
  NonNullable<ReturnType<typeof useDadosTv>['data']>,
  { estado: 'ativo' }
>;
