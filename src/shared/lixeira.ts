import { z } from 'zod';
import type { StatusNota } from './notas';
import type { Prazo } from './retencao';
import type { StatusTransferencia } from './transferencias';

/**
 * Lixeira (requisitos §14; rodada 4, "Lixeira"): regras puras usadas na tela e na API.
 * O item excluído fica com a data, quem excluiu e o motivo; some das telas e volta ao restaurar.
 * Depois do prazo `retencao.lixeira`, a limpeza diária apaga de vez.
 */

/** O que pode ir para a lixeira. */
export const TIPOS_LIXEIRA = ['nota', 'transferencia', 'arquivo', 'comentario'] as const;

export type TipoLixeira = (typeof TIPOS_LIXEIRA)[number];

/** Abas da tela, na ordem do protótipo. */
export const ABAS_LIXEIRA = ['tudo', 'nfds', 'transferencias', 'arquivos', 'comentarios'] as const;

export type AbaLixeira = (typeof ABAS_LIXEIRA)[number];

export const TITULOS_ABAS_LIXEIRA: Record<AbaLixeira, string> = {
  tudo: 'Tudo',
  nfds: 'NFDs',
  transferencias: 'Transferências',
  arquivos: 'Arquivos',
  comentarios: 'Comentários',
};

/** Tipo de cada aba (a aba "Tudo" mostra todos). */
export const TIPO_DA_ABA: Record<Exclude<AbaLixeira, 'tudo'>, TipoLixeira> = {
  nfds: 'nota',
  transferencias: 'transferencia',
  arquivos: 'arquivo',
  comentarios: 'comentario',
};

export const MAXIMO_MOTIVO_EXCLUSAO = 300;

/** Itens por vez ao excluir ou restaurar (o D1 limita os parâmetros de cada comando). */
export const MAXIMO_POR_VEZ = 50;

const motivo = z
  .string()
  .trim()
  .max(MAXIMO_MOTIVO_EXCLUSAO, `Use no máximo ${MAXIMO_MOTIVO_EXCLUSAO} caracteres no motivo.`);

/** Motivo obrigatório (NFD, transferência, arquivo). */
const motivoObrigatorio = motivo.min(1, 'Diga o motivo da exclusão.');

/** Excluir (mandar para a lixeira) uma ou várias notas, com motivo. */
export const excluirNotasSchema = z.object({
  ids: z
    .array(z.number().int().positive())
    .min(1, 'Escolha pelo menos uma nota.')
    .max(MAXIMO_POR_VEZ, `Exclua no máximo ${MAXIMO_POR_VEZ} notas de uma vez.`),
  motivo: motivoObrigatorio,
});

/** Excluir uma transferência ou um arquivo, com motivo. */
export const excluirItemSchema = z.object({
  tipo: z.enum(['transferencia', 'arquivo']),
  id: z.number().int().positive(),
  motivo: motivoObrigatorio,
});

/** Restaurar itens marcados (um ou vários, de qualquer tipo). */
export const restaurarSchema = z.object({
  itens: z
    .array(z.object({ tipo: z.enum(TIPOS_LIXEIRA), id: z.number().int().positive() }))
    .min(1, 'Escolha pelo menos um item.')
    .max(MAXIMO_POR_VEZ, `Restaure no máximo ${MAXIMO_POR_VEZ} itens de uma vez.`),
});

/**
 * Nota que pode ir para a lixeira: pendente ou arquivada. Em transferência, devolvida ou vendida,
 * ela faz parte de uma transferência ou de uma venda e o histórico delas ficaria quebrado.
 */
export const STATUS_NOTA_EXCLUIVEL: readonly StatusNota[] = ['pendente', 'arquivada'];

export function notaPodeSerExcluida(status: StatusNota): boolean {
  return STATUS_NOTA_EXCLUIVEL.includes(status);
}

/**
 * Transferência que pode ir para a lixeira: em transferência (ex.: criada com a filial errada; as
 * notas voltam para Pendente) ou cancelada. A concluída, com entrega registrada e comprovantes,
 * não pode (prazo fiscal dos comprovantes).
 */
export function transferenciaPodeSerExcluida(status: StatusTransferencia): boolean {
  return status === 'em-transferencia' || status === 'cancelada';
}

const DIA = 86_400_000;

/** Quando o item excluído em `excluidoEm` será apagado de vez (meses e anos pelo calendário). */
export function fimDaLixeira(excluidoEm: number, { quantidade, unidade }: Prazo): number {
  if (unidade === 'dias') return excluidoEm + quantidade * DIA;
  const data = new Date(excluidoEm);
  const meses = unidade === 'anos' ? quantidade * 12 : quantidade;
  const dia = data.getUTCDate();
  data.setUTCDate(1);
  data.setUTCMonth(data.getUTCMonth() + meses);
  const ultimoDia = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth() + 1, 0));
  data.setUTCDate(Math.min(dia, ultimoDia.getUTCDate()));
  return data.getTime();
}

/** "Apaga em N dias": dias que faltam, arredondados para cima (0 = sai na próxima limpeza). */
export function diasParaApagar(excluidoEm: number, prazo: Prazo, agora: number): number {
  return Math.max(0, Math.ceil((fimDaLixeira(excluidoEm, prazo) - agora) / DIA));
}

/** Com poucos dias, a tela pinta o prazo de vermelho (protótipo: "2 dias"). */
export const DIAS_ALERTA_LIXEIRA = 3;

/** "1 dia", "29 dias", "hoje". */
export function textoDiasParaApagar(dias: number): string {
  if (dias <= 0) return 'hoje';
  return dias === 1 ? '1 dia' : `${dias} dias`;
}
