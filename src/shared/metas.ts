import { z } from 'zod';

/**
 * Metas e conquistas (requisitos §13.4; rodada 5, `4-admin-metas-consumo-e-webhooks.html`).
 * As definições ficam na configuração `metas`; o valor de cada uma é calculado na hora
 * (`src/worker/services/dashboard-analise.ts`).
 */

/** Indicadores que podem virar meta. O id é gravado na configuração: não renomeie. */
export const INDICADORES_META = {
  'tempo-medio': { rotulo: 'Tempo médio até a devolução', unidade: 'dias' },
  pendentes: { rotulo: 'Notas pendentes', unidade: 'notas' },
  conferidas: { rotulo: 'Transferências conferidas', unidade: '%' },
  paradas: { rotulo: 'Notas paradas', unidade: 'notas' },
  'mesmo-dia': { rotulo: 'Lançamento no mesmo dia', unidade: '%' },
  reabertas: { rotulo: 'Notas reabertas no período', unidade: 'notas' },
} as const;

export type IndicadorMeta = keyof typeof INDICADORES_META;

export const IDS_INDICADORES = Object.keys(INDICADORES_META) as IndicadorMeta[];

/** `max`: no máximo (≤); `min`: no mínimo (≥). */
export const COMPARACOES_META = ['max', 'min'] as const;
export type ComparacaoMeta = (typeof COMPARACOES_META)[number];
export const SIMBOLOS_COMPARACAO: Record<ComparacaoMeta, string> = { max: '≤', min: '≥' };

/** Conquistas do mês, mantidas do sistema atual. O id é gravado na configuração. */
export const CONQUISTAS = {
  'recorde-devolucoes': {
    titulo: 'Recorde de devoluções',
    descricao: 'Mais devoluções que qualquer mês anterior',
    unidade: null,
  },
  'conferidas-100': {
    titulo: '100% conferidas',
    descricao: 'Todas as transferências do mês conferidas',
    unidade: null,
  },
  'mesmo-dia': {
    titulo: 'Lançamento no mesmo dia',
    descricao: 'Das NFDs lançadas no dia da emissão, no mínimo',
    unidade: '%',
  },
  'tempo-medio': {
    titulo: 'Tempo médio baixo',
    descricao: 'Tempo médio do mês até a devolução abaixo de',
    unidade: 'dias',
  },
  'zero-paradas': {
    titulo: 'Zero notas paradas',
    descricao: 'Nenhuma nota além do prazo',
    unidade: null,
  },
  'sem-reabertura': {
    titulo: 'Sem reabertura',
    descricao: 'Nenhuma nota reaberta no mês',
    unidade: null,
  },
} as const;

export type IdConquista = keyof typeof CONQUISTAS;
export const IDS_CONQUISTAS = Object.keys(CONQUISTAS) as IdConquista[];

const metaSchema = z.object({
  indicador: z.enum(IDS_INDICADORES as [IndicadorMeta, ...IndicadorMeta[]]),
  comparacao: z.enum(COMPARACOES_META),
  valor: z
    .number({ error: 'Informe o valor da meta.' })
    .min(0, 'A meta não pode ser negativa.')
    .max(100_000, 'O valor da meta está alto demais.'),
  ligada: z.boolean(),
});

export type Meta = z.output<typeof metaSchema>;

const conquistaSchema = z.object({
  ligada: z.boolean(),
  /** Só nas conquistas com unidade (ex.: 95%, 15 dias). */
  valor: z.number().min(0).max(100_000).nullable(),
});

export const METAS_PADRAO: Meta[] = [
  { indicador: 'tempo-medio', comparacao: 'max', valor: 20, ligada: true },
  { indicador: 'pendentes', comparacao: 'max', valor: 100, ligada: true },
  { indicador: 'conferidas', comparacao: 'min', valor: 80, ligada: true },
  { indicador: 'paradas', comparacao: 'max', valor: 10, ligada: true },
  { indicador: 'mesmo-dia', comparacao: 'min', valor: 95, ligada: false },
];

export const CONQUISTAS_PADRAO: Record<IdConquista, z.output<typeof conquistaSchema>> = {
  'recorde-devolucoes': { ligada: true, valor: null },
  'conferidas-100': { ligada: true, valor: null },
  'mesmo-dia': { ligada: true, valor: 95 },
  'tempo-medio': { ligada: true, valor: 15 },
  'zero-paradas': { ligada: true, valor: null },
  'sem-reabertura': { ligada: true, valor: null },
};

