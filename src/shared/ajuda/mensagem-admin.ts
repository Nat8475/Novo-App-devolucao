import { z } from 'zod';

/** "Falar com o administrador" na ajuda (requisitos §19.7): o aviso chega no sininho. */
export const MAXIMO_MENSAGEM_ADMIN = 1000;

/** Uma mensagem por minuto por pessoa, contra abuso. */
export const INTERVALO_MENSAGEM_ADMIN_MS = 60_000;

export const mensagemAdminSchema = z.object({
  texto: z
    .string()
    .trim()
    .min(1, 'Escreva a mensagem.')
    .max(MAXIMO_MENSAGEM_ADMIN, `Use no máximo ${MAXIMO_MENSAGEM_ADMIN} caracteres.`),
});
