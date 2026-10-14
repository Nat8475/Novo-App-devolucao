import { z } from 'zod';
import { normalizarGtin } from './conferencia';

/** Catálogo de produtos de cada fornecedor (requisitos §6.6). */

/** GTIN digitado: aceita GTIN-8/12/13/14 e guarda como GTIN-14. */
const gtinSchema = z
  .string()
  .trim()
  .transform((texto, ctx) => {
    const gtin = normalizarGtin(texto.replace(/\D/g, ''));
    if (!gtin) {
      ctx.addIssue({ code: 'custom', message: `GTIN inválido: ${texto}. Confira os dígitos.` });
      return z.NEVER;
    }
    return gtin;
  });

const camposProduto = {
  descricao: z.string().trim().max(200).default(''),
  pecasPorEmbalagem: z
    .number({ error: 'Informe as peças por caixa.' })
    .int('Use um número inteiro.')
    .min(1, 'Use pelo menos 1 peça por caixa.')
    .max(10000)
    .nullable()
    .default(null),
  categoria: z.string().trim().max(100).default(''),
  gtins: z
    .array(gtinSchema)
    .max(20, 'Use no máximo 20 GTINs.')
    .default([])
    .refine((lista) => new Set(lista).size === lista.length, 'Há GTIN repetido na lista.'),
};

export const novoProdutoSchema = z.object({
  fornecedorId: z
    .number({ error: 'Escolha o fornecedor.' })
    .int()
    .positive('Escolha o fornecedor.'),
  /** Código Havan + variação, como o `cProd` das NFDs (ex.: `448866-2`). */
  codigo: z
    .string()
    .trim()
    .min(1, 'Informe o código Havan + variação.')
    .max(60)
    .regex(/^[\w.-]+$/, 'Use o código como está na nota (ex.: 448866-2).'),
  ...camposProduto,
});

export const alteracaoProdutoSchema = z.object(camposProduto);

export type DadosNovoProduto = z.output<typeof novoProdutoSchema>;
export type AlteracaoProduto = z.output<typeof alteracaoProdutoSchema>;
