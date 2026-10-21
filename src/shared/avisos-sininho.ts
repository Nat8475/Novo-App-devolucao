import { z } from 'zod';
import type { TipoNotificacao } from './notificacoes';

/**
 * Quem recebe cada aviso do sininho (configuração `avisosSininho`; decisão do usuário de
 * 20/10/2026). Tipo ausente segue a regra padrão abaixo; com lista, recebem só os usuários e
 * cargos escolhidos. Menção vai sempre para quem foi mencionado (não entra aqui). Cada pessoa
 * continua ligando e desligando os tipos em Meu perfil › Notificações.
 */
export const PADRAO_AVISOS_SININHO = {
  'nfd-nova': 'quem consulta notas, menos quem lançou',
  'email-falha': 'quem enviou o e-mail',
  'prazo-vencendo': 'quem consulta notas',
  'entrega-confirmada': 'quem criou a transferência e quem registra entregas',
  'transferencia-vencida': 'quem criou a transferência',
  'mensagem-admin': 'quem gerencia usuários, menos quem escreveu',
} as const satisfies Partial<Record<TipoNotificacao, string>>;

export type TipoAvisoConfiguravel = keyof typeof PADRAO_AVISOS_SININHO;

/**
 * Tipos em que a lista do Admin recebe junto com o padrão, em vez de substituí-lo: quem enviou o
 * e-mail ou criou a transferência continua sabendo (decisão do usuário, 21/10/2026).
 */
export const AVISOS_LISTA_SOMA: readonly TipoAvisoConfiguravel[] = [
  'email-falha',
  'transferencia-vencida',
];

export const TIPOS_AVISO_CONFIGURAVEIS = Object.keys(PADRAO_AVISOS_SININHO) as [
  TipoAvisoConfiguravel,
  ...TipoAvisoConfiguravel[],
];

/** Só usuários e cargos (o sininho é de quem usa o sistema). */
export const destinatarioAvisoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('usuario'), id: z.number().int().positive() }),
  z.object({ tipo: z.literal('cargo'), id: z.number().int().positive() }),
]);

export type DestinatarioAviso = z.infer<typeof destinatarioAvisoSchema>;

export const avisosSininhoSchema = z.partialRecord(
  z.enum(TIPOS_AVISO_CONFIGURAVEIS),
  z
    .array(destinatarioAvisoSchema)
    .min(1, 'Escolha ao menos um destinatário ou volte ao padrão.')
    .max(50, 'Use no máximo 50 destinatários.'),
);

export type AvisosSininho = z.infer<typeof avisosSininhoSchema>;
