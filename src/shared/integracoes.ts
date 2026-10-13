import { z } from 'zod';

/** Api-Key digitada no Painel Admin › Integrações. */
export const chaveIntegracaoSchema = z.object({
  apiKey: z
    .string()
    .trim()
    .min(8, 'A chave parece curta demais. Copie de novo do site do serviço.')
    .max(300, 'A chave parece longa demais. Copie de novo do site do serviço.')
    .regex(/^\S+$/, 'A chave não tem espaços. Copie de novo do site do serviço.'),
});

/** Como o Meu DANFE está funcionando neste ambiente. */
export type ModoMeuDanfe = 'real' | 'simulado' | 'nao-configurado';

/** Os 4 últimos caracteres, para mostrar a chave sem revelá-la. */
export function ultimos4(valor: string): string {
  return valor.trim().slice(-4);
}
