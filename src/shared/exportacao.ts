import { z } from 'zod';
import { ALCANCES_VISAO } from './visoes';

/**
 * Exportação da lista de notas com escolha dos campos (requisitos §12, "Exportação para outros
 * setores"; rodada 4, tela 6): campos por grupo, uma linha por nota ou por item, formato e
 * seleções salvas. Os campos personalizados entram como `campo:<id>`.
 */

export const FORMATOS_EXPORTACAO = ['xlsx', 'csv', 'pdf'] as const;
export type FormatoExportacao = (typeof FORMATOS_EXPORTACAO)[number];

export const ROTULOS_FORMATO_EXPORTACAO: Record<FormatoExportacao, string> = {
  xlsx: 'Excel',
  csv: 'CSV',
  pdf: 'PDF',
};

export const LINHAS_EXPORTACAO = ['nota', 'item'] as const;
export type LinhaExportacao = (typeof LINHAS_EXPORTACAO)[number];

/** Até quantas linhas sai de uma vez (acima disso, filtre a lista). */
export const MAXIMO_LINHAS_EXPORTACAO = 20_000;

type Campo = {
  rotulo: string;
  /** Só existe na linha por item. */
  item?: boolean;
  /** Formato na tela e no PDF (no Excel vai como número). */
  formato?: 'moeda' | 'numero';
};

/** Campos fixos, por grupo, na ordem da janela (rodada 4, tela 6). */
export const GRUPOS_CAMPOS_EXPORTACAO = [
  {
    titulo: 'Nota',
    campos: {
      nfd: { rotulo: 'NFD' },
      tipo: { rotulo: 'Tipo' },
      status: { rotulo: 'Status' },
      chave: { rotulo: 'Chave de acesso' },
      nfOrigem: { rotulo: 'NF de origem' },
      percentualDevolvido: { rotulo: '% devolvido', formato: 'numero' },
      motivo: { rotulo: 'Motivo' },
      entrada: { rotulo: 'Entrada' },
    },
  },
  {
    titulo: 'Fornecedor',
    campos: {
      razaoSocial: { rotulo: 'Razão social' },
      cnpj: { rotulo: 'CNPJ' },
      codigoHavan: { rotulo: 'Código Havan' },
      filial: { rotulo: 'Filial' },
      comerciais: { rotulo: 'Comerciais' },
    },
  },
  {
    titulo: 'Valores e volumes',
    campos: {
      valor: { rotulo: 'Valor', formato: 'moeda' },
      pecas: { rotulo: 'Peças', formato: 'numero' },
      volumes: { rotulo: 'Volumes', formato: 'numero' },
      pallets: { rotulo: 'Pallets', formato: 'numero' },
      pesoBruto: { rotulo: 'Peso bruto (kg)', formato: 'numero' },
      dias: { rotulo: 'Dias em armazenagem', formato: 'numero' },
    },
  },
  {
    titulo: 'Itens',
    campos: {
      itemCodigo: { rotulo: 'Código + variação', item: true },
      itemDescricao: { rotulo: 'Descrição', item: true },
      itemQuantidade: { rotulo: 'Quantidade', item: true, formato: 'numero' },
      itemValor: { rotulo: 'Valor do item', item: true, formato: 'moeda' },
    },
  },
  {
    titulo: 'Transferência',
    campos: {
      transferencia: { rotulo: 'Nº da transferência' },
      frete: { rotulo: 'Frete' },
      valorFrete: { rotulo: 'Valor do frete', formato: 'moeda' },
      motoristaFrota: { rotulo: 'Motorista e frota' },
      dataEntrega: { rotulo: 'Data de entrega' },
    },
  },
  {
    titulo: 'Venda',
    campos: {
      vendaMotivo: { rotulo: 'Motivo da venda' },
      vendaValor: { rotulo: 'Valor da venda', formato: 'moeda' },
      vendaDocumento: { rotulo: 'Nº do documento' },
    },
  },
] as const satisfies { titulo: string; campos: Record<string, Campo> }[];

