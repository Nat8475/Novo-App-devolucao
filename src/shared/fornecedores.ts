import { z } from 'zod';
import { FREQUENCIAS_ALERTA } from './alertas';
import { valoresCamposSchema } from './campos-personalizados';
import { somenteDigitos, validarCnpj } from './cnpj';
import { listaEmailsSchema } from './emails';
import { UFS } from './filiais';

const dias = (max = 365) =>
  z
    .number({ error: 'Informe um número de dias.' })
    .int('Use um número inteiro de dias.')
    .min(0, 'O prazo não pode ser negativo.')
    .max(max, `Use no máximo ${max} dias.`);

/**
 * Alerta de nota parada do fornecedor (requisitos §11.2): cada campo vazio (null)
 * herda do padrão geral do Painel Admin.
 */
export const alertaFornecedorSchema = z.object({
  desligado: z.boolean().default(false),
  prazoDias: dias().min(1, 'Use pelo menos 1 dia.').nullable().default(null),
  prazoPorTipo: z
    .object({
      falta: dias().min(1, 'Use pelo menos 1 dia.').nullable(),
      avaria: dias().min(1, 'Use pelo menos 1 dia.').nullable(),
      rejeicao: dias().min(1, 'Use pelo menos 1 dia.').nullable(),
    })
    .nullable()
    .default(null),
  frequencia: z.enum(FREQUENCIAS_ALERTA).nullable().default(null),
});

export type AlertaFornecedor = z.output<typeof alertaFornecedorSchema>;

/** Dados que vêm do XML da NFD (ou digitados no cadastro manual). */
export const dadosNotaFornecedorSchema = z.object({
  cnpj: z
    .string()
    .transform(somenteDigitos)
    .refine(validarCnpj, 'CNPJ inválido. Confira os números.'),
  razaoSocial: z.string().trim().min(2, 'Informe a razão social.').max(160),
  inscricaoEstadual: z.string().trim().max(30).default(''),
  endereco: z.string().trim().max(200).default(''),
  cidade: z.string().trim().max(80).default(''),
  uf: z.union([z.enum(UFS), z.literal('')]).default(''),
  codigoHavan: z.string().trim().max(20).default(''),
});

/** Cadastro manual (decidido: permitido; a 1ª NFD atualiza os dados com o XML). */
export const novoFornecedorSchema = dadosNotaFornecedorSchema;

/** O que a Transben define no fornecedor (requisitos §6.3; rodada 3b). */
export const atendimentoFornecedorSchema = z.object({
  filialId: z.number().int().positive().nullable(),
  comercialIds: z.array(z.number().int().positive()).transform((l) => [...new Set(l)]),
  emails: listaEmailsSchema,
  copiaContatos: z.boolean(),
  /** null = padrão geral. */
  freetimeDias: dias().nullable(),
  alerta: alertaFornecedorSchema,
  ativo: z.boolean(),
});

/** Edição: atendimento e, só em cadastro manual ainda sem NFD, os dados da nota. */
export const alteracaoFornecedorSchema = atendimentoFornecedorSchema.extend({
  dadosNota: dadosNotaFornecedorSchema.omit({ cnpj: true }).optional(),
  /** Ausente = mantém os gravados (conferidos na API contra as definições). */
  camposPersonalizados: valoresCamposSchema.optional(),
});

export type DadosNovoFornecedor = z.output<typeof novoFornecedorSchema>;
export type AlteracaoFornecedor = z.output<typeof alteracaoFornecedorSchema>;

/** Cadastro incompleto: falta a filial ou os e-mails (requisitos §6.3). */
export function cadastroIncompleto(f: { filialId: number | null; emails: readonly string[] }) {
  return f.filialId == null || f.emails.length === 0;
}

/** O alerta tem algo diferente do padrão geral? (aba "Com prazo próprio"). */
export function temPrazoProprio(f: { freetimeDias: number | null; alerta: AlertaFornecedor }) {
  const a = f.alerta;
  return (
    f.freetimeDias != null ||
    a.desligado ||
    a.prazoDias != null ||
    a.prazoPorTipo != null ||
    a.frequencia != null
  );
}

/** Texto curto do freetime e do alerta para a lista (rodada 3b: "Próprio · 20 d"). */
export function resumoFreetime(freetimeDias: number | null, padrao: number) {
  return freetimeDias == null ? `Padrão · ${padrao} d` : `Próprio · ${freetimeDias} d`;
}

export function resumoAlerta(alerta: AlertaFornecedor, padraoDias: number) {
  if (alerta.desligado) return 'Desligado';
  if (alerta.prazoPorTipo) return 'Próprio · por tipo';
  return alerta.prazoDias == null ? `Padrão · ${padraoDias} d` : `Próprio · ${alerta.prazoDias} d`;
}
