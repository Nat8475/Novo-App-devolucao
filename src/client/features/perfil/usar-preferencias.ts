import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AlteracaoPreferencias, ChavePreferencia } from '@/shared/preferencias';
import { api, lerResposta } from '@/client/lib/api';
import { CHAVE_SESSAO, type UsuarioLogado } from '../acesso/usar-sessao';

/**
 * Salva preferências na conta e aplica na hora. Só as opções enviadas mudam; `null` volta a
 * opção ao padrão.
 */
export function useSalvarPreferencias() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (alteracao: AlteracaoPreferencias) => {
      const resposta = await api.perfil.preferencias.$patch({ json: alteracao });
      const dados = await resposta.json();
      if ('erro' in dados) throw new Error(dados.erro);
      return dados.preferencias;
    },
    // Aplica na hora: a próxima gravação (ex.: fechar a dica logo depois de concluir o tour) já
    // parte do valor novo, em vez de mandar de volta o antigo. `null` (padrão) espera o servidor.
    onMutate: (alteracao) => {
      const mudancas = Object.fromEntries(Object.entries(alteracao).filter(([, v]) => v !== null));
      queryClient.setQueryData<UsuarioLogado | null>(CHAVE_SESSAO, (usuario) =>
        usuario ? { ...usuario, preferencias: { ...usuario.preferencias, ...mudancas } } : usuario,
      );
    },
    onSuccess: (preferencias) => {
      queryClient.setQueryData<UsuarioLogado | null>(CHAVE_SESSAO, (usuario) =>
        usuario ? { ...usuario, preferencias } : usuario,
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO }),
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

/**
 * Padrões do Admin (o que vale ao "Voltar ao padrão") e opções travadas por ele, que aparecem com
 * o cadeado "definido pelo Admin".
 */
export function usePadroesPreferencias(habilitado = true) {
  const consulta = useQuery({
    enabled: habilitado,
    queryKey: ['perfil', 'padroes'],
    queryFn: async () => lerResposta(await api.perfil.padroes.$get()),
    staleTime: 5 * 60_000,
  });
  const travadas = new Set<ChavePreferencia>(consulta.data?.travadas ?? []);
  return { ...consulta, travada: (chave: ChavePreferencia) => travadas.has(chave) };
}