type Grupo = (typeof GRUPOS_CAMPOS_EXPORTACAO)[number];
type ChavesDe<G> = G extends { campos: infer C } ? Extract<keyof C, string> : never;
export type CampoFixo = ChavesDe<Grupo>;

export const CAMPOS_EXPORTACAO = Object.fromEntries(
  GRUPOS_CAMPOS_EXPORTACAO.flatMap((g) => Object.entries(g.campos)),
) as Record<CampoFixo, Campo>;

export function ehCampoFixo(campo: string): campo is CampoFixo {
  return Object.hasOwn(CAMPOS_EXPORTACAO, campo);
}

/** Id do campo personalizado (`campo:12` → 12), ou null. */
export function idCampoPersonalizado(campo: string): number | null {
  const m = /^campo:(\d{1,9})$/.exec(campo);
  return m ? Number(m[1]) : null;
}

/** Campos marcados ao abrir a janela sem seleção salva. */
export const CAMPOS_PADRAO_EXPORTACAO: CampoFixo[] = [
  'nfd',
  'tipo',
  'status',
  'nfOrigem',
  'entrada',
  'razaoSocial',
  'cnpj',
  'filial',
  'valor',
  'volumes',
  'pallets',
  'dias',
];

const campoSchema = z
  .string()
  .refine((c) => ehCampoFixo(c) || idCampoPersonalizado(c) != null, 'Campo desconhecido.');

const camposSchema = z
  .array(campoSchema)
  .min(1, 'Escolha pelo menos um campo.')
  .max(100, 'Escolha no máximo 100 campos.')
  .transform((campos) => [...new Set(campos)]);

/** Campos de item só valem na linha por item. */
const semItemNaLinhaPorNota = (s: { linhaPor: LinhaExportacao; campos: string[] }) =>
  s.linhaPor === 'item' || !s.campos.some((c) => ehCampoFixo(c) && CAMPOS_EXPORTACAO[c].item);

const MENSAGEM_ITEM = 'Os campos dos itens só saem com "Uma linha por item da nota".';

/** Pedido de exportação: os filtros da lista (a query da tela `/notas`), campos e formato. */
export const pedidoExportacaoSchema = z
  .object({
    filtros: z.record(z.string(), z.string().max(200)).default({}),
    campos: camposSchema,
    linhaPor: z.enum(LINHAS_EXPORTACAO).default('nota'),
    formato: z.enum(FORMATOS_EXPORTACAO),
  })
  .refine(semItemNaLinhaPorNota, { error: MENSAGEM_ITEM });

export type PedidoExportacao = z.input<typeof pedidoExportacaoSchema>;

/** "Salvar como nova seleção" (mesmo alcance das visões; publicar exige "Publicar visões"). */
export const selecaoExportacaoSchema = z
  .object({
    nome: z.string().trim().min(1, 'Dê um nome à seleção.').max(60, 'Use no máximo 60 caracteres.'),
    campos: camposSchema,
    linhaPor: z.enum(LINHAS_EXPORTACAO).default('nota'),
    formato: z.enum(FORMATOS_EXPORTACAO).nullable().default(null),
    alcance: z.enum(ALCANCES_VISAO).default('eu'),
    cargoId: z.number().int().positive().nullable().default(null),
  })
  .refine(semItemNaLinhaPorNota, { error: MENSAGEM_ITEM })
  .refine((s) => s.alcance !== 'cargo' || s.cargoId != null, {
    error: 'Escolha o cargo que vê a seleção.',
  });

export type SelecaoExportacao = z.input<typeof selecaoExportacaoSchema>;

/** Valor da célula em texto pt-BR (CSV e PDF): "18.240,50", "3,5". */
export function textoExportado(valor: string | number | null, formato?: Campo['formato']) {
  if (valor == null) return '';
  if (typeof valor === 'string') return valor;
  if (formato === 'moeda') {
    return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

/** Nome do arquivo: `notas-2026-10-19.csv`. */
export function nomeArquivoExportacao(formato: FormatoExportacao, dia: string) {
  return `notas-${dia}.${formato}`;
}
