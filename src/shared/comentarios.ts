/**
 * Comentários com menção (@usuário) nas notas e nas transferências (requisitos §14): regras puras.
 */

/** Onde o comentário foi feito. */
export const ENTIDADES_COMENTARIO = ['nota', 'transferencia'] as const;

export type EntidadeComentario = (typeof ENTIDADES_COMENTARIO)[number];
