import { z } from 'zod';

/**
 * Pedido de exclusão (requisitos §19.4): o Admin anonimiza um motorista ou recebedor e o nome
 * vira "Anonimizado" nos registros. Regras puras: comparação do nome e troca dentro de textos.
 */

export const ANONIMIZADO = 'Anonimizado';

/** Mesma pessoa sem diferença de maiúsculas nem de espaços nas pontas. */
export function normalizarNome(nome: string) {
  return nome.trim().toLocaleLowerCase('pt-BR');
}

export const anonimizarSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(1, 'Escolha o nome que vai ser anonimizado.')
    .max(200, 'Nome longo demais.')
    .refine((nome) => normalizarNome(nome) !== normalizarNome(ANONIMIZADO), {
      message: 'Esse nome já está anonimizado.',
    }),
});

/**
 * Troca o nome por "Anonimizado" dentro de um texto (ex.: "recebido por Fulano em 12/09"). Só a
 * palavra inteira: anonimizar "Ana" não mexe em "Banana".
 */
export function anonimizarTexto(texto: string, nome: string) {
  const alvo = nome.trim();
  if (!alvo) return texto;
  if (normalizarNome(texto) === normalizarNome(alvo)) return ANONIMIZADO;
  const escapado = alvo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return texto.replace(
    new RegExp(`(?<![\\p{L}\\p{N}])${escapado}(?![\\p{L}\\p{N}])`, 'giu'),
    ANONIMIZADO,
  );
}

/** Aplica `anonimizarTexto` em todos os textos de um valor JSON (antes/depois da auditoria). */
export function anonimizarJson(valor: unknown, nome: string): unknown {
  if (typeof valor === 'string') return anonimizarTexto(valor, nome);
  if (Array.isArray(valor)) return valor.map((item) => anonimizarJson(item, nome));
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor).map(([chave, item]) => [chave, anonimizarJson(item, nome)]),
    );
  }
  return valor;
}
