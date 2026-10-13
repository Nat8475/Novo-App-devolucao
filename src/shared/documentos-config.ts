import { z } from 'zod';

/**
 * Visual dos documentos impressos (requisitos §12 e §17; rodada 7, "Visual dos documentos"):
 * papel timbrado e texto do comunicado de retorno, e as etiquetas (Zebra ou A4).
 * Vai na configuração `documentos`.
 */

/** Onde fica o papel timbrado no R2 (o caminho é gravado na configuração). */
export const PASTA_TIMBRADO = 'documentos/timbrado/';

/** Imagens aceitas como papel timbrado (A4 retrato). */
export const TIPOS_TIMBRADO: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export const MAXIMO_TIMBRADO_BYTES = 5 * 1024 * 1024;

/** Confere a imagem do timbrado; devolve a mensagem para a tela ou null. */
export function conferirTimbrado(arquivo: { type: string; size: number }): string | null {
  if (!TIPOS_TIMBRADO[arquivo.type]) return 'Envie o papel timbrado em PNG, JPG ou WebP.';
  if (arquivo.size > MAXIMO_TIMBRADO_BYTES) return 'O papel timbrado pode ter até 5 MB.';
  return null;
}

export const FORMATOS_ETIQUETA = ['zebra', 'a4'] as const;

export type FormatoEtiqueta = (typeof FORMATOS_ETIQUETA)[number];

export const ROTULOS_FORMATO_ETIQUETA: Record<FormatoEtiqueta, string> = {
  zebra: 'Impressora térmica Zebra ZT230',
  a4: 'Folha A4',
};

export const RESOLUCOES_ZEBRA = [203, 300] as const;

/** O que pode ir na etiqueta (rodada 7). */
export const CONTEUDOS_ETIQUETA = [
  'logo',
  'nfdGrande',
  'fornecedor',
  'volume',
  'codigoBarras',
  'qr',
  'filialDestino',
] as const;

export type ConteudoEtiqueta = (typeof CONTEUDOS_ETIQUETA)[number];

export const ROTULOS_CONTEUDO_ETIQUETA: Record<ConteudoEtiqueta, string> = {
  logo: 'Logo (só preto)',
  nfdGrande: 'Número da NFD grande',
  fornecedor: 'Fornecedor',
  volume: 'Volume (3/12)',
  codigoBarras: 'Código de barras',
  qr: 'QR da NF',
  filialDestino: 'Filial de destino',
};

const mm = (rotulo: string, min: number, max: number, padrao: number) =>
  z
    .number({ error: `${rotulo}: informe em milímetros.` })
    .int(`${rotulo}: use um número inteiro de milímetros.`)
    .min(min, `${rotulo}: de ${min} a ${max} mm.`)
    .max(max, `${rotulo}: de ${min} a ${max} mm.`)
    .default(padrao);

const texto = (rotulo: string, padrao: string) =>
  z
    .string()
    .trim()
    .min(1, `Preencha ${rotulo}.`)
    .max(1000, `${rotulo}: use no máximo 1000 caracteres.`)
    .default(padrao);

export const documentosConfigSchema = z.object({
  comunicado: z
    .object({
      /** Caminho da imagem no R2; null = sem papel timbrado (folha em branco). */
      timbrado: z
        .string()
        .regex(/^documentos\/timbrado\/[\w-]+\.(png|jpg|webp)$/, 'Papel timbrado inválido.')
        .nullable()
        .default(null),
      margemLateralMm: mm('Margens laterais', 5, 60, 25),
      inicioTextoMm: mm('Início do texto', 10, 150, 50),
      /** Parágrafo antes da linha das NFDs. */
      textoAntes: texto(
        'o texto antes das NFDs',
        'Venho por meio deste comunicado informar o retorno dos produtos abaixo para abatimento de nosso déficit convosco.',
      ),
      /** Parágrafo depois da linha das NFDs. */
      textoDepois: texto(
        'o texto depois das NFDs',
        'Este comunicado tem por objetivo deixar ambas as partes cientes do retorno dos produtos, portanto, baixamos a quantidade acima citada do saldo devedor da TransBen com a vossa.',
      ),
      /** Recado ao motorista, em vermelho no fim. */
      aviso: z
        .string()
        .trim()
        .max(200, 'Recado ao motorista: use no máximo 200 caracteres.')
        .default('Motorista, traga uma via assinada e carimbada, por gentileza.'),
    })
    .prefault({}),
  etiquetas: z
    .object({
      formato: z.enum(FORMATOS_ETIQUETA).default('zebra'),
      larguraMm: mm('Largura da etiqueta', 40, 150, 100),
      alturaMm: mm('Altura da etiqueta', 25, 150, 50),
      dpi: z
        .union([z.literal(203), z.literal(300)], { error: 'Escolha 203 ou 300 dpi.' })
        .default(203),
      margemMm: mm('Margem de segurança', 0, 10, 2),
      conteudo: z
        .object({
          logo: z.boolean().default(true),
          nfdGrande: z.boolean().default(true),
          fornecedor: z.boolean().default(true),
          volume: z.boolean().default(true),
          codigoBarras: z.boolean().default(true),
          qr: z.boolean().default(true),
          filialDestino: z.boolean().default(false),
        })
        .prefault({}),
    })
    .prefault({}),
});

export type DocumentosConfig = z.output<typeof documentosConfigSchema>;
