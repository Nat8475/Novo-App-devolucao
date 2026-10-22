import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AbaHistoricoEmails } from '@/shared/emails/envio';
import { api, lerResposta } from '@/client/lib/api';
import { tentarDeNovo } from './enviar-emails';

/** Destinatários e cadastro dos fornecedores, para a prévia antes de lançar. */
export function usePreviaDestinatarios(cnpjs: string[], habilitado: boolean) {
  return useQuery({
    queryKey: ['emails', 'previa', cnpjs],
    queryFn: async () =>
      lerResposta(await api.emails.nfd.previa.$post({ json: { cnpjs, fornecedorIds: [] } })),
    enabled: habilitado && cnpjs.length > 0,
    staleTime: 30_000,
  });
}

/** E-mails de uma nota (aba E-mails do detalhe). */
export function useEmailsDaNota(notaId: number, habilitado = true) {
  return useQuery({
    queryKey: ['emails', 'nota', notaId],
    queryFn: async () =>
      (await lerResposta(await api.emails.nota[':id'].$get({ param: { id: String(notaId) } })))
        .emails,
    enabled: habilitado,
  });
}

export type EmailDaLista = NonNullable<ReturnType<typeof useEmailsDaNota>['data']>[number];

/** Histórico de e-mails do Painel Admin (rodada 3c). */
export function useHistoricoEmails(aba: AbaHistoricoEmails, pagina: number) {
  return useQuery({
    queryKey: ['emails', 'historico', aba, pagina],
    queryFn: async () =>
      lerResposta(await api.emails.$get({ query: { aba, pagina: String(pagina) } })),
    placeholderData: (anterior) => anterior,
  });
}

export type EmailDoHistorico = NonNullable<
  ReturnType<typeof useHistoricoEmails>['data']
>['emails'][number];

/** Um e-mail com o HTML, para ver como foi. */
export function useEmail(id: number | null) {
  return useQuery({
    queryKey: ['emails', 'um', id],
    queryFn: async () => lerResposta(await api.emails[':id'].$get({ param: { id: String(id) } })),
    enabled: id != null,
  });
}

/** "Tentar de novo" o envio que falhou. */
export function useTentarDeNovo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: tentarDeNovo,
    onSuccess: () =>
      Promise.all(
        ['emails', 'notas'].map((chave) => queryClient.invalidateQueries({ queryKey: [chave] })),
      ),
  });
}

/** "Enviado", "Simulado", "Agendado", "Não enviado" ou "Enviando". */
export function rotuloSituacaoEmail(email: Pick<EmailDaLista, 'situacao' | 'modo'>) {
  if (email.situacao === 'enviado') return email.modo === 'simulado' ? 'Simulado' : 'Enviado';
  if (email.situacao === 'agendado') return 'Agendado';
  if (email.situacao === 'falhou') return 'Não enviado';
  return 'Enviando';
}

/** Cancela um envio agendado: o e-mail ou, com `relatorio`, o envio único de relatório. */
export function useCancelarAgendado() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, relatorio }: { id: number; relatorio?: boolean }) => {
      const param = { id: String(id) };
      return lerResposta(
        await (relatorio
          ? api.emails.relatorios[':id'].$delete({ param })
          : api.emails[':id'].$delete({ param })),
      );
    },
    onSuccess: () =>
      Promise.all(
        ['emails', 'notas'].map((chave) => queryClient.invalidateQueries({ queryKey: [chave] })),
      ),
  });
}
