import { z } from 'zod';
import { TIPOS_NOTA } from './alertas';

/**
 * Dashboard (requisitos §13.1, §13.2 e §16.2; rodada 5, `1-dashboard-e-ficha.html`): blocos,
 * períodos, filtros e as regras puras dos números. Os cálculos com o banco ficam em
 * `src/worker/services/dashboard*.ts`.
 */

export const VISOES_DASHBOARD = ['situacao', 'analise'] as const;
export type VisaoDashboard = (typeof VISOES_DASHBOARD)[number];

export const ROTULOS_VISAO: Record<VisaoDashboard, string> = {
  situacao: 'Situação agora',
  analise: 'Análise do período',
};

/**
 * Blocos do dashboard, na ordem padrão. `ligado`: aparece para quem nunca editou o painel. O id
 * é gravado nas preferências: não renomeie um id em uso.
 */
export const BLOCOS_DASHBOARD = [
  { id: 'atencao', titulo: 'Precisa de atenção hoje', visao: 'situacao', ligado: true },
  { id: 'pendentes', titulo: 'Pendentes', visao: 'situacao', ligado: true },
  { id: 'em-transferencia', titulo: 'Em transferência', visao: 'situacao', ligado: true },
  { id: 'paradas', titulo: 'Notas paradas', visao: 'situacao', ligado: true },
  { id: 'prazo-vencendo', titulo: 'Prazo vencendo', visao: 'situacao', ligado: true },
  { id: 'armazenagem', titulo: 'Tempo em armazenagem', visao: 'situacao', ligado: true },
  { id: 'agenda', titulo: 'Agenda de saídas', visao: 'situacao', ligado: true },
  { id: 'falhas', titulo: 'Falhas', visao: 'situacao', ligado: false },
  {
    id: 'comparativo',
    titulo: 'Comparativo com o período anterior',
    visao: 'analise',
    ligado: true,
  },
  { id: 'tendencia', titulo: 'Tendência', visao: 'analise', ligado: true },
  { id: 'metas', titulo: 'Metas', visao: 'analise', ligado: true },
  { id: 'fornecedores', titulo: 'Por fornecedor', visao: 'analise', ligado: true },
  { id: 'motivos', titulo: 'Motivos', visao: 'analise', ligado: true },
  { id: 'conquistas', titulo: 'Conquistas do mês', visao: 'analise', ligado: true },
  { id: 'movimento', titulo: 'Movimento', visao: 'analise', ligado: false },
  { id: 'tempo-medio', titulo: 'Tempo médio por etapa', visao: 'analise', ligado: false },
  { id: 'produtos', titulo: 'Produtos que mais voltam', visao: 'analise', ligado: false },
  { id: 'categorias', titulo: 'Avarias por categoria', visao: 'analise', ligado: false },
  { id: 'filiais', titulo: 'Por filial', visao: 'analise', ligado: false },
  { id: 'fretes', titulo: 'Fretes', visao: 'analise', ligado: false },
  { id: 'conferencia', titulo: 'Conferência', visao: 'analise', ligado: false },
  { id: 'faltas-localizadas', titulo: 'Faltas localizadas no CD', visao: 'analise', ligado: false },
  { id: 'dia-semana', titulo: 'Entradas por dia da semana', visao: 'analise', ligado: false },
] as const satisfies readonly {
  id: string;
  titulo: string;
  visao: VisaoDashboard;
  ligado: boolean;
}[];

export type IdBloco = (typeof BLOCOS_DASHBOARD)[number]['id'];

export const IDS_BLOCOS = BLOCOS_DASHBOARD.map((b) => b.id) as IdBloco[];

export function ehBloco(valor: string): valor is IdBloco {
  return (IDS_BLOCOS as string[]).includes(valor);
}

export function blocoPorId(id: IdBloco) {
  return BLOCOS_DASHBOARD.find((b) => b.id === id)!;
}

/**
 * Blocos na ordem do usuário (preferência `dashboard.blocos`: os ligados, na ordem escolhida).
 * `null` = padrão. Id desconhecido (de uma versão antiga) é ignorado; os que não estão na lista
 * ficam desligados, depois dos ligados, na ordem padrão.
 */
