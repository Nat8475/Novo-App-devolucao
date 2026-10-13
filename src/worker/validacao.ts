import { validator } from 'hono/validator';
import type { z } from 'zod';

/**
 * Valida o corpo JSON com o schema zod compartilhado com as telas.
 * Em caso de erro responde 400 com a primeira mensagem, já pronta para mostrar.
 */
export function validarJson<S extends z.ZodType>(schema: S) {
  return validator('json', (valor, c) => {
    const resultado = schema.safeParse(valor);
    if (!resultado.success) {
      return c.json({ erro: resultado.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
    }
    return resultado.data as z.output<S>;
  });
}

/** Lê um id numérico da rota (ex.: /usuarios/:id); `null` se não for válido. */
export function lerId(valor: string): number | null {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}
