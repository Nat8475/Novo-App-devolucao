import { z } from 'zod';

/**
 * Tipos de e-mail guardados no histórico (requisitos §10.2). Reagendamento, cancelamento e
 * entrega saem como resposta na conversa do e-mail de transferência (§9.3).
 */
export const TIPOS_EMAIL = [
  'nfd',
  'transferencia',
  'reagendamento',
  'cancelamento',
  'entrega',
  'venda',
  'reabertura',
  'relatorio',
  'alerta',
  'notificacao',
  'acesso',
] as const;

export const ROTULOS_TIPO_EMAIL: Record<(typeof TIPOS_EMAIL)[number], string> = {
  nfd: 'NFD',
  transferencia: 'Transferência',
  reagendamento: 'Reagendamento',
  cancelamento: 'Cancelamento',
  entrega: 'Entrega',
  venda: 'Venda',
  reabertura: 'Reabertura',
  relatorio: 'Relatório',
  alerta: 'Alerta',
  notificacao: 'Notificação',
  acesso: 'Acesso liberado',
};

export type TipoEmail = (typeof TIPOS_EMAIL)[number];

/**
 * Situação de cada mensagem:
 * - `montando`: criada; o navegador está montando e enviando os anexos;
 * - `agendado`: pronta, sai na data marcada (tarefa agendada do Worker);
 * - `enviando`: indo para o Gmail agora;
 * - `enviado`: saiu (ou foi registrada como simulada);
 * - `falhou`: não saiu (motivo em `erro`).
 */
export const SITUACOES_EMAIL = ['montando', 'agendado', 'enviando', 'enviado', 'falhou'] as const;

export type SituacaoEmail = (typeof SITUACOES_EMAIL)[number];

export const ROTULOS_SITUACAO_EMAIL: Record<SituacaoEmail, string> = {
  montando: 'Preparando',
  agendado: 'Agendado',
  enviando: 'Enviando',
  enviado: 'Enviado',
  falhou: 'Não enviado',
};

/**
 * Como o Gmail funciona neste ambiente (como o Meu DANFE):
 * - `real`: conta autorizada no Painel Admin;
 * - `simulado`: sem conta, no ambiente de testes ou no computador local (o e-mail é
 *   registrado, mas não sai);
 * - `nao-configurado`: produção sem conta autorizada (o e-mail não sai).
 */
export type ModoGmail = 'real' | 'simulado' | 'nao-configurado';

/** Arquivos que vão no e-mail de NFD (requisitos §10.3). */
export const TIPOS_ANEXO_NFD = ['foto', 'comunicado', 'danfe', 'xml'] as const;

export type TipoAnexoNfd = (typeof TIPOS_ANEXO_NFD)[number];

/** Data e hora de envio agendado: até 30 dias à frente. */
export const MAXIMO_AGENDAMENTO_DIAS = 30;

/**
 * Pedido para criar o e-mail de NFD de um fornecedor: no lançamento (`lancamentoId`) ou depois,
 * com as notas escolhidas na lista ou no detalhe (`notaIds`). O navegador já buscou os anexos e
 * diz, por parte, quais de cada nota vão nela (requisitos §10.3).
 */
export const criarEmailNfdSchema = z
  .object({
    lancamentoId: z.number().int().positive().nullable().default(null),
    notaIds: z.array(z.number().int().positive()).max(200).default([]),
    fornecedorId: z.number().int().positive(),
    /** Texto opcional antes das notas (rodada 7, "Reenviar e-mail de NFD"). */
    mensagem: z.string().trim().max(1000, 'Use no máximo 1000 caracteres.').default(''),
    /**
     * Confirmação de que as notas que já tiveram e-mail vão de novo. Sem ela, o pedido com nota
     * já enviada é recusado (decidido: ficam de fora, com aviso, até a pessoa confirmar).
     */
    reenviar: z.boolean().default(false),
    /**
     * Responder na mesma conversa (rodada 7): id do e-mail anterior (parte 1) a que este responde,
     * com o mesmo assunto ("Re: …") e os mesmos destinatários. null = e-mail novo.
     */
    responderA: z.number().int().positive().nullable().default(null),
    /** Milissegundos; null = enviar agora. */
    agendadoPara: z.number().int().positive().nullable().default(null),
    partes: z
      .array(
        z.object({
          anexos: z
            .array(z.object({ notaId: z.number().int().positive(), tipo: z.enum(TIPOS_ANEXO_NFD) }))
            .max(500),
        }),
      )
      .min(1)
      .max(20, 'Anexos demais: o e-mail passaria de 20 partes.'),
  })
  .refine((p) => (p.lancamentoId == null) !== (p.notaIds.length === 0), {
    message: 'Informe o lançamento ou as notas do e-mail.',
  })
  .refine((p) => p.responderA == null || p.notaIds.length > 0, {
    message: 'Só dá para responder na mesma conversa ao reenviar notas já lançadas.',
  });

