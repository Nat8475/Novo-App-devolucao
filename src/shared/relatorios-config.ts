import { z } from 'zod';
import { listaEmailsSchema } from './emails';

const horario = (padrao: string) =>
  z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use o horário no formato 08:00.')
    .default(padrao);

const diaSemana = (padrao: number) => z.number().int().min(0).max(6).default(padrao);

/** Agendamento de um relatório por e-mail (rodada 5, "Agendar envio"; horários de Brasília). */
const agendamento = (padraoHorario: string) =>
  z.object({
    ligado: z.boolean().default(false),
    horario: horario(padraoHorario),
    destinatarios: listaEmailsSchema.default([]),
  });

const comDestinatario = (a: { ligado: boolean; destinatarios: string[] }) =>
  !a.ligado || a.destinatarios.length > 0;
const SEM_DESTINATARIO = { error: 'Informe pelo menos um destinatário para o envio agendado.' };

/**
 * Relatórios em PDF (requisitos §12): cabeçalho, rodapé e cor do PDF e os envios agendados.
 * Os padrões dos horários vêm do protótipo (rodada 5, Painel Admin › Alertas). Agendados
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
      diario: agendamento('18:30').refine(comDestinatario, SEM_DESTINATARIO).prefault({}),
      semanal: agendamento('07:30')
        .extend({ diaSemana: diaSemana(1) })
        .refine(comDestinatario, SEM_DESTINATARIO)
        .prefault({}),
      mensal: agendamento('07:30')
        .extend({
          diaMes: z.number().int().min(1).max(28, 'Escolha um dia de 1 a 28.').default(1),
        })
        .refine(comDestinatario, SEM_DESTINATARIO)
        .prefault({}),
      pendentes: agendamento('16:00')
        .extend({ diaSemana: diaSemana(5) })
        .refine(comDestinatario, SEM_DESTINATARIO)
        .prefault({}),
    })
    .prefault({}),
});

export type ConfigRelatorios = z.output<typeof relatoriosConfigSchema>;
