import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChaveConfiguracao, Configuracao } from '@/shared/configuracoes';
import type { DadosEmailFixo } from '@/shared/emails-fixos';
import type { DadosEmpresaEmissora, UsoEmpresas } from '@/shared/empresas-emissoras';
import { api, lerResposta } from '@/client/lib/api';

export function useEmailsFixos() {
  return useQuery({
    queryKey: ['emails-fixos'],
    queryFn: async () => (await lerResposta(await api['emails-fixos'].$get())).emailsFixos,
  });
}

export type EmailFixoDaLista = NonNullable<ReturnType<typeof useEmailsFixos>['data']>[number];

export function useSalvarEmailFixo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...dados }: DadosEmailFixo & { id?: number }) =>
      id
        ? lerResposta(
            await api['emails-fixos'][':id'].$patch({ param: { id: String(id) }, json: dados }),
          )
        : lerResposta(await api['emails-fixos'].$post({ json: dados })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['emails-fixos'] }),
  });
}

export function useExcluirEmailFixo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) =>
      lerResposta(await api['emails-fixos'][':id'].$delete({ param: { id: String(id) } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['emails-fixos'] }),
  });
}

export function useEmpresasEmissoras() {
  return useQuery({
    queryKey: ['empresas-emissoras'],
    queryFn: async () => (await lerResposta(await api['empresas-emissoras'].$get())).empresas,
  });
}

export type EmpresaDaLista = NonNullable<ReturnType<typeof useEmpresasEmissoras>['data']>[number];

export function useSalvarEmpresa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...dados }: DadosEmpresaEmissora & { id?: number }) =>
      id
        ? lerResposta(
            await api['empresas-emissoras'][':id'].$patch({
              param: { id: String(id) },
              json: dados,
            }),
          )
        : lerResposta(await api['empresas-emissoras'].$post({ json: dados })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['empresas-emissoras'] }),
  });
}

export function useExcluirEmpresa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) =>
      lerResposta(await api['empresas-emissoras'][':id'].$delete({ param: { id: String(id) } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['empresas-emissoras'] }),
  });
}

export function useUsoEmpresas() {
  return useQuery({
    queryKey: ['configuracoes', 'documentosEmpresas'],
    queryFn: async () =>
      (
        await lerResposta(
          await api.configuracoes[':chave'].$get({ param: { chave: 'documentosEmpresas' } }),
        )
      ).valor as UsoEmpresas,
  });
}

export function useSalvarUsoEmpresas() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (uso: UsoEmpresas) =>
      lerResposta(
        await api.configuracoes[':chave'].$put({
          param: { chave: 'documentosEmpresas' },
          json: uso,
        }),
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['configuracoes', 'documentosEmpresas'] }),
  });
}

/** Lê uma configuração do Painel Admin, com os padrões preenchidos. */
export function useConfiguracao<C extends ChaveConfiguracao>(chave: C) {
  return useQuery({
    queryKey: ['configuracoes', chave],
    queryFn: async () =>
      (await lerResposta(await api.configuracoes[':chave'].$get({ param: { chave } })))
        .valor as Configuracao<C>,
  });
}

/** Grava uma configuração do Painel Admin (a API valida e registra na auditoria). */
export function useSalvarConfiguracao<C extends ChaveConfiguracao>(chave: C) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (valor: Configuracao<C>) =>
      lerResposta(await api.configuracoes[':chave'].$put({ param: { chave }, json: valor })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['configuracoes', chave] }),
        // O lançamento usa as configurações de fotos e de e-mail.
        queryClient.invalidateQueries({ queryKey: ['lancamentos', 'config'] }),
        // Aviso geral, identidade e organização do menu chegam às telas por /api/sistema.
        queryClient.invalidateQueries({ queryKey: ['sistema'] }),
      ]),
  });
}

/** Painel Admin › Integrações: estado do Meu DANFE (chave mascarada, modo, consumo). */
export function useIntegracoes() {
  return useQuery({
    queryKey: ['integracoes'],
    queryFn: async () => lerResposta(await api.integracoes.$get()),
  });
}

export type EstadoMeuDanfe = NonNullable<ReturnType<typeof useIntegracoes>['data']>['meuDanfe'];

export type EstadoGmail = NonNullable<ReturnType<typeof useIntegracoes>['data']>['gmail'];

export function useDesconectarGmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => lerResposta(await api.integracoes.gmail.$delete()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['integracoes'] }),
  });
}

/** "Enviar teste": uma mensagem curta para quem está testando. */
export function useTestarGmail() {
  return useMutation({
    mutationFn: async () => lerResposta(await api.integracoes.gmail.testar.$post()),
  });
}

export function useSalvarChaveMeuDanfe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (apiKey: string) =>
      lerResposta(await api.integracoes['meu-danfe'].$put({ json: { apiKey } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['integracoes'] }),
  });
}

export function useTirarChaveMeuDanfe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => lerResposta(await api.integracoes['meu-danfe'].$delete()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['integracoes'] }),
  });
}

/** Testa a chave digitada (antes de salvar) ou a que está em uso. */
export function useTestarMeuDanfe() {
  return useMutation({
    mutationFn: async (apiKey?: string) =>
      lerResposta(await api.integracoes['meu-danfe'].testar.$post({ json: { apiKey } })),
  });
}

/** Painel Admin › Cloudflare: ambiente, banco, arquivos, segredos e token do uso. */
export function useCloudflare() {
  return useQuery({
    queryKey: ['cloudflare'],
    queryFn: async () => lerResposta(await api.cloudflare.$get()),
  });
}

/** Uso do mês: lido da Cloudflare só quando a tela pede (pode demorar ou falhar). */
export function useUsoCloudflare() {
  return useQuery({
    queryKey: ['cloudflare', 'uso'],
    queryFn: async () => lerResposta(await api.cloudflare.uso.$get()),
    retry: false,
  });
}

export function useSalvarCredencialCloudflare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (credencial: { apiToken: string; accountId: string }) =>
      lerResposta(await api.cloudflare.credencial.$put({ json: credencial })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cloudflare'] }),
  });
}

export function useTirarCredencialCloudflare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => lerResposta(await api.cloudflare.credencial.$delete()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cloudflare'] }),
  });
}
