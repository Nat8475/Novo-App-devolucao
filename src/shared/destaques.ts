import { z } from 'zod';
import { ROTULOS_TIPO_NOTA, TIPOS_NOTA, type TipoNota } from './alertas';
import { ROTULOS_STATUS_NOTA, STATUS_NOTA, type StatusNota } from './notas';

/**
 * Destaques globais (requisitos §17; rodada 7, "Visões e destaques"): regras de cor nas listas de
 * notas, configuradas no Painel Admin e iguais para todos. Regras puras, usadas na tela do Admin,
 * na validação da API e na lista de notas (computador, celular e quadro).
 */

/** Cores das regras. Cada uma vira um token do tema (claro, escuro e alto contraste). */
export const CORES_DESTAQUE = ['vermelho', 'amarelo', 'azul', 'verde'] as const;

export type CorDestaque = (typeof CORES_DESTAQUE)[number];

export const ROTULOS_CORES_DESTAQUE: Record<CorDestaque, string> = {
  vermelho: 'Vermelho',
  amarelo: 'Amarelo',
  azul: 'Azul',
  verde: 'Verde',
};

/** Regras por configuração (a lista fica curta para ser lida de uma vez). */
export const MAXIMO_REGRAS_DESTAQUE = 10;

export const regraDestaqueSchema = z.object({
  ativa: z.boolean().default(true),
  status: z.enum(STATUS_NOTA, { error: 'Escolha o status da regra.' }),
  /** Sem tipo, vale para falta, avaria e rejeição. */
  tipo: z.enum(TIPOS_NOTA).nullable().default(null),
  /** Dias corridos desde a entrada ("parada há"); 0 vale para qualquer nota do status. */
  diasMaisQue: z
    .number({ error: 'Informe os dias da regra.' })
    .int('Use um número inteiro de dias.')
    .min(0, 'Os dias vão de 0 a 999.')
    .max(999, 'Os dias vão de 0 a 999.'),
  cor: z.enum(CORES_DESTAQUE, { error: 'Escolha a cor da regra.' }),
  /**
   * "Em Transferência agendada para hoje" (Fase 2): a nota está numa transferência ainda não
   * entregue com o agendamento de hoje (Brasília). Ligada, os dias não contam. Ausente nas
   * regras gravadas antes da Fase 2 (vale como desligada).
   */
  agendadaHoje: z.boolean().optional(),
});

export type RegraDestaque = z.output<typeof regraDestaqueSchema>;

/** Padrão do protótipo (rodada 7): pendente parada há mais de 30 dias em vermelho, 20 em amarelo. */
export const REGRAS_DESTAQUE_PADRAO: RegraDestaque[] = [
  { ativa: true, status: 'pendente', tipo: null, diasMaisQue: 30, cor: 'vermelho' },
  { ativa: true, status: 'pendente', tipo: null, diasMaisQue: 20, cor: 'amarelo' },
];

export const destaquesSchema = z.object({
  regras: z
    .array(regraDestaqueSchema)
    .max(MAXIMO_REGRAS_DESTAQUE, `Use no máximo ${MAXIMO_REGRAS_DESTAQUE} regras.`)
    .default(REGRAS_DESTAQUE_PADRAO),
});

/**
 * Nota como a lista a mostra: status, tipo, dias desde a entrada e, se estiver numa transferência
 * em andamento, se ela está agendada para hoje.
 */
export type NotaParaDestaque = {
  status: StatusNota;
  tipo: TipoNota;
  dias: number;
  agendadaHoje?: boolean;
};

/** Regra pronta "Em Transferência agendada para hoje" (para o Painel Admin oferecer). */
export const REGRA_AGENDADA_HOJE: RegraDestaque = {
  ativa: true,
  status: 'em-transferencia',
  tipo: null,
  diasMaisQue: 0,
  cor: 'azul',
  agendadaHoje: true,
};

/** A regra vale para a nota (só olha as condições; ativa ou não, quem decide é quem chama). */
export function regraBate(regra: RegraDestaque, nota: NotaParaDestaque): boolean {
  if (regra.status !== nota.status || (regra.tipo !== null && regra.tipo !== nota.tipo)) {
    return false;
  }
  if (regra.agendadaHoje) return Boolean(nota.agendadaHoje);
  return regra.diasMaisQue === 0 || nota.dias > regra.diasMaisQue;
}

/** A primeira regra ativa que bate com a nota, ou nada. */
export function destaqueDaNota(
  regras: readonly RegraDestaque[],
  nota: NotaParaDestaque,
): RegraDestaque | null {
  return regras.find((r) => r.ativa && regraBate(r, nota)) ?? null;
}

/** "Pendente de avaria parada há mais de 30 dias". */
export function descreverRegra(
  regra: Pick<RegraDestaque, 'status' | 'tipo' | 'diasMaisQue' | 'agendadaHoje'>,
  /** Nomes exibidos dos status (Painel Admin › Listas editáveis). */
  nomes: Record<StatusNota, string> = ROTULOS_STATUS_NOTA,
) {
  const tipo = regra.tipo ? ` de ${ROTULOS_TIPO_NOTA[regra.tipo].toLowerCase()}` : '';
  if (regra.agendadaHoje) return `${nomes[regra.status]}${tipo} agendada para hoje`;
  const dias =
    regra.diasMaisQue > 0
      ? ` há mais de ${regra.diasMaisQue} ${regra.diasMaisQue === 1 ? 'dia' : 'dias'}`
      : '';
  const verbo = regra.status === 'pendente' ? ' parada' : dias ? ', entrada' : '';
  return `${nomes[regra.status]}${tipo}${dias ? `${verbo}${dias}` : ''}`;
}
