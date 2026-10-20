import { z } from 'zod';
import { TIPOS_NOTA, type TipoNota } from './alertas';
import { LIMITES_ARQUIVO } from './arquivos';
import { valoresCamposSchema } from './campos-personalizados';
import { conferirChave, MENSAGENS_CHAVE, normalizarChave, partesDaChave } from './nfe/chave-acesso';

/** Situação da nota de retorno (requisitos §8). Os nomes exibidos serão editáveis no Admin. */
export const STATUS_NOTA = [
  'pendente',
  'em-transferencia',
  'devolvido',
  'venda',
  'arquivada',
] as const;

export type StatusNota = (typeof STATUS_NOTA)[number];

export const ROTULOS_STATUS_NOTA: Record<StatusNota, string> = {
  pendente: 'Pendente',
  'em-transferencia': 'Em Transferência',
  devolvido: 'Devolvido',
  venda: 'Venda',
  arquivada: 'Arquivada',
};

/**
 * Situação de uma nota recém-lançada. A NFD de falta só vai para Arquivada depois do e-mail
 * (requisitos §8.1): enquanto o e-mail não sai, fica Pendente.
 */
export function statusAoLancar(_tipo: TipoNota): StatusNota {
  return 'pendente';
}

/** Código do lançamento mostrado no e-mail e nas telas (ex.: `LAN-000123`). */
export function codigoLancamento(id: number): string {
  return `LAN-${String(id).padStart(6, '0')}`;
}

/** A rejeição exige o motivo digitado do papel (requisitos §3; rodada 3a, tela 7). */
export const MENSAGEM_FALTA_MOTIVO = 'Preencha o motivo da rejeição, como está escrito no papel.';

const chaveSchema = z
  .string()
  .transform(normalizarChave)
  .superRefine((chave, ctx) => {
    const problema = conferirChave(chave);
    if (problema) ctx.addIssue({ code: 'custom', message: MENSAGENS_CHAVE[problema] });
  });

/** O que o usuário informa em cada nota lida (requisitos §7, passo 5). */
export const notaDoLancamentoSchema = z.object({
  chave: chaveSchema,
  /** Só quando o XML não permitiu classificar a NFD (requisitos §3.1). */
  tipo: z.enum(TIPOS_NOTA).nullable().default(null),
  /** Rejeição: obrigatório, digitado do papel. Nas NFDs, o motivo vem do XML. */
  motivo: z.string().trim().max(300, 'Use no máximo 300 caracteres.').default(''),
  pallets: z
    .number({ error: 'Informe um número de pallets.' })
    .int('Use um número inteiro de pallets.')
    .min(0, 'O número de pallets não pode ser negativo.')
    .max(999, 'Use no máximo 999 pallets.')
    .nullable()
    .default(null),
  observacoes: z.string().trim().max(1000, 'Use no máximo 1000 caracteres.').default(''),
  /** Arquivos já enviados (`POST /api/arquivos`), ligados à nota no lançamento. */
  fotos: z
    .array(z.number().int().positive())
    .max(LIMITES_ARQUIVO.foto.maximoPorNota, 'Fotos demais numa nota.')
    .default([]),
  comunicados: z
    .array(z.number().int().positive())
    .max(LIMITES_ARQUIVO.comunicado.maximoPorNota, 'Arquivos de comunicado demais numa nota.')
    .default([]),
});

export type NotaDoLancamento = z.output<typeof notaDoLancamentoSchema>;

export const lancamentoSchema = z.object({
  notas: z
    .array(notaDoLancamentoSchema)
    .min(1, 'Leia pelo menos uma nota.')
    .max(200, 'Lance no máximo 200 notas de uma vez.')
    .refine(
      (notas) => new Set(notas.map((n) => n.chave)).size === notas.length,
      'A mesma nota aparece duas vezes no lançamento.',
    ),
});

export type DadosLancamento = z.input<typeof lancamentoSchema>;

