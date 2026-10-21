import { z } from 'zod';
import { FREQUENCIAS_ALERTA, type FrequenciaAlerta } from './alertas';
import { variaveisDesconhecidas, type ConjuntoVariaveis } from './emails/variaveis';

/**
 * Alertas por tipo (requisitos §11.1 e §11.2; rodada 5, tela 3). A mesma lista vale para a coluna
 * `alertas_envios.tipo`. Os `relatorio-*` são os relatórios agendados (configurados em
 * `relatorios`); os demais são configurados aqui, na chave `alertas`.
 */
export const TIPOS_ALERTA = {
  'nota-parada': 'Nota parada',
  'transferencia-vencida': 'Transferência vencida',
  'relatorio-diario': 'Relatório diário',
  'relatorio-semanal': 'Relatório semanal',
  'relatorio-mensal': 'Relatório mensal',
  'relatorio-pendentes': 'Relatório de pendentes',
  'relatorio-fornecedor': 'Relatório por fornecedor',
  'relatorio-tipo-nota': 'Relatório por tipo de nota',
  'relatorio-tipo-frete': 'Relatório por tipo de frete',
  'relatorio-faltas': 'Relatório de faltas',
  'cadastro-incompleto': 'Cadastro incompleto',
  'falhas-sistema': 'Falhas do sistema',
} as const;

export type TipoAlerta = keyof typeof TIPOS_ALERTA;

export const IDS_TIPOS_ALERTA = Object.keys(TIPOS_ALERTA) as [TipoAlerta, ...TipoAlerta[]];

/** Alertas por e-mail desta configuração (o envio é do cron de alertas). */
export const ALERTAS_CONFIGURAVEIS = [
  'nota-parada',
  'transferencia-vencida',
  'cadastro-incompleto',
  'falhas-sistema',
] as const satisfies readonly TipoAlerta[];

export type AlertaConfiguravel = (typeof ALERTAS_CONFIGURAVEIS)[number];

/** Situação de cada execução (`alertas_envios.situacao`). */
export const SITUACOES_ALERTA = ['enviado', 'vazio', 'falhou', 'agendado'] as const;

export const ROTULOS_SITUACAO_ALERTA: Record<(typeof SITUACOES_ALERTA)[number], string> = {
  enviado: 'Enviado',
  vazio: 'Nada a avisar',
  falhou: 'Não enviado',
  // Envio único de relatório marcado para uma data e hora (`executado_em` = a hora marcada).
  agendado: 'Agendado',
};

/** Variáveis do assunto e da abertura dos e-mails de alerta. */
export const VARIAVEIS_ALERTA = {
  quantidade: 'Quantos itens o alerta avisa',
  data: 'Data do envio (19/10/2026)',
} as const;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Há um e-mail inválido nos destinatários.' }));

/**
 * Quem recebe (requisitos §11.1): usuários, todos de um cargo, e-mails fixos, e-mails avulsos e,
 * nos alertas com fornecedor (nota parada, transferência vencida), os comerciais e a filial dele.
 */
export const destinatarioAlertaSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('usuario'), id: z.number().int().positive() }),
  z.object({ tipo: z.literal('cargo'), id: z.number().int().positive() }),
  z.object({ tipo: z.literal('fixo'), email }),
  z.object({ tipo: z.literal('avulso'), email }),
  z.object({ tipo: z.literal('comerciais') }),
  z.object({ tipo: z.literal('filial') }),
]);

export type DestinatarioAlerta = z.infer<typeof destinatarioAlertaSchema>;

export const ROTULOS_DESTINATARIO: Record<DestinatarioAlerta['tipo'], string> = {
  usuario: 'Usuário',
  cargo: 'Cargo',
  fixo: 'Fixo',
  avulso: 'Avulso',
  comerciais: 'Comerciais',
  filial: 'Filial',
};

/** Alertas em que "comerciais" e "filial" do fornecedor fazem sentido. */
export const ALERTAS_COM_FORNECEDOR: readonly AlertaConfiguravel[] = [
  'nota-parada',
  'transferencia-vencida',
];

const textoModelo = (padrao: string, variaveis: ConjuntoVariaveis) =>
  z
    .string()
    .trim()
    .min(1, 'Preencha o texto.')
    .max(500, 'Use no máximo 500 caracteres.')
    .refine((texto) => !variaveisDesconhecidas(texto, variaveis).length, {
      error: (q) =>
        `Variável desconhecida: ${variaveisDesconhecidas(String(q.input), variaveis)
          .map((v) => `{${v}}`)
          .join(', ')}.`,
    })
    .default(padrao);