export function blocosDoUsuario(
  preferencia: readonly string[] | null | undefined,
): { id: IdBloco; ligado: boolean }[] {
  if (!preferencia) return BLOCOS_DASHBOARD.map(({ id, ligado }) => ({ id, ligado }));
  const ligados = [...new Set(preferencia.filter(ehBloco))];
  return [
    ...ligados.map((id) => ({ id, ligado: true })),
    ...IDS_BLOCOS.filter((id) => !ligados.includes(id)).map((id) => ({ id, ligado: false })),
  ];
}

/** O que vai gravado na preferência: os ligados, na ordem. Igual ao padrão = `null`. */
export function preferenciaDosBlocos(blocos: readonly { id: IdBloco; ligado: boolean }[]) {
  const ligados = blocos.filter((b) => b.ligado).map((b) => b.id);
  const padrao = BLOCOS_DASHBOARD.filter((b) => b.ligado).map((b) => b.id);
  return ligados.join() === padrao.join() ? null : ligados;
}

// ---------------------------------------------------------------------------------------------
// Período
// ---------------------------------------------------------------------------------------------

export const PERIODOS_DASHBOARD = [
  'hoje',
  '7-dias',
  '30-dias',
  'mes-atual',
  'mes-anterior',
  '90-dias',
  'ano-atual',
  '12-meses',
] as const;

export type PeriodoDashboard = (typeof PERIODOS_DASHBOARD)[number];

export const ROTULOS_PERIODO: Record<PeriodoDashboard, string> = {
  hoje: 'Hoje',
  '7-dias': 'Últimos 7 dias',
  '30-dias': 'Últimos 30 dias',
  'mes-atual': 'Mês atual',
  'mes-anterior': 'Mês anterior',
  '90-dias': 'Últimos 90 dias',
  'ano-atual': 'Ano atual',
  '12-meses': 'Últimos 12 meses',
};

export const PERIODO_PADRAO: PeriodoDashboard = 'mes-atual';

/** Período padrão do usuário (preferência `dashboard.periodo`); desconhecido = padrão. */
export function periodoDoUsuario(preferencia: string | null | undefined): PeriodoDashboard {
  return (PERIODOS_DASHBOARD as readonly string[]).includes(preferencia ?? '')
    ? (preferencia as PeriodoDashboard)
    : PERIODO_PADRAO;
}

const DIA = 86_400_000;
/** Brasília (UTC−3, sem horário de verão), como `hojeEmBrasilia`. */
const FUSO = 3 * 3_600_000;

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

/** Meia-noite de Brasília (em ms UTC) do dia/mês/ano informado (mês de 0 a 11; aceita estouro). */
function meiaNoite(ano: number, mes: number, dia: number) {
  return Date.UTC(ano, mes, dia) + FUSO;
}

export type Intervalo = {
  inicio: number;
  fim: number;
  anteriorInicio: number;
  anteriorFim: number;
  /** "outubro de 2026", "últimos 7 dias". */
  rotulo: string;
  /** "setembro", "os 7 dias anteriores". */
  rotuloAnterior: string;
};

/**
 * Intervalo do período (início incluído, fim excluído) e o período anterior equivalente, para o
 * comparativo (requisitos §13.2): mês × mês anterior inteiro, ano × ano anterior, N dias × os N
 * dias antes.
 */
