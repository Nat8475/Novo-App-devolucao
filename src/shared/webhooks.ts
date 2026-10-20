import { z } from 'zod';

/**
 * Webhooks de saída (requisitos §17.1; rodada 5, tela 4.3): eventos, formato da mensagem,
 * tentativas e validação do cadastro. Regras puras, usadas na tela, na API e no envio.
 */

/** Eventos que um endereço pode receber, com o nome na tela. */
export const ROTULOS_EVENTO_WEBHOOK = {
  'nfd.lancada': 'NFD lançada',
  'email-nfd.enviado': 'E-mail de NFD enviado (ou que falhou)',
  'nfd.arquivada': 'NFD arquivada',
  'nfd.localizada': 'NFD localizada no CD',
  'transferencia.criada': 'Transferência criada',
  'transferencia.reagendada': 'Transferência reagendada',
  'transferencia.cancelada': 'Transferência cancelada',
  'conferencia.concluida': 'Conferência concluída',
  'entrega.registrada': 'Entrega registrada',
  'venda.registrada': 'Venda registrada',
  'nota.reaberta': 'Nota reaberta',
  'fornecedor.criado': 'Fornecedor criado',
} as const;

export type EventoWebhook = keyof typeof ROTULOS_EVENTO_WEBHOOK;

export const EVENTOS_WEBHOOK = Object.keys(ROTULOS_EVENTO_WEBHOOK) as [
  EventoWebhook,
  ...EventoWebhook[],
];

/** Evento gravado pelo botão "Enviar teste" (não se assina). */
export const EVENTO_TESTE = 'teste';

export const SITUACOES_ENTREGA = ['pendente', 'enviando', 'entregue', 'falhou'] as const;
export type SituacaoEntrega = (typeof SITUACOES_ENTREGA)[number];

/** Versão do formato da mensagem: muda só quando um campo sai ou muda de sentido. */
export const VERSAO_MENSAGEM_WEBHOOK = 1;

/** Cabeçalho com a assinatura HMAC-SHA256 do corpo (`sha256=<hex>`). */
export const CABECALHO_ASSINATURA = 'X-RMS-Assinatura';

/**
 * Espera antes de cada nova tentativa, depois de uma falha (protótipo: 1 min, 10 min, 1 h, 6 h).
 * O cron roda a cada 5 minutos, então a primeira espera, na prática, é de até 5 minutos.
 */
export const ESPERAS_TENTATIVA_MS = [60_000, 600_000, 3_600_000, 21_600_000] as const;

/** Quando tentar de novo depois da tentativa número `tentativas` falhar; null = desistir. */
export function proximaTentativa(tentativas: number, agora: number): number | null {
  const espera = ESPERAS_TENTATIVA_MS[tentativas - 1];
  return espera === undefined ? null : agora + espera;
}

export type MensagemWebhook = {
  versao: number;
  evento: string;
  id: string;
  /** Data e hora de Brasília, ex.: `2026-10-10T09:05:12-03:00`. */
  quando: string;
  /** Quem fez a ação (null = o próprio sistema). */
  por: string | null;
  dados: Record<string, unknown>;
};

/** Data e hora de Brasília no formato ISO (o Brasil não tem horário de verão desde 2019). */
export function dataHoraBrasilia(momento: number): string {
  return new Date(momento - 3 * 3_600_000).toISOString().slice(0, 19) + '-03:00';
}

export function montarMensagem(
  evento: string,
  id: string,
  momento: number,
  por: string | null,
  dados: Record<string, unknown>,
): MensagemWebhook {
  return {
    versao: VERSAO_MENSAGEM_WEBHOOK,
    evento,
    id,
    quando: dataHoraBrasilia(momento),
    por,
    dados,
  };
}

/** Dados da mensagem de teste. */
export const DADOS_TESTE = { mensagem: 'Teste de envio do RMS Transben.' };

const segredo = z
  .string()
  .trim()
  .min(16, 'A chave secreta precisa de pelo menos 16 caracteres.')
  .max(200, 'Use no máximo 200 caracteres na chave secreta.');

/** Cadastro de um webhook. A chave secreta só vem quando é nova (cadastro ou "Trocar"). */
export const webhookSchema = z.object({
  nome: z.string().trim().min(1, 'Dê um nome ao webhook.').max(80, 'Use no máximo 80 caracteres.'),
  url: z
    .string()
    .trim()
    .max(500, 'Use no máximo 500 caracteres no endereço.')
    .refine((texto) => URL.canParse(texto) && new URL(texto).protocol === 'https:', {
      error: 'Use um endereço que comece com https://.',
    }),
  ligado: z.boolean(),
  eventos: z
    .array(z.enum(EVENTOS_WEBHOOK))
    .min(1, 'Escolha pelo menos um evento.')
    .transform((lista) => [...new Set(lista)]),
  segredo: segredo.optional(),
});

export type DadosWebhook = z.infer<typeof webhookSchema>;

/** Chave secreta nova, gerada no navegador (48 caracteres hexadecimais). */
export function gerarSegredo(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}

/** Assinatura HMAC-SHA256 do corpo, em hexadecimal (o destino calcula igual para conferir). */
export async function assinar(corpo: string, chave: string): Promise<string> {
  const k = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(chave),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const assinatura = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(corpo));
  return Array.from(new Uint8Array(assinatura), (b) => b.toString(16).padStart(2, '0')).join('');
}