const horario = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use o horário no formato 08:00.');

type PadraoAlerta = {
  horario: string;
  assunto: string;
  abertura: string;
  ligado?: boolean;
  frequencia?: FrequenciaAlerta;
  diaSemana?: number;
  diaMes?: number;
};

/**
 * Um envio por tipo (alertas e relatórios agendados): ligado, destinatários, frequência, horário,
 * "quando não houver nada" e o modelo do e-mail.
 */
export function alertaSchema(
  padrao: PadraoAlerta,
  variaveis: ConjuntoVariaveis = VARIAVEIS_ALERTA,
) {
  return z
    .object({
      ligado: z.boolean().default(padrao.ligado ?? true),
      destinatarios: z
        .array(destinatarioAlertaSchema)
        .max(50, 'Use no máximo 50 destinatários.')
        .default([]),
      frequencia: z.enum(FREQUENCIAS_ALERTA).default(padrao.frequencia ?? 'diario'),
      /** Semanal: 0 = domingo … 6 = sábado. */
      diaSemana: z
        .number()
        .int()
        .min(0)
        .max(6)
        .default(padrao.diaSemana ?? 1),
      /** Mensal: até o dia 28, para existir em todos os meses. */
      diaMes: z
        .number({ error: 'Informe o dia do mês.' })
        .int()
        .min(1, 'Use um dia de 1 a 28.')
        .max(28, 'Use um dia de 1 a 28.')
        .default(padrao.diaMes ?? 1),
      horario: horario.default(padrao.horario),
      /** Envia mesmo sem nada a avisar (padrão: não envia). */
      enviarVazio: z.boolean().default(false),
      modelo: z
        .object({
          assunto: textoModelo(padrao.assunto, variaveis),
          abertura: textoModelo(padrao.abertura, variaveis),
        })
        .prefault({}),
    })
    .prefault({});
}

export type AgendaAlerta = z.output<ReturnType<typeof alertaSchema>>;

/** Configuração `alertas` (Painel Admin › Prazos e alertas). */
export const alertasSchema = z.object({
  /**
   * Nota parada: o prazo e a frequência padrão ficam em `alertaNotaParada`; cada fornecedor pode
   * ter os seus (`fornecedores.alerta`). Roda todo dia no horário e inclui só os fornecedores cuja
   * frequência pede envio (`fornecedorNaVez`).
   */
  'nota-parada': alertaSchema({
    horario: '08:00',
    assunto: 'Notas paradas · {quantidade} além do prazo · {data}',
    abertura: 'As notas abaixo estão pendentes há mais tempo que o prazo do fornecedor.',
  }),
  'transferencia-vencida': alertaSchema({
    horario: '08:00',
    assunto: 'Transferências vencidas · {quantidade} sem entrega · {data}',
    abertura: 'As transferências abaixo passaram da data agendada sem a entrega registrada.',
  }),
  'cadastro-incompleto': alertaSchema({
    horario: '09:00',
    assunto: 'Cadastro incompleto · {quantidade} fornecedores · {data}',
    abertura:
      'Os fornecedores abaixo foram criados automaticamente e ainda estão sem filial ou sem e-mails.',
  }),
  /** Na hora: frequência e horário não se aplicam. */
  'falhas-sistema': alertaSchema({
    horario: '00:00',
    assunto: 'Falhas do sistema · {quantidade} · {data}',
    abertura: 'O RMS encontrou as falhas abaixo. Confira para não atrasar a operação.',
  }),
  /**
   * Transferência vencida: dias depois da data agendada (prazo único e geral, requisitos §11.2).
   * 0 = vencida a partir do dia seguinte ao agendado, como na lista de transferências.
   */
  transferenciaVencidaDias: z
    .number({ error: 'Informe os dias da transferência vencida.' })
    .int()
    .min(0, 'Transferência vencida: de 0 a 90 dias.')
    .max(90, 'Transferência vencida: de 0 a 90 dias.')
    .default(0),
  /** Avisos do sininho feitos pela tarefa agendada (prazo vencendo, transferência vencida). */
  notificacoes: z
    .object({
      horario: horario.default('08:00'),
      /** "Prazo vencendo": notas que passam do prazo nos próximos dias. */
      prazoVencendoDias: z
        .number({ error: 'Informe os dias do prazo vencendo.' })
        .int()
        .min(1, 'Prazo vencendo: de 1 a 30 dias.')
        .max(30, 'Prazo vencendo: de 1 a 30 dias.')
        .default(3),
    })
    .prefault({}),
});

