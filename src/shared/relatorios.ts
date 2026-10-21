import { z } from 'zod';
import { periodoNaHora, type AgendaAlerta } from './alertas-config';

/**
 * Relatórios em PDF (requisitos §12; rodada 5, telas 1 e 2): tipos, período de cada um, pedido
 * de geração e a regra dos agendados. Regras puras, usadas na tela, na API e no cron.
 */

export const TIPOS_RELATORIO = [
  'diario',
  'semanal',
  'mensal',
  'fornecedor',
  'tipo-nota',
  'tipo-frete',
  'pendentes',
  'faltas',
] as const;

export type TipoRelatorio = (typeof TIPOS_RELATORIO)[number];

/** Como cada relatório escolhe o período: um dia, uma semana, um mês, um intervalo ou nenhum. */
export type PeriodoRelatorio = 'dia' | 'semana' | 'mes' | 'intervalo' | 'retrato';

export const RELATORIOS: Record<
  TipoRelatorio,
  { nome: string; descricao: string; periodo: PeriodoRelatorio }
> = {
  diario: { nome: 'Diário', descricao: 'Lançadas, saídas e pendências do dia', periodo: 'dia' },
  semanal: {
    nome: 'Semanal',
    descricao: 'Movimento da semana e notas paradas',
    periodo: 'semana',
  },
  mensal: { nome: 'Mensal', descricao: 'Fechamento do mês com comparativo', periodo: 'mes' },
  fornecedor: {
    nome: 'Por fornecedor',
    descricao: 'Por CNPJ ou agrupado por empresa',
    periodo: 'intervalo',
  },
  'tipo-nota': {
    nome: 'Por tipo de nota',
    descricao: 'Falta, avaria e rejeição',
    periodo: 'intervalo',
  },
  'tipo-frete': {
    nome: 'Por tipo de frete',
    descricao: 'Cobrados × cortesia, com valores',
    periodo: 'intervalo',
  },
  pendentes: { nome: 'Pendentes', descricao: 'Retrato das notas pendentes', periodo: 'retrato' },
  faltas: { nome: 'Faltas', descricao: 'Arquivadas e localizadas no CD', periodo: 'intervalo' },
};

export const SITUACOES_RELATORIO = ['gerando', 'pronto', 'falhou'] as const;
export const GERADORES_PDF = ['principal', 'reserva'] as const;
export type GeradorPdf = (typeof GERADORES_PDF)[number];

export const ROTULOS_GERADOR: Record<GeradorPdf, string> = {
  principal: 'Principal',
  reserva: 'Reserva',
};

/** Intervalo de dias pedido de uma vez (mais que isso pesa no banco e no PDF). */
export const MAXIMO_DIAS_RELATORIO = 366;

const dia = z.iso.date('Escolha uma data válida.');

/** Filtros do relatório (tela e agendados): todos = null. */
export const filtrosRelatorio = {
  /** Por CNPJ (um fornecedor) ou pela raiz do CNPJ (empresa agrupada). */
  fornecedorId: z.number().int().positive().nullable().default(null),
  raizCnpj: z
    .string()
    .regex(/^\d{8}$/, 'A raiz do CNPJ tem 8 dígitos.')
    .nullable()
    .default(null),
  filialId: z.number().int().positive().nullable().default(null),
};

/** Pedido de geração (tela de relatórios e cron). Datas em `AAAA-MM-DD`, no horário de Brasília. */
export const pedidoRelatorioSchema = z
  .object({
    tipo: z.enum(TIPOS_RELATORIO),
    /** Ignorados no retrato (pendentes). */
    inicio: dia.optional(),
    fim: dia.optional(),
    ...filtrosRelatorio,
    /** Gera outro PDF mesmo havendo um pronto do mesmo período. */
    forcar: z.boolean().default(false),
  })
  .superRefine((p, ctx) => {
    if (RELATORIOS[p.tipo].periodo === 'retrato') return;
    if (!p.inicio || !p.fim) {
      ctx.addIssue({ code: 'custom', message: 'Escolha o período do relatório.' });
      return;
    }
    if (p.inicio > p.fim) {
      ctx.addIssue({ code: 'custom', message: 'O início do período vem depois do fim.' });
    } else if (diasEntre(p.inicio, p.fim) >= MAXIMO_DIAS_RELATORIO) {
      ctx.addIssue({ code: 'custom', message: 'Escolha um período de até um ano.' });
    }
  });

