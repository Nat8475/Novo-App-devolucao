import { z } from 'zod';
import { somenteDigitos, validarCnpj } from './cnpj';
import { emailSchema, listaEmailsSchema } from './emails';

export const UFS = [
  'AC',
  'AL',
  'AM',
  'AP',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PE',
  'PI',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SE',
  'SP',
  'TO',
] as const;

const textoObrigatorio = (mensagem: string, max = 120) =>
  z.string().trim().min(1, mensagem).max(max, `Use no máximo ${max} caracteres.`);

/** Filial da Transben (requisitos §6.1; rodada 3b). */
export const filialSchema = z.object({
  codigo: textoObrigatorio('Informe o código (ex.: F3).', 20),
  nome: textoObrigatorio('Informe o nome da filial.'),
  cnpj: z
    .string()
    .transform(somenteDigitos)
    .refine(validarCnpj, 'CNPJ inválido. Confira os números.'),
  endereco: z.string().trim().max(200, 'Use no máximo 200 caracteres.').default(''),
  cidade: textoObrigatorio('Informe a cidade.', 80),
  uf: z.enum(UFS, { error: 'Escolha a UF.' }),
  emails: listaEmailsSchema.default([]),
  matriz: z.boolean().default(false),
  ativa: z.boolean().default(true),
});

export type DadosFilial = z.output<typeof filialSchema>;

/** Comercial: pessoa da Transben que atende fornecedores (requisitos §6.2). */
export const comercialSchema = z.object({
  nome: textoObrigatorio('Informe o nome.'),
  email: emailSchema,
  ativo: z.boolean().default(true),
});

export type DadosComercial = z.output<typeof comercialSchema>;

/**
 * Cadastro e edição de comercial com os fornecedores que ele atende (rodada 3b).
 * Ao inativar quem tem fornecedores, informe quem assume (`substitutoId`; `null` = ninguém).
 */
export const alteracaoComercialSchema = comercialSchema.extend({
  fornecedorIds: z
    .array(z.number().int().positive())
    .transform((l) => [...new Set(l)])
    .optional(),
  substitutoId: z.number().int().positive().nullable().optional(),
});

export type AlteracaoComercial = z.output<typeof alteracaoComercialSchema>;
