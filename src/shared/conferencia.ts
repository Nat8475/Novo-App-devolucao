import { z } from 'zod';

/**
 * Conferência por bipagem (requisitos §9.5) e catálogo de produtos (§6.6): regras puras, usadas
 * na tela (inclusive sem internet) e na API.
 */

/** Situação da conferência de uma transferência. */
export const STATUS_CONFERENCIA = ['em-andamento', 'concluida'] as const;

export type StatusConferencia = (typeof STATUS_CONFERENCIA)[number];

// ---------------------------------------------------------------------------------------------
// Códigos da etiqueta sorter
// ---------------------------------------------------------------------------------------------

/** Dígito verificador GS1 (módulo 10) dos dígitos sem o verificador. */
export function digitoVerificadorGs1(semDigito: string): number {
  let soma = 0;
  for (let i = 0; i < semDigito.length; i++) {
    const d = Number(semDigito[semDigito.length - 1 - i]);
    soma += i % 2 === 0 ? d * 3 : d;
  }
  return (10 - (soma % 10)) % 10;
}

/** GTIN-8/12/13/14 válido, devolvido como GTIN-14 (com zeros à esquerda); null se inválido. */
export function normalizarGtin(texto: string): string | null {
  const digitos = texto.trim();
  if (!/^\d{8}$|^\d{12,14}$/.test(digitos)) return null;
  const gtin = digitos.padStart(14, '0');
  return digitoVerificadorGs1(gtin.slice(0, 13)) === Number(gtin[13]) ? gtin : null;
}

/** Bits da empresa e da referência do item por partição do SGTIN-96 (padrão GS1 EPC TDS). */
const PARTICOES_SGTIN = [
  { empresaBits: 40, empresaDigitos: 12, itemBits: 4, itemDigitos: 1 },
  { empresaBits: 37, empresaDigitos: 11, itemBits: 7, itemDigitos: 2 },
  { empresaBits: 34, empresaDigitos: 10, itemBits: 10, itemDigitos: 3 },
  { empresaBits: 30, empresaDigitos: 9, itemBits: 14, itemDigitos: 4 },
  { empresaBits: 27, empresaDigitos: 8, itemBits: 17, itemDigitos: 5 },
  { empresaBits: 24, empresaDigitos: 7, itemBits: 20, itemDigitos: 6 },
  { empresaBits: 20, empresaDigitos: 6, itemBits: 24, itemDigitos: 7 },
];

/**
 * Decodifica o QR da etiqueta sorter: GS1 EPC SGTIN-96 em hexadecimal (24 caracteres).
 * Ex.: `305B03234784464000000B7E` → GTIN `17896459704572`, série `2942`.
 */
export function decodificarSgtin96(hex: string): { gtin: string; serie: string } | null {
  const texto = hex.trim().toUpperCase();
  if (!/^[0-9A-F]{24}$/.test(texto)) return null;
  const bits = BigInt(`0x${texto}`);
  const campo = (inicio: number, tamanho: number) =>
    (bits >> BigInt(96 - inicio - tamanho)) & ((1n << BigInt(tamanho)) - 1n);

  if (campo(0, 8) !== 0x30n) return null;
  const particao = PARTICOES_SGTIN[Number(campo(11, 3))];
  if (!particao) return null;
  const empresa = campo(14, particao.empresaBits).toString().padStart(particao.empresaDigitos, '0');
  const item = campo(14 + particao.empresaBits, particao.itemBits)
    .toString()
    .padStart(particao.itemDigitos, '0');
  if (empresa.length !== particao.empresaDigitos || item.length !== particao.itemDigitos) {
    return null;
  }
  // GTIN-14: indicador (1º dígito da referência) + empresa + resto da referência + verificador.
  const semDigito = item[0] + empresa + item.slice(1);
  const gtin = semDigito + digitoVerificadorGs1(semDigito);
  return { gtin, serie: campo(58, 38).toString() };
}

export type CodigoLido = { gtin: string; serie: string | null };

/** QR (SGTIN-96: caixa única) ou código de barras (GTIN: só o tipo de caixa). */
export function interpretarCodigo(texto: string): CodigoLido | null {
  const limpo = texto.trim();
  const qr = decodificarSgtin96(limpo);
  if (qr) return qr;
  // Leitores USB costumam mandar o GS1-128 com o identificador (01) na frente.
  const gtin = normalizarGtin(limpo.replace(/^\(?01\)?(?=\d{14}$)/, ''));
  return gtin ? { gtin, serie: null } : null;
}

// ---------------------------------------------------------------------------------------------
// Contagem
// ---------------------------------------------------------------------------------------------