export function intervaloDoPeriodo(periodo: PeriodoDashboard, agora = Date.now()): Intervalo {
  const local = new Date(agora - FUSO);
  const [ano, mes, dia] = [local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()];
  const hoje = meiaNoite(ano, mes, dia);
  const amanha = meiaNoite(ano, mes, dia + 1);
  const nomeMes = (m: number) => MESES[((m % 12) + 12) % 12];
  const dias = (n: number): Intervalo => ({
    inicio: amanha - n * DIA,
    fim: amanha,
    anteriorInicio: amanha - 2 * n * DIA,
    anteriorFim: amanha - n * DIA,
    rotulo: `últimos ${n} dias`,
    rotuloAnterior: `os ${n} dias anteriores`,
  });
  switch (periodo) {
    case 'hoje':
      return {
        inicio: hoje,
        fim: amanha,
        anteriorInicio: hoje - DIA,
        anteriorFim: hoje,
        rotulo: 'hoje',
        rotuloAnterior: 'ontem',
      };
    case '7-dias':
      return dias(7);
    case '30-dias':
      return dias(30);
    case '90-dias':
      return dias(90);
    case 'mes-atual':
      return {
        inicio: meiaNoite(ano, mes, 1),
        fim: amanha,
        anteriorInicio: meiaNoite(ano, mes - 1, 1),
        anteriorFim: meiaNoite(ano, mes, 1),
        rotulo: `${nomeMes(mes)} de ${ano}`,
        rotuloAnterior: nomeMes(mes - 1),
      };
    case 'mes-anterior':
      return {
        inicio: meiaNoite(ano, mes - 1, 1),
        fim: meiaNoite(ano, mes, 1),
        anteriorInicio: meiaNoite(ano, mes - 2, 1),
        anteriorFim: meiaNoite(ano, mes - 1, 1),
        rotulo: `${nomeMes(mes - 1)} de ${new Date(Date.UTC(ano, mes - 1, 1)).getUTCFullYear()}`,
        rotuloAnterior: nomeMes(mes - 2),
      };
    case 'ano-atual':
      return {
        inicio: meiaNoite(ano, 0, 1),
        fim: amanha,
        anteriorInicio: meiaNoite(ano - 1, 0, 1),
        anteriorFim: meiaNoite(ano, 0, 1),
        rotulo: String(ano),
        rotuloAnterior: String(ano - 1),
      };
    case '12-meses':
      return {
        inicio: meiaNoite(ano - 1, mes, dia + 1),
        fim: amanha,
        anteriorInicio: meiaNoite(ano - 2, mes, dia + 1),
        anteriorFim: meiaNoite(ano - 1, mes, dia + 1),
        rotulo: 'últimos 12 meses',
        rotuloAnterior: 'os 12 meses anteriores',
      };
  }
}

/** Início (meia-noite de Brasília) dos últimos `n` meses, do mais antigo ao atual. */
export function mesesAte(agora: number, n = 12): { inicio: number; rotulo: string }[] {
  const local = new Date(agora - FUSO);
  const [ano, mes] = [local.getUTCFullYear(), local.getUTCMonth()];
  return Array.from({ length: n }, (_, i) => {
    const m = mes - (n - 1 - i);
    return { inicio: meiaNoite(ano, m, 1), rotulo: MESES[((m % 12) + 12) % 12].slice(0, 3) };
  });
}

/** Mês atual em Brasília (conquistas do mês). */
export function intervaloDoMes(agora = Date.now()) {
  return intervaloDoPeriodo('mes-atual', agora);
}

/** Segunda-feira (meia-noite de Brasília) da semana de `ms`. */
export function inicioDaSemana(ms: number): number {
  const local = new Date(ms - FUSO);
  const desdeSegunda = (local.getUTCDay() + 6) % 7;
  return meiaNoite(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - desdeSegunda);
}

/** Até quantas semanas para trás a sequência das conquistas é procurada. */
export const SEMANAS_SEQUENCIA = 52;

/**
 * Semanas seguidas, até a atual, em que a conquista foi cumprida ("3 semanas seguidas"; rodada 5,
 * bloco Conquistas do mês). `semanas` diz, pelo início de cada semana, se cumpriu. Semana passada
 * sem transferência (fora do mapa) quebra a sequência, como a não cumprida. A atual, ainda em
 * andamento, só conta se já estiver cumprida e nunca quebra (nem sem transferência ainda).
 */
export function semanasSeguidas(semanas: Map<number, boolean>, agora: number): number {
  let seguidas = 0;
  let semana = inicioDaSemana(agora);
  for (let i = 0; i < SEMANAS_SEQUENCIA; i++, semana = inicioDaSemana(semana - 1)) {
    if (semanas.get(semana)) seguidas++;
    else if (i > 0) break;
  }
  return seguidas;
}

