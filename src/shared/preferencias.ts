import { z } from 'zod';
import { preferenciasNotificacoesSchema } from './notificacoes';

/**
 * Preferências de cada usuário (requisitos §16), guardadas na conta.
 * Por enquanto a posição do menu, a visão da lista de notas e a leitura de código; as demais
 * entram com a tela completa de preferências.
 */
export const preferenciasSchema = z.object({
  /** Menu lateral ou no topo (padrão: lateral). */
  posicaoMenu: z.enum(['lateral', 'topo']).default('lateral'),
  /** Lista de notas em tabela ou em quadro por status (rodada 3a). */
  visaoNotas: z.enum(['tabela', 'quadro']).default('tabela'),
  /** Bipe na leitura de código: um para leitura certa, outro para errada (§16.2). */
  leituraSom: z.boolean().default(true),
  /** Vibração na leitura de código (celular e coletor). */
  leituraVibracao: z.boolean().default(true),
  /** Depois de ler um código, já fica pronto para o próximo (a câmera continua aberta). */
  leituraContinua: z.boolean().default(true),
  /** Avisos de cada tipo no sininho e/ou por e-mail (§11.3; tipos em `notificacoes.ts`). */
  notificacoes: preferenciasNotificacoesSchema.default({}),
  /** Horário do resumo diário das notificações por e-mail (HH:MM, hora de Brasília). */
  resumoHorario: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .default('07:00'),
  /**
   * Dashboard personalizável (§16.2): blocos na ordem escolhida e período padrão. `null` = o
   * padrão do dashboard. Os ids e os períodos válidos ficam com o dashboard.
   */
  dashboard: z
    .object({
      blocos: z.array(z.string().max(40)).max(30).nullable(),
      periodo: z.string().max(20).nullable(),
    })
    .default({ blocos: null, periodo: null }),
  /**
   * Tour e dicas (§19.7): quando a pessoa concluiu ou pulou o tour (`null` = mostra no próximo
   * acesso; o Admin reapresenta voltando a `null`) e as dicas que ela já fechou.
   */
  tour: z
    .object({
      concluidoEm: z.number().int().nullable(),
      dicasFechadas: z.array(z.string().max(60)).max(200),
    })
    .default({ concluidoEm: null, dicasFechadas: [] }),
});

export type Preferencias = z.infer<typeof preferenciasSchema>;

/** Alteração parcial enviada pela tela de preferências. */
export const alteracaoPreferenciasSchema = preferenciasSchema.partial();

/** Preferências gravadas com os padrões preenchidos; valor inválido volta ao padrão. */
export function resolverPreferencias(gravado: unknown): Preferencias {
  const base = typeof gravado === 'object' && gravado !== null ? gravado : {};
  const resultado: Record<string, unknown> = {};
  for (const [chave, schema] of Object.entries(preferenciasSchema.shape)) {
    const valor = schema.safeParse((base as Record<string, unknown>)[chave]);
    resultado[chave] = valor.success ? valor.data : schema.parse(undefined);
  }
  return resultado as Preferencias;
}