/** Notas escolhidas para enviar o e-mail depois do lançamento. */
export const selecaoEmailSchema = z.object({
  notaIds: z
    .array(z.number().int().positive())
    .min(1, 'Escolha pelo menos uma nota.')
    .max(200, 'Escolha no máximo 200 notas de uma vez.'),
});

export type PedidoEmailNfd = z.input<typeof criarEmailNfdSchema>;

/** Contagem de anexos de uma lista de anexos. */
export function contarAnexos(anexos: { tipo: TipoAnexoNfd }[]) {
  return {
    fotos: anexos.filter((a) => a.tipo === 'foto').length,
    comunicados: anexos.filter((a) => a.tipo === 'comunicado').length,
    danfes: anexos.filter((a) => a.tipo === 'danfe').length,
    xmls: anexos.filter((a) => a.tipo === 'xml').length,
  };
}

/** E-mails da conversa da transferência (requisitos §9.2 e §9.3). */
export const EVENTOS_EMAIL_TRANSFERENCIA = [
  'transferencia',
  'reagendamento',
  'cancelamento',
  'entrega',
] as const;

export type EventoEmailTransferencia = (typeof EVENTOS_EMAIL_TRANSFERENCIA)[number];

/**
 * Anexos do e-mail da transferência: os das notas (como no e-mail de NFD) e, na entrega, os
 * comprovantes (canhoto e comunicado assinados).
 */
export const anexoTransferenciaSchema = z.union([
  z.object({ notaId: z.number().int().positive(), tipo: z.enum(TIPOS_ANEXO_NFD) }),
  z.object({ comprovanteId: z.number().int().positive() }),
]);

export type AnexoTransferencia = z.infer<typeof anexoTransferenciaSchema>;

const listaDestinatarios = z
  .array(
    z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email({ error: 'Há um e-mail inválido.' })),
  )
  .max(50, 'Use no máximo 50 destinatários.')
  .transform((lista) => [...new Set(lista)]);

/**
 * Pedido do e-mail da transferência ou de uma resposta na conversa (reagendamento, cancelamento,
 * entrega), feito depois da ação na transferência. Os fixos não podem sair de "Para" (o Worker
 * confere); assunto só no e-mail da transferência (as respostas usam "Re: …").
 */
export const criarEmailTransferenciaSchema = z.object({
  transferenciaId: z.number().int().positive(),
  evento: z.enum(EVENTOS_EMAIL_TRANSFERENCIA),
  para: listaDestinatarios,
  copia: listaDestinatarios,
  assunto: z.string().trim().max(200, 'Use no máximo 200 caracteres no assunto.').default(''),
  mensagem: z.string().trim().max(1000, 'Use no máximo 1000 caracteres.').default(''),
  /** Leva o link da filial (só no e-mail da transferência, com filial). */
  linkFilial: z.boolean().default(false),
  agendadoPara: z.number().int().positive().nullable().default(null),
  partes: z
    .array(z.object({ anexos: z.array(anexoTransferenciaSchema).max(500) }))
    .min(1)
    .max(20, 'Anexos demais: o e-mail passaria de 20 partes.'),
});

/** Nome do comprovante de entrega como anexo do e-mail (o mesmo pela Matriz e pela filial). */
export function nomeAnexoComprovante(codigo: string, tipo: string, nome: string): string {
  return `${codigo}-${tipo}-${nome}`.replace(/[\\/:*?"<>|]+/g, '_');
}

export type PedidoEmailTransferencia = z.input<typeof criarEmailTransferenciaSchema>;

/** E-mail de venda: sai depois da baixa, sem anexos. */
export const emailVendaSchema = z.object({ vendaId: z.number().int().positive() });

/** E-mail de reabertura: as notas reabertas agora e o motivo dado. */
export const emailReaberturaSchema = z.object({
  notas: z.array(z.number().int().positive()).min(1).max(200),
});

/** Abas do histórico de e-mails (rodada 3c, "Histórico de e-mails"). */
export const ABAS_HISTORICO_EMAILS = ['todos', 'falharam', 'agendados'] as const;

export type AbaHistoricoEmails = (typeof ABAS_HISTORICO_EMAILS)[number];

/** E-mails por página no histórico. */
export const EMAILS_POR_PAGINA = 50;

/** Filtros do histórico (da URL): valor inválido volta ao padrão. */
export const filtrosHistoricoSchema = z.object({
  aba: z.enum(ABAS_HISTORICO_EMAILS).catch('todos').default('todos'),
  pagina: z.coerce.number().int().min(1).catch(1).default(1),
});