/** Item de uma NFD da transferência (o `cProd` é o código Havan + variação). */
export type ItemEsperado = {
  notaId: number;
  numeroNota: number;
  codigo: string;
  descricao: string;
  /** Quantidade na nota, em peças. */
  quantidade: number;
};

/** GTIN conhecido no catálogo do fornecedor. */
export type GtinCatalogo = {
  gtin: string;
  produtoId: number;
  codigo: string;
  pecasPorCaixa: number | null;
};

/** Leitura já registrada (ou guardada no aparelho), como entra na contagem. */
export type LeituraContada = {
  gtin: string | null;
  serie: string | null;
  codigoItem: string | null;
  pecas: number;
  manual: boolean;
  repetida: boolean;
};

export type SituacaoLeitura = 'contada' | 'repetida' | 'desconhecida';

export type LeituraResolvida = {
  situacao: SituacaoLeitura;
  produtoId: number | null;
  codigoItem: string | null;
  notaId: number | null;
  pecas: number;
};

/**
 * Resolve uma caixa bipada: repetida (mesmo QR já lido), contada (GTIN conhecido, com peças
 * por caixa) ou desconhecida (o usuário liga o GTIN a um item da nota).
 */
export function resolverLeitura(
  lido: CodigoLido,
  catalogo: readonly GtinCatalogo[],
  itens: readonly ItemEsperado[],
  anteriores: readonly Pick<LeituraContada, 'gtin' | 'serie' | 'repetida' | 'manual'>[],
): LeituraResolvida {
  const vazio = { produtoId: null, codigoItem: null, notaId: null, pecas: 0 };
  if (
    lido.serie !== null &&
    anteriores.some(
      (l) => !l.manual && !l.repetida && l.gtin === lido.gtin && l.serie === lido.serie,
    )
  ) {
    return { situacao: 'repetida', ...vazio };
  }
  const produto = catalogo.find((p) => p.gtin === lido.gtin && (p.pecasPorCaixa ?? 0) > 0);
  if (!produto) return { situacao: 'desconhecida', ...vazio };
  return {
    situacao: 'contada',
    produtoId: produto.produtoId,
    codigoItem: produto.codigo,
    notaId: itens.find((i) => i.codigo === produto.codigo)?.notaId ?? null,
    pecas: produto.pecasPorCaixa!,
  };
}

/** Linha da conferência: um código de produto (somando as NFDs em que aparece). */
export type LinhaConferencia = {
  codigo: string;
  descricao: string;
  notas: { id: number; numero: number }[];
  /** Peças nas NFDs (0 quando o produto não está em nenhuma nota da transferência). */
  esperado: number;
  pecasPorCaixa: number | null;
  /** Caixas esperadas, quando as peças por caixa são conhecidas. */
  caixasEsperadas: number | null;
  caixas: number;
  pecasManuais: number;
  conferido: number;
  /** conferido − esperado: negativo é falta, positivo é sobra. */
  diferenca: number;
};

export type ResumoConferencia = {
  linhas: LinhaConferencia[];
  caixasLidas: number;
  repetidas: number;
  pecasManuais: number;
  /** GTINs bipados ainda sem produto ligado. */
  gtinsDesconhecidos: string[];
  falta: number;
  sobra: number;
  itensComFalta: number;
  itensComSobra: number;
  divergente: boolean;
};

/**
 * Conta caixas × peças por caixa (mais as peças manuais) e compara com as NFDs por código do
 * produto, mostrando falta e sobra. GTIN ainda desconhecido também deixa a conferência divergente.
 */