export type ConfigAlertas = z.infer<typeof alertasSchema>;

// --- Agenda (hora de Brasília, UTC−3 fixo) ------------------------------------------------------

const BRASILIA = 3 * 3_600_000;

function minutosDoDia(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Semana ISO (`2026-W43`) de uma data (pelos campos UTC). */
export function semanaIso(data: Date): string {
  const d = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()));
  // A quinta-feira da semana decide o ano.
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const ano = d.getUTCFullYear();
  const semana = 1 + Math.floor((d.getTime() - Date.UTC(ano, 0, 1)) / (7 * 86_400_000));
  return `${ano}-W${String(semana).padStart(2, '0')}`;
}

/** Período de um envio: `2026-10-19` (diário), `2026-W43` (semanal), `2026-10` (mensal). */
export function periodoDoAlerta(frequencia: FrequenciaAlerta, agora: number): string {
  const b = new Date(agora - BRASILIA);
  if (frequencia === 'semanal') return semanaIso(b);
  const iso = b.toISOString();
  return frequencia === 'mensal' ? iso.slice(0, 7) : iso.slice(0, 10);
}

/**
 * Período do alerta que já chegou na hora de sair, ou null se ainda não chegou. Passado o dia e o
 * horário marcados, vale até o fim do período: se o cron falhar na hora, sai na execução seguinte
 * (o índice único de `alertas_envios` impede repetir).
 */
export function periodoNaHora(
  a: { frequencia: FrequenciaAlerta; diaSemana: number; diaMes: number; horario: string },
  agora: number,
): string | null {
  const b = new Date(agora - BRASILIA);
  const passouHora = b.getUTCHours() * 60 + b.getUTCMinutes() >= minutosDoDia(a.horario);
  if (a.frequencia === 'semanal') {
    const hoje = (b.getUTCDay() + 6) % 7;
    const alvo = (a.diaSemana + 6) % 7;
    if (hoje < alvo || (hoje === alvo && !passouHora)) return null;
  } else if (a.frequencia === 'mensal') {
    const dia = b.getUTCDate();
    if (dia < a.diaMes || (dia === a.diaMes && !passouHora)) return null;
  } else if (!passouHora) {
    return null;
  }
  return periodoDoAlerta(a.frequencia, agora);
}

/** A execução do cron (a cada 5 minutos) cai nos 5 minutos que começam no horário. */
export function naJanelaDoHorario(horario: string, agora: number): boolean {
  const b = new Date(agora - BRASILIA);
  const diferenca = b.getUTCHours() * 60 + b.getUTCMinutes() - minutosDoDia(horario);
  return diferenca >= 0 && diferenca < 5;
}

/** Momento (ms) do horário de hoje em Brasília. */
export function horarioDeHoje(horario: string, agora: number): number {
  const b = new Date(agora - BRASILIA);
  b.setUTCHours(0, 0, 0, 0);
  return b.getTime() + minutosDoDia(horario) * 60_000 + BRASILIA;
}

export const NOMES_DIAS_SEMANA = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

/** "Diário · 08:00", "Segunda · 07:30", "Dia 1 · 07:30", "Na hora" (lista da rodada 5). */
export function resumoAgenda(
  tipo: TipoAlerta,
  a: { frequencia: FrequenciaAlerta; diaSemana: number; diaMes: number; horario: string },
): string {
  if (tipo === 'falhas-sistema') return 'Na hora';
  if (a.frequencia === 'semanal') return `${NOMES_DIAS_SEMANA[a.diaSemana]} · ${a.horario}`;
  if (a.frequencia === 'mensal') return `Dia ${a.diaMes} · ${a.horario}`;
  return `Diário · ${a.horario}`;
}

/**
 * Nota parada por fornecedor (requisitos §11.2): o fornecedor entra na execução de agora? Diário,
 * sempre; semanal, se ainda não entrou nesta semana; mensal, se ainda não entrou neste mês.
 * `anteriores` = momentos das execuções em que ele já entrou.
 */
export function fornecedorNaVez(
  frequencia: FrequenciaAlerta,
  anteriores: readonly number[],
  agora: number,
): boolean {
  if (frequencia === 'diario') return true;
  const atual = periodoDoAlerta(frequencia, agora);
  return !anteriores.some((m) => periodoDoAlerta(frequencia, m) === atual);
}
