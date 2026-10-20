import { z } from 'zod';

/**
 * Modo TV (requisitos §13.6; rodada 5, `3-modo-tv.html`): painéis, intervalos e opções da
 * configuração `modoTv`, e as regras puras dos painéis.
 */

export const PAINEIS_TV = [
  'situacao',
  'mes',
  'fornecedores',
  'metas',
  'filiais',
  'motivos',
] as const;

export type PainelTv = (typeof PAINEIS_TV)[number];

export const ROTULOS_PAINEL_TV: Record<PainelTv, { nome: string; descricao: string }> = {
  situacao: {
    nome: 'Situação agora',
    descricao: 'pendentes, transferências, paradas, saídas de hoje',
  },
  mes: { nome: 'Mês atual', descricao: 'tendência, devolvidas, tempo médio, conquista' },
  fornecedores: { nome: 'Por fornecedor', descricao: 'ranking do mês' },
  metas: { nome: 'Metas do mês', descricao: 'barras de cada meta' },
  filiais: { nome: 'Por filial', descricao: 'transferências e entregas' },
  motivos: { nome: 'Motivos', descricao: 'principais motivos' },
};

export const TEMAS_TV = ['escuro', 'claro', 'alto-contraste'] as const;

export const ROTULOS_TEMA_TV: Record<(typeof TEMAS_TV)[number], string> = {
  escuro: 'Escuro',
  claro: 'Claro',
  'alto-contraste': 'Alto contraste',
};

export const modoTvSchema = z.object({
  /** Painéis exibidos, na ordem em que alternam. */
  paineis: z
    .array(z.enum(PAINEIS_TV))
    .min(1, 'Escolha pelo menos um painel.')
    .refine((p) => new Set(p).size === p.length, 'Painel repetido.')
    .default(['situacao', 'mes', 'fornecedores', 'metas']),
  trocarSegundos: z
    .number()
    .int()
    .min(5, 'Troque de painel a cada 5 a 600 segundos.')
    .max(600, 'Troque de painel a cada 5 a 600 segundos.')
    .default(20),
  atualizarMinutos: z
    .number()
    .int()
    .min(1, 'Atualize os dados a cada 1 a 60 minutos.')
    .max(60, 'Atualize os dados a cada 1 a 60 minutos.')
    .default(2),
  mostrarValores: z.boolean().default(true),
  mostrarAviso: z.boolean().default(true),
  mostrarSaidas: z.boolean().default(true),
  tema: z.enum(TEMAS_TV).default('escuro'),
});

export type ConfigModoTv = z.output<typeof modoTvSchema>;

/** A TV atualiza `aberto_em` no máximo uma vez neste intervalo (poupa escritas no D1). */
export const INTERVALO_ABERTURA_TV = 5 * 60_000;

export function registrarAbertura(abertoEm: number | null, agora: number): boolean {
  return abertoEm === null || agora - abertoEm >= INTERVALO_ABERTURA_TV;
}

/** Brasília é UTC−3 o ano todo (sem horário de verão desde 2019). */
const FUSO_MS = 3 * 3_600_000;

/** Meia-noite de hoje em Brasília, em ms. */
export function inicioDoDia(agora: number): number {
  const d = new Date(agora - FUSO_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + FUSO_MS;
}

/** Primeiro dia do mês (Brasília) `deslocamento` meses a partir do atual, em ms. */
export function inicioDoMes(agora: number, deslocamento = 0): number {
  const d = new Date(agora - FUSO_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + deslocamento, 1) + FUSO_MS;
}

/** Faixas do "Tempo em armazenagem" (dias desde a entrada; a última não tem fim). */
export const FAIXAS_ARMAZENAGEM = [
  { rotulo: '0–7 dias', ate: 7 },
  { rotulo: '8–15 dias', ate: 15 },
  { rotulo: '16–30 dias', ate: 30 },
  { rotulo: 'mais de 30 dias', ate: null },
] as const;

/** Variação percentual (null quando não há base de comparação). */
export function variacao(atual: number, anterior: number): number | null {
  return anterior ? ((atual - anterior) / anterior) * 100 : null;
}

/**
 * Barra do painel Metas (rodada 7, `6-modo-tv.html`): quanto fica preenchido e onde fica a marca da
 * meta, de 0 a 1. Porcentagem vai de 0 a 100; nas outras, a escala é o maior entre o valor e a meta.
 */
export function barraMeta(porcentagem: boolean, meta: number, atual: number | null) {
  const escala = porcentagem ? 100 : Math.max(meta, atual ?? 0);
  if (!escala) return { preenchido: 0, marca: 0 };
  return { preenchido: Math.min(1, (atual ?? 0) / escala), marca: Math.min(1, meta / escala) };
}
