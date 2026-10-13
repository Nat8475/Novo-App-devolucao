/**
 * Conferência por bipagem (requisitos §9.5) e catálogo de produtos (§6.6): regras puras.
 */

/** Situação da conferência de uma transferência. */
export const STATUS_CONFERENCIA = ['em-andamento', 'concluida'] as const;

export type StatusConferencia = (typeof STATUS_CONFERENCIA)[number];
