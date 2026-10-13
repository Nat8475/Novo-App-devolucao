import { z } from 'zod';
import { ROTULOS_TIPO_NOTA, TIPOS_NOTA, type TipoNota } from './alertas';
import type { AlertaFornecedor } from './fornecedores';

/** Abas fixas da lista de notas (rodada 3a, tela 1). As visões salvas ficam depois delas. */
export const ABAS_NOTAS = [
  'todas',
  'pendentes',
  'paradas',
  'em-transferencia',
  'arquivadas',
] as const;

export type AbaNotas = (typeof ABAS_NOTAS)[number];

export const ROTULOS_ABAS_NOTAS: Record<AbaNotas, string> = {
  todas: 'Todas',
  pendentes: 'Pendentes',
  paradas: 'Paradas',
  'em-transferencia': 'Em transferência',
  arquivadas: 'Arquivadas',
};

export const PERIODOS_ENTRADA = ['todas', '7', '30', '90'] as const;

export const ROTULOS_PERIODOS: Record<(typeof PERIODOS_ENTRADA)[number], string> = {
  todas: 'qualquer data',
  '7': 'últimos 7 dias',
  '30': 'últimos 30 dias',
  '90': 'últimos 90 dias',
};

export const ORDENS_NOTAS = ['parada', 'entrada', 'valor', 'numero'] as const;

export const ROTULOS_ORDENS_NOTAS: Record<(typeof ORDENS_NOTAS)[number], string> = {
  parada: 'Mais antigas primeiro',
  entrada: 'Mais recentes primeiro',
  valor: 'Maior valor primeiro',
  numero: 'Maior número primeiro',
};

/** Colunas da tabela de notas que podem ser escondidas (a NFD fica sempre). */
export const COLUNAS_NOTAS = [
  'tipo',
  'fornecedor',
  'nfOrigem',
  'entrada',
  'parada',
  'volumes',
  'pallets',
  'valor',
  'status',
] as const;

export type ColunaNotas = (typeof COLUNAS_NOTAS)[number];

export const ROTULOS_COLUNAS_NOTAS: Record<ColunaNotas, string> = {
  tipo: 'Tipo',
  fornecedor: 'Fornecedor',
  nfOrigem: 'NF origem',
  entrada: 'Entrada',
  parada: 'Parada há',
  volumes: 'Volumes',
  pallets: 'Pallets',
  valor: 'Valor',
  status: 'Status',
};

/**
 * Colunas visíveis (na URL, "tipo,valor"): as desconhecidas são ignoradas e nenhuma ou todas
 * viram `undefined` (todas aparecem). Ficam sempre na ordem da tabela.
 */
export function lerColunas(valor: unknown): ColunaNotas[] | undefined {
  const lista = typeof valor === 'string' ? valor.split(',') : Array.isArray(valor) ? valor : [];
  const colunas = COLUNAS_NOTAS.filter((c) => lista.includes(c));
  return colunas.length && colunas.length < COLUNAS_NOTAS.length ? colunas : undefined;
}

/** Notas por página na lista. */
export const NOTAS_POR_PAGINA = 50;

const idOpcional = z.coerce.number().int().positive().optional().catch(undefined);

/** Filtros da lista (vêm da URL: valor inválido é ignorado, não dá erro). */
export const filtrosNotasSchema = z.object({
  aba: z.enum(ABAS_NOTAS).catch('pendentes'),
  tipo: z.enum(TIPOS_NOTA).optional().catch(undefined),
  fornecedorId: idOpcional,
  filialId: idOpcional,
  entrada: z.enum(PERIODOS_ENTRADA).catch('todas'),
  lancamento: z.enum(['todos', 'manual', 'automatico']).catch('todos'),
  busca: z.string().trim().max(80).optional().catch(undefined),
  ordem: z.enum(ORDENS_NOTAS).catch('parada'),
  /** Só muda a tabela na tela; o servidor não usa. */
  colunas: z.unknown().transform(lerColunas).optional(),
  pagina: z.coerce.number().int().min(1).max(10_000).catch(1),
});

export type FiltrosNotas = z.output<typeof filtrosNotasSchema>;

const DIA = 24 * 60 * 60 * 1000;

/** Dias corridos desde a entrada (requisitos §8: prazos em dias corridos). */
export function diasDesde(entrada: number, agora = Date.now()): number {
  return Math.max(0, Math.floor((agora - entrada) / DIA));
}

/**
 * Prazo de nota parada da nota: o do fornecedor para o tipo, o geral do fornecedor ou o padrão
 * do Admin (requisitos §11.2).
 */
export function prazoDaNota(alerta: AlertaFornecedor, tipo: TipoNota, padraoDias: number): number {
  return alerta.prazoPorTipo?.[tipo] ?? alerta.prazoDias ?? padraoDias;
}

/** Situação da aba numa frase ("pendente", "em transferência"…); "todas" não diz nada. */
const SITUACAO_DA_ABA: Record<AbaNotas, string> = {
  todas: '',
  pendentes: 'pendente',
  paradas: 'parada além do prazo',
  'em-transferencia': 'em transferência',
  arquivadas: 'arquivada',
};

/**
 * Filtro sem resultado (rodada 8, "Notas · filtro sem resultado"): explica o que os filtros
 * escondem, ex.: "Plásticos Rio Novo não tem NFD de rejeição pendente com entrada nos últimos
 * 30 dias." Os nomes do fornecedor e da filial vêm das opções da lista.
 */
export function explicarSemResultado(
  filtros: Pick<
    FiltrosNotas,
    'aba' | 'tipo' | 'fornecedorId' | 'filialId' | 'entrada' | 'lancamento' | 'busca'
  >,
  nomes: { fornecedor?: string; filial?: string } = {},
): string {
  const partes = [
    filtros.tipo ? `de ${ROTULOS_TIPO_NOTA[filtros.tipo].toLowerCase()}` : '',
    SITUACAO_DA_ABA[filtros.aba],
    filtros.filialId ? `da filial ${nomes.filial ?? 'escolhida'}` : '',
    filtros.entrada !== 'todas' ? `com entrada nos ${ROTULOS_PERIODOS[filtros.entrada]}` : '',
    filtros.lancamento === 'manual' ? 'lançada manualmente' : '',
    filtros.lancamento === 'automatico' ? 'lançada automaticamente' : '',
    filtros.busca ? `com "${filtros.busca}"` : '',
  ].filter(Boolean);
  const resto = partes.length ? ` ${partes.join(' ')}` : '';
  if (filtros.fornecedorId) {
    return `${nomes.fornecedor ?? 'O fornecedor escolhido'} não tem NFD${resto}.`;
  }
  return `Nenhuma NFD${resto}.`;
}
