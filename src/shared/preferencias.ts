import { z } from 'zod';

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
