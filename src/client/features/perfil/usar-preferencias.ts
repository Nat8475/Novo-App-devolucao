import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Preferencias } from '@/shared/preferencias';
import { api, lerResposta } from '@/client/lib/api';
import { CHAVE_SESSAO, type UsuarioLogado } from '../acesso/usar-sessao';

/** Salva preferências na conta e aplica na hora. */
export function useSalvarPreferencias() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (alteracao: Partial<Preferencias>) => {
      const resposta = await api.perfil.preferencias.$patch({ json: alteracao });
      const dados = await resposta.json();
      if ('erro' in dados) throw new Error(dados.erro);
      return dados.preferencias;
    },
    onSuccess: (preferencias) => {
      queryClient.setQueryData<UsuarioLogado | null>(CHAVE_SESSAO, (usuario) =>
        usuario ? { ...usuario, preferencias } : usuario,
      );
    },
  });
}

/** Envia ou troca a imagem da assinatura dos e-mails (requisitos §6.5). */
export function useSalvarAssinatura() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (arquivo: File) =>
      lerResposta(await api.perfil.assinatura.$put({ form: { arquivo } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO }),
  });
}

export function useRemoverAssinatura() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => lerResposta(await api.perfil.assinatura.$delete()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO }),
  });
}