const numeroPositivo = (rotulo: string, maximo: number) =>
  z
    .number({ error: `Informe ${rotulo}.` })
    .min(0, `Confira ${rotulo}: não pode ser negativo.`)
    .max(maximo, `Confira ${rotulo}: o valor está alto demais.`);

/** Item digitado no lançamento manual (opcional; requisitos §7.1). */
export const itemManualSchema = z.object({
  descricao: z.string().trim().min(2, 'Descreva o item.').max(200),
  quantidade: numeroPositivo('a quantidade', 1_000_000),
  valor: numeroPositivo('o valor do item', 100_000_000),
});

/**
 * Lançamento manual (requisitos §7.1; rodada 3a, tela 5): quando não há XML. A chave é opcional;
 * com ela, número e série têm de bater e o sistema poderá completar a nota com o XML depois.
 */
export const lancamentoManualSchema = notaDoLancamentoSchema
  .omit({ chave: true, tipo: true })
  .extend({
    chave: z
      .string()
      .transform(normalizarChave)
      .refine((chave) => !chave || !conferirChave(chave), {
        message: 'Chave de acesso inválida. Confira os 44 números ou deixe em branco.',
      })
      .default(''),
    numero: z
      .number({ error: 'Informe o número da nota.' })
      .int('O número da nota é inteiro.')
      .min(1, 'Informe o número da nota.')
      .max(999_999_999, 'O número da nota tem até 9 dígitos.'),
    serie: z
      .number({ error: 'Informe a série.' })
      .int('A série é um número inteiro.')
      .min(0, 'Informe a série.')
      .max(999, 'A série tem até 3 dígitos.'),
    emissao: z.iso.date('Informe a data de emissão.'),
    tipo: z.enum(TIPOS_NOTA, { error: 'Escolha o tipo da nota.' }),
    fornecedorId: z
      .number({ error: 'Escolha o fornecedor do cadastro.' })
      .int()
      .positive('Escolha o fornecedor do cadastro.'),
    nfOrigem: z
      .number({ error: 'Informe o número da NF de origem.' })
      .int('O número da NF de origem é inteiro.')
      .min(1, 'Informe o número da NF de origem.')
      .max(999_999_999, 'O número da NF de origem tem até 9 dígitos.')
      .nullable()
      .default(null),
    volumes: z
      .number({ error: 'Informe os volumes.' })
      .int('Os volumes são um número inteiro.')
      .min(0, 'Os volumes não podem ser negativos.')
      .max(100_000, 'Confira os volumes.')
      .default(0),
    pesoBruto: numeroPositivo('o peso bruto', 1_000_000).default(0),
    valorTotal: numeroPositivo('o valor total', 100_000_000),
    itens: z.array(itemManualSchema).max(500, 'Itens demais.').default([]),
    /** Conferidos no servidor contra as definições (`validarCampos`), como na edição. */
    camposPersonalizados: valoresCamposSchema.default({}),
  })
  .superRefine((dados, ctx) => {
    if (dados.tipo === 'rejeicao' && !dados.motivo) {
      ctx.addIssue({ code: 'custom', path: ['motivo'], message: MENSAGEM_FALTA_MOTIVO });
    }
    if (dados.chave) {
      const partes = partesDaChave(dados.chave);
      if (partes.numero !== dados.numero || partes.serie !== dados.serie) {
        ctx.addIssue({
          code: 'custom',
          path: ['numero'],
          message: `O número e a série não conferem com a chave (nota ${partes.numero}, série ${partes.serie}).`,
        });
      }
    }
  });

export type DadosLancamentoManual = z.output<typeof lancamentoManualSchema>;
export type FormLancamentoManual = z.input<typeof lancamentoManualSchema>;

/** Fotos tiradas depois do lançamento (decisão do usuário, 13/10/2026): ids de `POST /api/arquivos`. */
export const adicionarFotosSchema = z.object({
  fotos: z
    .array(z.number().int().positive())
    .min(1, 'Escolha pelo menos uma foto.')
    .max(50, 'Envie no máximo 50 fotos de cada vez.'),
});
