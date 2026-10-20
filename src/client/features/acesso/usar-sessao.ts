import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '@/client/lib/api';

export const CHAVE_SESSAO = ['sessao'] as const;

/** Nomes e cores dos status: chegam junto com a sessão (ver `useConfigStatus`). */
export const CHAVE_CONFIG_STATUS = ['sessao', 'status'] as const;

/** Usuário logado, ou `null` se não há sessão. */
export function useSessao() {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: CHAVE_SESSAO,
    queryFn: async () => {
      const resposta = await api.auth.sessao.$get();
      if (resposta.ok) {
        const { usuario, status } = await resposta.json();
        queryClient.setQueryData(CHAVE_CONFIG_STATUS, status);
        return usuario;
      }
      if (resposta.status === 401) return null;
      throw new Error(`Falha ao consultar a sessão (${resposta.status})`);
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export type UsuarioLogado = NonNullable<ReturnType<typeof useSessao>['data']>;

export function useSair() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async () => {
      await api.auth.sair.$post();
    },
    onSettled: () => {
      queryClient.setQueryData(CHAVE_SESSAO, null);
      navigate('/entrar', { replace: true });
    },
  });
}
