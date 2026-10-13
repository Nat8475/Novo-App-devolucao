/** Ambientes do sistema (requisitos §19.2). */
export const AMBIENTES = ['producao', 'testes'] as const;

export type Ambiente = (typeof AMBIENTES)[number];