export const metasSchema = z.object({
  metas: z
    .array(metaSchema)
    .max(IDS_INDICADORES.length)
    .refine(
      (metas) => new Set(metas.map((m) => m.indicador)).size === metas.length,
      'Cada indicador pode ter só uma meta.',
    )
    .refine(
      (metas) =>
        metas.every((m) => INDICADORES_META[m.indicador].unidade !== '%' || m.valor <= 100),
      'Meta em porcentagem vai de 0 a 100.',
    )
    .default(METAS_PADRAO),
  conquistas: z
    .object(
      Object.fromEntries(
        IDS_CONQUISTAS.map((id) => [id, conquistaSchema.default(CONQUISTAS_PADRAO[id])]),
      ) as Record<IdConquista, z.ZodDefault<typeof conquistaSchema>>,
    )
    .prefault({}),
  /**
   * Bloco "Prazo vencendo" do dashboard (requisitos §13.1): notas que estouram o prazo nos
   * próximos N dias (padrão 3).
   */
  prazoVencendoDias: z
    .number({ error: 'Informe os dias.' })
    .int('Use um número inteiro de dias.')
    .min(1, 'Use de 1 a 30 dias.')
    .max(30, 'Use de 1 a 30 dias.')
    .default(3),
  /** Ficha do fornecedor: "Prazo cumprido" fica verde a partir desta porcentagem (padrão 80). */
  prazoCumpridoMinimo: z
    .number({ error: 'Informe a porcentagem.' })
    .min(0, 'Use de 0 a 100%.')
    .max(100, 'Use de 0 a 100%.')
    .default(80),
  /**
   * Barras de meta: meta fora mas a até esta porcentagem do alvo mostra "falta pouco" (rodada 7,
   * Modo TV: 128 notas para uma meta de ≤ 100 é "falta pouco"; 17 para ≤ 10 não é).
   */
  faltaPoucoPercentual: z
    .number({ error: 'Informe a porcentagem.' })
    .min(1, 'Use de 1 a 100%.')
    .max(100, 'Use de 1 a 100%.')
    .default(30),
});

export type ConfigMetas = z.output<typeof metasSchema>;

/**
 * Situação da meta: cumprida (verde) ou não (vermelha) e o progresso da barra (0 a 1). Sem valor
 * (ex.: nenhuma devolução no período), fica sem cor. No "no máximo" que passou do limite, a barra
 * fica cheia (vermelha).
 */
export function avaliarMeta(
  meta: Pick<Meta, 'comparacao' | 'valor'>,
  atual: number | null,
): { cumprida: boolean | null; progresso: number } {
  if (atual == null) return { cumprida: null, progresso: 0 };
  const cumprida = meta.comparacao === 'max' ? atual <= meta.valor : atual >= meta.valor;
  if (!cumprida && meta.comparacao === 'max') return { cumprida, progresso: 1 };
  const progresso = meta.valor > 0 ? Math.min(1, atual / meta.valor) : 1;
  return { cumprida, progresso };
}

/**
 * Meta fora, mas perto: no "no máximo", até `percentual`% acima do alvo; no "no mínimo", até
 * `percentual`% abaixo.
 */
export function faltaPouco(
  meta: Pick<Meta, 'comparacao' | 'valor'>,
  atual: number | null,
  percentual: number,
): boolean {
  if (atual == null || avaliarMeta(meta, atual).cumprida) return false;
  const margem = (meta.valor * percentual) / 100;
  return meta.comparacao === 'max' ? atual <= meta.valor + margem : atual >= meta.valor - margem;
}

/** "18,4 de ≤ 20 dias", "86% de ≥ 80%". */
export function descreverMeta(
  meta: Pick<Meta, 'indicador' | 'comparacao' | 'valor'>,
  atual: number | null,
) {
  const { unidade } = INDICADORES_META[meta.indicador];
  const numero = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const comUnidade = (v: number) => (unidade === '%' ? `${numero(v)}%` : numero(v));
  const alvo = `${SIMBOLOS_COMPARACAO[meta.comparacao]} ${comUnidade(meta.valor)}${unidade === '%' ? '' : ` ${unidade}`}`;
  return `${atual == null ? '—' : comUnidade(atual)} de ${alvo}`;
}