export type PedidoRelatorio = z.input<typeof pedidoRelatorioSchema>;
export type PedidoRelatorioValido = z.output<typeof pedidoRelatorioSchema>;

const DIA = 86_400_000;
/** Brasília não tem horário de verão desde 2019. */
const FUSO_BRASILIA = 3 * 3_600_000;

const paraMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const paraDia = (ms: number) => new Date(ms).toISOString().slice(0, 10);

function diasEntre(inicio: string, fim: string) {
  return Math.round((paraMs(fim) - paraMs(inicio)) / DIA);
}

/** Soma dias a uma data `AAAA-MM-DD`. */
export function somarDias(d: string, dias: number): string {
  return paraDia(paraMs(d) + dias * DIA);
}

/** Dia de hoje em Brasília (`AAAA-MM-DD`). */
export function diaEmBrasilia(agora = Date.now()): string {
  return paraDia(agora - FUSO_BRASILIA);
}

/** Semana de segunda a domingo que contém o dia. */
export function semanaDe(d: string): { inicio: string; fim: string } {
  const diaSemana = new Date(paraMs(d)).getUTCDay();
  const inicio = somarDias(d, -((diaSemana + 6) % 7));
  return { inicio, fim: somarDias(inicio, 6) };
}

/** Mês que contém o dia. */
export function mesDe(d: string): { inicio: string; fim: string } {
  const [ano, mes] = d.split('-').map(Number);
  return { inicio: `${d.slice(0, 7)}-01`, fim: paraDia(Date.UTC(ano, mes, 0)) };
}

/**
 * Início e fim do período em milissegundos (meia-noite de Brasília do início até o último
 * milissegundo do dia do fim).
 */
export function periodoEmMs(inicio: string, fim: string): { inicio: number; fim: number } {
  return { inicio: paraMs(inicio) + FUSO_BRASILIA, fim: paraMs(fim) + DIA + FUSO_BRASILIA - 1 };
}

/** Semana ISO: `2026-W43`. */
export function semanaIso(d: string): string {
  const data = new Date(paraMs(d));
  const quinta = new Date(data.getTime() + (3 - ((data.getUTCDay() + 6) % 7)) * DIA);
  const ano = quinta.getUTCFullYear();
  const semana = Math.floor((quinta.getTime() - Date.UTC(ano, 0, 1)) / DIA / 7) + 1;
  return `${ano}-W${String(semana).padStart(2, '0')}`;
}

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const diaMes = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const diaMesAno = (d: string) => `${diaMes(d)}/${d.slice(0, 4)}`;

/** Nome do mês e ano: "setembro/2026". */
export function nomeDoMes(d: string): string {
  return `${MESES[Number(d.slice(5, 7)) - 1]}/${d.slice(0, 4)}`;
}

/** Período legível: "18/10/2026", "29/09 a 05/10", "setembro/2026". */
export function descreverPeriodo(tipo: TipoRelatorio, inicio?: string, fim?: string): string {
  if (!inicio || !fim) return '';
  const { periodo } = RELATORIOS[tipo];
  if (periodo === 'mes' || (inicio === mesDe(inicio).inicio && fim === mesDe(inicio).fim)) {
    return nomeDoMes(inicio);
  }
  if (inicio === fim) return diaMesAno(inicio);
  return inicio.slice(0, 4) === fim.slice(0, 4)
    ? `${diaMes(inicio)} a ${diaMes(fim)}`
    : `${diaMesAno(inicio)} a ${diaMesAno(fim)}`;
}

