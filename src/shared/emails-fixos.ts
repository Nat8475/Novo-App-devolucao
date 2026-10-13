import { z } from 'zod';
import { emailSchema } from './emails';

/**
 * Tipos de e-mail em que um e-mail fixo pode entrar (rodada 3b). Reagendamento,
 * cancelamento e entrega seguem os destinatários da transferência (requisitos §10.2).
 */
export const TIPOS_EMAIL_FIXO = ['nfd', 'transferencia', 'venda', 'reabertura'] as const;

export type TipoEmailFixo = (typeof TIPOS_EMAIL_FIXO)[number];

export const ROTULOS_TIPO_EMAIL: Record<TipoEmailFixo, string> = {
  nfd: 'NFD',
  transferencia: 'Transferência',
  venda: 'Venda',
  reabertura: 'Reabertura',
};

/** E-mail fixo: lista interna que recebe os e-mails do sistema (requisitos §6.4). */
export const emailFixoSchema = z.object({
  email: emailSchema,
  descricao: z.string().trim().max(80, 'Use no máximo 80 caracteres.').default(''),
  tipos: z
    .array(z.enum(TIPOS_EMAIL_FIXO))
    .min(1, 'Escolha pelo menos um tipo de e-mail.')
    .transform((l) => TIPOS_EMAIL_FIXO.filter((t) => l.includes(t))),
  ativo: z.boolean().default(true),
});

export type DadosEmailFixo = z.output<typeof emailFixoSchema>;
