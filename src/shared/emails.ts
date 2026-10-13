import { z } from 'zod';

/** E-mail único: sem espaços e em minúsculas (como fica no banco). */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Informe um e-mail válido.' }));

/** Lista de e-mails: válidos, em minúsculas e sem repetição. */
export const listaEmailsSchema = z
  .array(
    z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email({ error: 'Há um e-mail inválido na lista.' })),
  )
  .transform((lista) => [...new Set(lista)]);

export function ehEmailValido(valor: string): boolean {
  return emailSchema.safeParse(valor).success;
}