/** Título na lista "Gerados": "Mensal · setembro/2026", "Pendentes · 02/10". */
export function tituloRelatorio(
  pedido: Pick<PedidoRelatorioValido, 'tipo' | 'inicio' | 'fim'>,
  alvo: string | null,
  agora = Date.now(),
): string {
  const partes = [RELATORIOS[pedido.tipo].nome];
  if (alvo) partes.push(alvo);
  partes.push(
    RELATORIOS[pedido.tipo].periodo === 'retrato'
      ? diaMes(diaEmBrasilia(agora))
      : descreverPeriodo(pedido.tipo, pedido.inicio, pedido.fim),
  );
  return partes.join(' · ');
}

/** O que identifica o mesmo relatório (para reaproveitar o PDF pronto). */
export function chaveDaAssinatura(p: PedidoRelatorioValido, agora = Date.now()): string {
  const retrato = RELATORIOS[p.tipo].periodo === 'retrato';
  return JSON.stringify({
    tipo: p.tipo,
    // O retrato vale para o dia em que foi tirado.
    inicio: retrato ? diaEmBrasilia(agora) : p.inicio,
    fim: retrato ? diaEmBrasilia(agora) : p.fim,
    fornecedorId: p.fornecedorId,
    raizCnpj: p.raizCnpj,
    filialId: p.filialId,
  });
}

// --- Agendados ---

/**
 * O agendado deve sair agora? Mesma agenda dos alertas (`periodoNaHora`): passado o dia e o
 * horário, vale até o fim do período (o índice único de `alertas_envios` impede repetir).
 * Devolve o período do relatório e a chave do período em `alertas_envios`, ou null. Diário: o
 * próprio dia; semanal: a semana (segunda a domingo) anterior; mensal: o mês anterior; retrato
 * (pendentes): a chave do período da agenda.
 */
export function agendamentoDevido(
  tipo: TipoRelatorio,
  a: Pick<AgendaAlerta, 'ligado' | 'frequencia' | 'diaSemana' | 'diaMes' | 'horario'>,
  agora: number,
): { periodo: string; inicio?: string; fim?: string } | null {
  if (!a.ligado) return null;
  const chave = periodoNaHora(a, agora);
  if (!chave) return null;
  if (RELATORIOS[tipo].periodo === 'retrato') return { periodo: chave };
  const hoje = diaEmBrasilia(agora);
  if (a.frequencia === 'semanal') {
    const semana = semanaDe(somarDias(hoje, -7));
    return { periodo: semanaIso(semana.inicio), ...semana };
  }
  if (a.frequencia === 'mensal') {
    const mes = mesDe(somarDias(mesDe(hoje).inicio, -1));
    return { periodo: mes.inicio.slice(0, 7), ...mes };
  }
  return { periodo: hoje, inicio: hoje, fim: hoje };
}

// --- Vazio ---

/**
 * Indicadores que, todos zerados, deixam o relatório "vazio" ("Não enviar quando vazio" dos
 * agendados): sem notas lançadas nem saídas no período e filtro; pendentes sem nota pendente;
 * faltas sem falta lançada nem localizada; frete sem transferência. Os rótulos são os dos
 * indicadores do PDF (`services/relatorios-dados.ts`).
 */
const INDICADORES_DO_VAZIO: Record<TipoRelatorio, readonly string[]> = {
  diario: ['Lançadas', 'Saídas'],
  semanal: ['Lançadas', 'Saídas'],
  mensal: ['Lançadas', 'Saídas'],
  fornecedor: ['Lançadas', 'Saídas'],
  'tipo-nota': ['Lançadas', 'Saídas'],
  'tipo-frete': ['Transferências'],
  pendentes: ['Pendentes'],
  faltas: ['Faltas lançadas', 'Localizadas no CD'],
};

/** O relatório não tem nada a mostrar? Indicador que falta conta como "tem" (o envio sai). */
export function relatorioVazio(
  tipo: TipoRelatorio,
  indicadores: readonly { rotulo: string; valor: unknown }[],
): boolean {
  return INDICADORES_DO_VAZIO[tipo].every(
    (rotulo) => indicadores.find((i) => i.rotulo === rotulo)?.valor === 0,
  );
}
