import { z } from 'zod';

/**
 * Comentários com menção (@usuário) nas notas e nas transferências (requisitos §14): regras puras.
 */

/** Onde o comentário foi feito. */
export const ENTIDADES_COMENTARIO = ['nota', 'transferencia'] as const;

export type EntidadeComentario = (typeof ENTIDADES_COMENTARIO)[number];

export const MAXIMO_TEXTO_COMENTARIO = 2000;
export const MAXIMO_MENCOES = 20;

const texto = z
  .string()
  .trim()
  .min(1, 'Escreva o comentário.')
  .max(MAXIMO_TEXTO_COMENTARIO, `Use no máximo ${MAXIMO_TEXTO_COMENTARIO} caracteres.`);

/** Ids das pessoas escolhidas na sugestão do @ (o servidor guarda só as que seguem no texto). */
const mencoes = z
  .array(z.number().int().positive())
  .max(MAXIMO_MENCOES, `Mencione no máximo ${MAXIMO_MENCOES} pessoas.`)
  .default([]);

export const criarComentarioSchema = z.object({
  entidade: z.enum(ENTIDADES_COMENTARIO),
  id: z.number().int().positive(),
  texto,
  mencoes,
});

export const editarComentarioSchema = z.object({ texto, mencoes });

/** Texto que marca a menção: `@` + nome (ou e-mail, para quem não tem nome). */
export function marcaMencao(nome: string): string {
  return `@${nome}`;
}

/** Das pessoas escolhidas, as que continuam mencionadas no texto (a pessoa pode ter apagado). */
export function mencoesNoTexto(textoComentario: string, pessoas: { id: number; nome: string }[]) {
  return [
    ...new Set(
      pessoas
        .filter((p) => p.nome && textoComentario.includes(marcaMencao(p.nome)))
        .map((p) => p.id),
    ),
  ];
}

/** Parte do texto para mostrar: texto comum ou menção (destacada). */
export type ParteComentario = { texto: string; mencao: boolean };

/** Divide o texto nas menções das pessoas dadas, para destacá-las (nomes mais longos primeiro). */
export function dividirMencoes(textoComentario: string, nomes: string[]): ParteComentario[] {
  const marcas = [...new Set(nomes.filter(Boolean).map(marcaMencao))].sort(
    (a, b) => b.length - a.length,
  );
  const partes: ParteComentario[] = [];
  let resto = textoComentario;
  while (resto) {
    let melhor: { posicao: number; marca: string } | null = null;
    for (const marca of marcas) {
      const posicao = resto.indexOf(marca);
      if (posicao >= 0 && (!melhor || posicao < melhor.posicao)) melhor = { posicao, marca };
    }
    if (!melhor) {
      partes.push({ texto: resto, mencao: false });
      break;
    }
    if (melhor.posicao > 0) partes.push({ texto: resto.slice(0, melhor.posicao), mencao: false });
    partes.push({ texto: melhor.marca, mencao: true });
    resto = resto.slice(melhor.posicao + melhor.marca.length);
  }
  return partes;
}

/**
 * Termo que a pessoa está digitando depois do `@`, até o cursor (para sugerir usuários), ou null
 * quando não está escrevendo uma menção. Ex.: "fala @car" → "car".
 */
export function termoDaMencao(textoAteOCursor: string): string | null {
  const achado = /(?:^|\s)@([^\s@]{0,30})$/.exec(textoAteOCursor);
  return achado ? achado[1] : null;
}
