/**
 * Código de barras Code 128 (requisitos §12): Ficha 002, documento de carga e etiquetas.
 * Regra pura: devolve os módulos (1 = barra, 0 = espaço); a tela desenha no tamanho certo.
 *
 * Números com quantidade par de dígitos usam o conjunto C (dois dígitos por símbolo, código
 * mais curto); o resto usa o conjunto B (ASCII 32 a 126).
 */

/** Larguras (barra, espaço, barra…) de cada símbolo, do valor 0 ao 106 (parada). */
const PADROES = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212',
  '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221',
  '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221',
  '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321',
  '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131',
  '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131',
  '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111',
  '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114',
  '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242',
  '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311',
  '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
] as const; // prettier-ignore

const INICIO_B = 104;
const INICIO_C = 105;
const PARADA = 106;

/** Quantos módulos de espaço em branco ficam de cada lado (zona de silêncio). */
export const ZONA_SILENCIO = 10;

/** Texto aceito pelo Code 128 B (ASCII imprimível). */
export function textoValidoCode128(texto: string): boolean {
  return texto.length > 0 && /^[\x20-\x7e]+$/.test(texto);
}

/**
 * Valores dos símbolos (início, dados, verificador e parada). Erro se o texto tiver caractere
 * fora do ASCII imprimível.
 */
export function simbolosCode128(texto: string): number[] {
  if (!textoValidoCode128(texto)) {
    throw new Error('O código de barras aceita só letras, números e símbolos sem acento.');
  }
  const dados =
    /^\d+$/.test(texto) && texto.length % 2 === 0
      ? [INICIO_C, ...(texto.match(/\d\d/g) ?? []).map(Number)]
      : [INICIO_B, ...[...texto].map((c) => c.charCodeAt(0) - 32)];
  const verificador = dados.reduce((soma, valor, i) => soma + valor * Math.max(i, 1), 0) % 103;
  return [...dados, verificador, PARADA];
}

/** Módulos do código, sem a zona de silêncio: "11010010000…" (1 = barra). */
export function modulosCode128(texto: string): string {
  return simbolosCode128(texto)
    .map((valor) =>
      [...PADROES[valor]]
        .map((largura, i) => (i % 2 === 0 ? '1' : '0').repeat(Number(largura)))
        .join(''),
    )
    .join('');
}

/** Barras do código para desenhar: posição e largura, em módulos (sem a zona de silêncio). */
export function barrasCode128(texto: string): { x: number; largura: number }[] {
  const modulos = modulosCode128(texto);
  const barras: { x: number; largura: number }[] = [];
  for (const parte of modulos.matchAll(/1+/g)) {
    barras.push({ x: parte.index, largura: parte[0].length });
  }
  return barras;
}

/** Largura padrão de cada símbolo (11 módulos; a parada tem 13). */
export const LARGURA_SIMBOLO = 11;

/** Padrões, expostos só para os testes conferirem a tabela. */
export const PADROES_CODE128: readonly string[] = PADROES;