// ---------------------------------------------------------------------------------------------
// Filtros (requisitos §13: período, fornecedor ou empresa, filial e tipo)
// ---------------------------------------------------------------------------------------------

const idOpcional = z.coerce.number().int().positive().optional().catch(undefined);

/** Filtros do dashboard (da URL: valor inválido é ignorado). */
export const filtrosDashboardSchema = z.object({
  visao: z.enum(VISOES_DASHBOARD).catch('situacao'),
  periodo: z.enum(PERIODOS_DASHBOARD).optional().catch(undefined),
  fornecedorId: idOpcional,
  /** Empresa: raiz do CNPJ (8 dígitos), todas as unidades. */
  raiz: z
    .string()
    .regex(/^\d{8}$/)
    .optional()
    .catch(undefined),
  filialId: idOpcional,
  tipo: z.enum(TIPOS_NOTA).optional().catch(undefined),
});

export type FiltrosDashboard = z.output<typeof filtrosDashboardSchema>;

/** Pedido à API: filtros + os blocos que a tela vai mostrar (só esses são calculados). */
export const pedidoDashboardSchema = filtrosDashboardSchema.extend({
  blocos: z
    .string()
    .optional()
    .transform((v) => (v ?? '').split(',').filter(ehBloco))
    .catch([]),
});

/**
 * Link para a lista de notas já filtrada (requisitos §13: "todos os números são clicáveis").
 * A lista não filtra por empresa nem por data exata: leva o fornecedor, a filial e o tipo.
 */
export function linkNotas(
  filtros: Pick<FiltrosDashboard, 'fornecedorId' | 'filialId' | 'tipo'>,
  extra: Record<string, string | number | undefined> = {},
): string {
  const p = new URLSearchParams();
  const todos = { ...extra, ...filtros };
  for (const [chave, valor] of Object.entries(todos)) {
    if (valor !== undefined && String(valor) !== '') p.set(chave, String(valor));
  }
  const busca = p.toString();
  return busca ? `/notas?${busca}` : '/notas';
}

// ---------------------------------------------------------------------------------------------
// Regras dos números
// ---------------------------------------------------------------------------------------------

/** Variação em % de `anterior` para `atual` (null quando não dá para comparar). */
export function variacaoPercentual(atual: number, anterior: number): number | null {
  if (!anterior) return null;
  return ((atual - anterior) / anterior) * 100;
}

/** Faixas do tempo em armazenagem (requisitos §13.1). */
export const FAIXAS_ARMAZENAGEM = [
  { id: '0-7', rotulo: '0–7 dias', ate: 7 },
  { id: '8-15', rotulo: '8–15 dias', ate: 15 },
  { id: '16-30', rotulo: '16–30 dias', ate: 30 },
  { id: '30+', rotulo: '> 30 dias', ate: Infinity },
] as const;

export function faixaArmazenagem(dias: number) {
  return FAIXAS_ARMAZENAGEM.find((f) => dias <= f.ate)!.id;
}

/** Dias (com uma casa) a partir de milissegundos. */
export function emDias(ms: number | null | undefined): number | null {
  return ms == null ? null : Math.round((ms / DIA) * 10) / 10;
}

/** Porcentagem inteira (0 a 100) de `parte` em `total`; sem total, null. */
export function porcentagem(parte: number, total: number): number | null {
  return total ? Math.round((parte / total) * 100) : null;
}

/**
 * Limites dos planos dos serviços (requisitos §18.2), para o consumo no Painel Admin. São do
 * plano contratado, não regra da empresa: mudam só se o plano mudar.
 */
export const LIMITES_SERVICOS = {
  /** Browser Rendering (gerador principal dos PDFs): minutos de navegador por dia. */
  minutosNavegadorDia: 10,
  /** PDFShift (gerador reserva): conversões por mês no plano grátis. */
  pdfsReservaMes: 50,
} as const;
