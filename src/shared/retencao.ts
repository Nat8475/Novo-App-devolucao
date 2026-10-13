import { z } from 'zod';

/**
 * Prazos de retenção (requisitos §17 e §19.4): todos em dias, meses ou anos, com mínimo legal
 * em alguns. Regras puras, usadas na tela do Painel Admin, na validação da API e nas tarefas
 * agendadas.
 */

export const UNIDADES_PRAZO = ['dias', 'meses', 'anos'] as const;

export type UnidadePrazo = (typeof UNIDADES_PRAZO)[number];

export type Prazo = { quantidade: number; unidade: UnidadePrazo };

/** Duração média de cada unidade, em dias, para comparar prazos em unidades diferentes. */
const DIAS_POR_UNIDADE: Record<UnidadePrazo, number> = { dias: 1, meses: 30.4375, anos: 365.25 };

/** Prazo aproximado em dias (para comparar com o mínimo legal). */
export function prazoEmDias(prazo: Prazo): number {
  return prazo.quantidade * DIAS_POR_UNIDADE[prazo.unidade];
}

/** "1 dia", "12 meses", "5 anos". */
export function descreverPrazo({ quantidade, unidade }: Prazo): string {
  if (quantidade !== 1) return `${quantidade} ${unidade}`;
  return { dias: '1 dia', meses: '1 mês', anos: '1 ano' }[unidade];
}

/** O prazo cumpre o mínimo (com folga de arredondamento: 60 meses valem 5 anos). */
export function cumpreMinimo(prazo: Prazo, minimo: Prazo): boolean {
  return prazoEmDias(prazo) + 0.01 >= prazoEmDias(minimo);
}

/**
 * Data que fica `prazo` antes de `agora` (meses e anos pelo calendário, em UTC). O que começou
 * nessa data ou antes já passou do prazo.
 */
export function inicioDoPrazo(agora: number, { quantidade, unidade }: Prazo): Date {
  const data = new Date(agora);
  if (unidade === 'dias') return new Date(agora - quantidade * 86_400_000);
  const meses = unidade === 'anos' ? quantidade * 12 : quantidade;
  const dia = data.getUTCDate();
  data.setUTCDate(1);
  data.setUTCMonth(data.getUTCMonth() - meses);
  // 31/03 menos 1 mês = 28 ou 29/02 (último dia do mês), não 03/03.
  const ultimoDia = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth() + 1, 0));
  data.setUTCDate(Math.min(dia, ultimoDia.getUTCDate()));
  return data;
}

/** Schema de um prazo, com padrão e, quando há, mínimo legal (abaixo dele não deixa salvar). */
export function prazoSchema(nome: string, padrao: Prazo, minimo?: Prazo) {
  return z
    .object({
      quantidade: z
        .number({ error: `${nome}: informe o prazo.` })
        .int(`${nome}: use um número inteiro.`)
        .min(1, `${nome}: o prazo é de pelo menos 1.`)
        .max(999, `${nome}: use no máximo 999.`),
      unidade: z.enum(UNIDADES_PRAZO),
    })
    .refine((prazo) => !minimo || cumpreMinimo(prazo, minimo), {
      error: `${nome}: o mínimo legal é ${minimo ? descreverPrazo(minimo) : ''}.`,
    })
    .default(padrao);
}

/** Mínimos legais (requisitos §19.4). */
export const MINIMOS_RETENCAO = {
  comprovantes: { quantidade: 5, unidade: 'anos' },
  xmls: { quantidade: 5, unidade: 'anos' },
  acessos: { quantidade: 6, unidade: 'meses' },
} as const satisfies Record<string, Prazo>;

/**
 * As limpezas diárias rodam às 3h de Brasília (6h UTC; o Brasil não tem horário de verão desde
 * 2019), na primeira hora de pouco uso. O cron do Worker roda a cada 5 minutos; as tarefas
 * pesadas só nessa hora, cada vez com um lote limitado.
 */
export const HORA_DA_LIMPEZA_UTC = 6;

export const HORA_DA_LIMPEZA_BRASILIA = HORA_DA_LIMPEZA_UTC - 3;

/** O horário da execução do cron está na hora da limpeza diária. */
export function naHoraDaLimpeza(momento: number): boolean {
  return new Date(momento).getUTCHours() === HORA_DA_LIMPEZA_UTC;
}

/** Início da próxima limpeza diária (hoje às 3h de Brasília ou amanhã). */
export function proximaLimpeza(agora: number): Date {
  const data = new Date(agora);
  data.setUTCHours(HORA_DA_LIMPEZA_UTC, 0, 0, 0);
  if (data.getTime() + 3_600_000 <= agora) data.setUTCDate(data.getUTCDate() + 1);
  return data;
}
