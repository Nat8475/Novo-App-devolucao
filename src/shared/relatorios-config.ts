import { z } from 'zod';
import type { FrequenciaAlerta } from './alertas';
import { alertaSchema, destinatarioAlertaSchema, type AgendaAlerta } from './alertas-config';
import {
  filtrosRelatorio,
  pedidoRelatorioSchema,
  RELATORIOS,
  type TipoRelatorio,
} from './relatorios';

/** Variáveis do assunto e da abertura dos e-mails de relatório. */
export const VARIAVEIS_RELATORIO = {
  relatorio: 'Título do relatório (Mensal · setembro/2026)',
  data: 'Data do envio (19/10/2026)',
} as const;

/**
 * Relatórios de período fixo saem na frequência do período (o diário todo dia, o semanal toda
 * semana, o mensal todo mês); os demais escolhem a frequência.
 */
export const FREQUENCIA_FIXA: Partial<Record<TipoRelatorio, FrequenciaAlerta>> = {
  diario: 'diario',
  semanal: 'semanal',
  mensal: 'mensal',
};

/** Destinatários de relatório: sem "comerciais" e "filial", que dependem de um fornecedor. */
export const destinatarioRelatorioSchema = destinatarioAlertaSchema.refine(
  (d) => d.tipo !== 'comerciais' && d.tipo !== 'filial',
  'Relatório não tem fornecedor: escolha usuários, cargos ou e-mails.',
);

/**
 * Formato gravado até a fase 3: destinatários só por e-mail (`string[]`). Vira "avulso". A
 * frequência dos de período fixo é sempre a do período.
 */
function converterAntigo(tipo: TipoRelatorio, valor: unknown) {
  if (!valor || typeof valor !== 'object') return valor;
  const a = valor as Record<string, unknown>;
  const fixa = FREQUENCIA_FIXA[tipo];
  return {
    ...a,
    ...(Array.isArray(a.destinatarios) && {
      destinatarios: a.destinatarios.map((d) =>
        typeof d === 'string' ? { tipo: 'avulso', email: d } : d,
      ),
    }),
    ...(fixa && { frequencia: fixa }),
  };
}

const comDestinatario = (a: AgendaAlerta) => !a.ligado || a.destinatarios.length > 0;
const SEM_DESTINATARIO = { error: 'Informe pelo menos um destinatário para o envio agendado.' };

/** Agenda de um tipo de relatório: a mesma de um alerta (Painel Admin › Prazos e alertas). */
function agendamento(
  tipo: TipoRelatorio,
  padrao: { horario: string; frequencia: FrequenciaAlerta; diaSemana?: number },
) {
  return z
    .preprocess(
      (v) => converterAntigo(tipo, v),
      alertaSchema(
        {
          ...padrao,
          ligado: false,
          assunto: 'Relatório {relatorio}',
          abertura: 'Segue o relatório {relatorio}, gerado pelo RMS Transben.',
        },
        VARIAVEIS_RELATORIO,
      )
        .unwrap()
        .extend({
          // Os agendados saíam sempre, mesmo vazios: o padrão continua sendo enviar.
          enviarVazio: z.boolean().default(true),
          ...filtrosRelatorio,
        })
        .prefault({}),
    )
    .refine(
      (a) => a.destinatarios.every((d) => destinatarioRelatorioSchema.safeParse(d).success),
      'Relatório não tem fornecedor: escolha usuários, cargos ou e-mails.',
    )
    .refine(comDestinatario, SEM_DESTINATARIO);
}

/**
 * Relatórios em PDF (requisitos §12): cabeçalho, rodapé e cor do PDF e o envio agendado de cada
 * tipo. Os padrões dos horários vêm do protótipo (rodada 5, Painel Admin › Alertas). Agendados
 * começam desligados.
 */
export const relatoriosConfigSchema = z.object({
  /** Linha abaixo do título do PDF (ex.: nome do setor). Vazio = só o título. */
  cabecalho: z.string().trim().max(120, 'Use no máximo 120 caracteres.').default(''),
  /** Rodapé de cada página. Vazio = razão social, CNPJ e cidade da primeira empresa emissora. */
  rodape: z.string().trim().max(200, 'Use no máximo 200 caracteres.').default(''),
  /** Cor dos títulos e das barras do PDF. */
  cor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a cor no formato #17215a.')
    .default('#17215a'),
  /** Mostra o logo da Transben no topo. */
  logo: z.boolean().default(true),
  /** Usa o PDFShift quando o gerador principal falha (e há chave cadastrada). */
  reservaLigada: z.boolean().default(true),
  agendamentos: z
    .object({
      diario: agendamento('diario', { horario: '18:30', frequencia: 'diario' }),
      semanal: agendamento('semanal', { horario: '07:30', frequencia: 'semanal', diaSemana: 1 }),
      mensal: agendamento('mensal', { horario: '07:30', frequencia: 'mensal' }),
      fornecedor: agendamento('fornecedor', { horario: '07:30', frequencia: 'mensal' }),
      'tipo-nota': agendamento('tipo-nota', { horario: '07:30', frequencia: 'mensal' }),
      'tipo-frete': agendamento('tipo-frete', { horario: '07:30', frequencia: 'mensal' }),
      pendentes: agendamento('pendentes', {
        horario: '16:00',
        frequencia: 'semanal',
        diaSemana: 5,
      }),
      faltas: agendamento('faltas', { horario: '07:30', frequencia: 'mensal' }),
    } satisfies Record<TipoRelatorio, unknown>)
    .prefault({}),
});

export type ConfigRelatorios = z.output<typeof relatoriosConfigSchema>;

/** Período que o agendado cobre, dito na tela: "o dia do envio", "a semana anterior"… */
export function coberturaDoAgendado(tipo: TipoRelatorio, frequencia: FrequenciaAlerta): string {
  if (RELATORIOS[tipo].periodo === 'retrato') return 'as pendentes no momento do envio';
  if (frequencia === 'semanal') return 'a semana anterior (segunda a domingo)';
  if (frequencia === 'mensal') return 'o mês anterior';
  return 'o dia do envio';
}

/** Envio de um relatório por e-mail pela tela Relatórios: agora ou numa data e hora. */
export const envioRelatorioSchema = z.object({
  /** O relatório (o PDF pronto do mesmo período é reaproveitado). */
  pedido: pedidoRelatorioSchema,
  destinatarios: z
    .array(destinatarioRelatorioSchema)
    .min(1, 'Escolha pelo menos um destinatário.')
    .max(50, 'Use no máximo 50 destinatários.'),
  /** Milissegundos; null = enviar agora. */
  agendadoPara: z.number().int().positive().nullable().default(null),
});