export function calcularConferencia(
  itens: readonly ItemEsperado[],
  leituras: readonly LeituraContada[],
  pecasPorCaixa: ReadonlyMap<string, number | null> = new Map(),
): ResumoConferencia {
  const linhas = new Map<string, LinhaConferencia>();
  const linha = (codigo: string, descricao = '') => {
    let atual = linhas.get(codigo);
    if (!atual) {
      atual = {
        codigo,
        descricao,
        notas: [],
        esperado: 0,
        pecasPorCaixa: pecasPorCaixa.get(codigo) ?? null,
        caixasEsperadas: null,
        caixas: 0,
        pecasManuais: 0,
        conferido: 0,
        diferenca: 0,
      };
      linhas.set(codigo, atual);
    }
    return atual;
  };

  for (const item of itens) {
    const l = linha(item.codigo, item.descricao);
    l.esperado += item.quantidade;
    if (!l.notas.some((n) => n.id === item.notaId)) {
      l.notas.push({ id: item.notaId, numero: item.numeroNota });
    }
  }

  let caixasLidas = 0;
  let repetidas = 0;
  let pecasManuais = 0;
  const desconhecidos = new Set<string>();
  for (const leitura of leituras) {
    if (leitura.repetida) {
      repetidas++;
      continue;
    }
    if (!leitura.manual) caixasLidas++;
    if (!leitura.codigoItem) {
      if (!leitura.manual && leitura.gtin) desconhecidos.add(leitura.gtin);
      continue;
    }
    const l = linha(leitura.codigoItem);
    if (leitura.manual) {
      l.pecasManuais += leitura.pecas;
      pecasManuais += leitura.pecas;
    } else {
      l.caixas++;
    }
    l.conferido += leitura.pecas;
  }

  let falta = 0;
  let sobra = 0;
  let itensComFalta = 0;
  let itensComSobra = 0;
  for (const l of linhas.values()) {
    l.diferenca = l.conferido - l.esperado;
    l.caixasEsperadas =
      l.pecasPorCaixa && l.esperado > 0 ? Math.ceil(l.esperado / l.pecasPorCaixa) : null;
    if (l.diferenca < 0) {
      falta -= l.diferenca;
      itensComFalta++;
    } else if (l.diferenca > 0) {
      sobra += l.diferenca;
      itensComSobra++;
    }
  }

  return {
    linhas: [...linhas.values()],
    caixasLidas,
    repetidas,
    pecasManuais,
    gtinsDesconhecidos: [...desconhecidos],
    falta,
    sobra,
    itensComFalta,
    itensComSobra,
    divergente: falta > 0 || sobra > 0 || desconhecidos.size > 0,
  };
}

/** Frase da divergência para o aviso e a linha do tempo (ex.: "Faltam 8 peças em 1 item"). */
export function fraseDivergencia(r: ResumoConferencia): string {
  const partes: string[] = [];
  const itens = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`;
  const pecas = (n: number) => `${n} ${n === 1 ? 'peça' : 'peças'}`;
  if (r.falta > 0) {
    partes.push(
      `${r.falta === 1 ? 'Falta' : 'Faltam'} ${pecas(r.falta)} em ${itens(r.itensComFalta)}`,
    );
  }
  if (r.sobra > 0) {
    partes.push(
      `${r.sobra === 1 ? 'Sobra' : 'Sobram'} ${pecas(r.sobra)} em ${itens(r.itensComSobra)}`,
    );
  }
  const n = r.gtinsDesconhecidos.length;
  if (n > 0) {
    partes.push(
      `${n === 1 ? '1 código ainda não ligado' : `${n} códigos ainda não ligados`} a um item da nota`,
    );
  }
  return partes.length ? partes.join('; ') : 'Tudo confere com as NFDs';
}

// ---------------------------------------------------------------------------------------------
// Corpos das requisições
// ---------------------------------------------------------------------------------------------

export const iniciarConferenciaSchema = z.object({
  transferenciaId: z.number().int().positive(),
});

/** Uma leitura vinda do aparelho (bipada ou quantidade manual de peças fora da caixa). */
export const leituraEnviadaSchema = z
  .object({
    /** Gerado no aparelho: reenviar a mesma leitura não grava de novo. */
    idCliente: z.string().trim().min(8).max(64),
    /** Texto lido (QR ou código de barras); vazio no lançamento manual. */
    codigo: z.string().trim().max(64).default(''),
    lidaEm: z.number().int().positive(),
    manual: z.boolean().default(false),
    /** Manual: o item (código do produto) e as peças. */
    codigoItem: z.string().trim().max(60).nullable().default(null),
    pecas: z
      .number()
      .int()
      .min(1, 'Informe pelo menos 1 peça.')
      .max(100000)
      .nullable()
      .default(null),
    motivo: z.string().trim().max(200).default(''),
  })
  .refine((l) => (l.manual ? Boolean(l.codigoItem && l.pecas) : Boolean(l.codigo)), {
    message: 'Leitura incompleta: informe o código lido ou o item e as peças.',
  });

export type LeituraEnviada = z.input<typeof leituraEnviadaSchema>;

export const leiturasSchema = z.object({
  leituras: z.array(leituraEnviadaSchema).min(1).max(500),
});

export const vincularGtinSchema = z.object({
  gtin: z.string().regex(/^\d{14}$/, 'GTIN inválido.'),
  codigoItem: z.string().trim().min(1, 'Escolha o item da nota.').max(60),
  pecasPorCaixa: z
    .number({ error: 'Informe as peças por caixa.' })
    .int('Use um número inteiro.')
    .min(1, 'Use pelo menos 1 peça por caixa.')
    .max(10000),
});

export type VincularGtin = z.infer<typeof vincularGtinSchema>;

export const concluirConferenciaSchema = z.object({
  observacao: z.string().trim().max(500).default(''),
});
