/**
 * Contraste de cores pela regra da WCAG 2 (requisitos §17, "verificação de legibilidade";
 * design §4.1). Regra pura: as telas mostram o valor e o servidor recusa cor ilegível.
 */

/** Contraste mínimo AA para texto (design §11: "contraste mínimo AA em todos os temas"). */
export const CONTRASTE_MINIMO = 4.5;

/** Cor no formato `#RRGGBB` (o seletor de cor do navegador também usa este formato). */
export const REGEX_COR_HEX = /^#[0-9a-f]{6}$/i;

type Rgb = readonly [number, number, number];

function paraRgb(hex: string): Rgb {
  if (!REGEX_COR_HEX.test(hex)) throw new Error(`Cor inválida: ${hex}`);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
}

function paraHex(rgb: Rgb): string {
  return `#${rgb
    .map((c) =>
      Math.round(Math.min(255, Math.max(0, c)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Luminância relativa (WCAG 2.x), de 0 (preto) a 1 (branco). */
export function luminancia(hex: string): number {
  const [r, g, b] = paraRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste entre duas cores, de 1 a 21 (a ordem não importa). */
export function contraste(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

/**
 * Mistura `cor` com `outra`: `proporcao` é quanto de `outra` entra (0 = só `cor`, 1 = só `outra`).
 * É a mesma conta do `color-mix(in srgb, …)` do CSS.
 */
export function misturar(cor: string, outra: string, proporcao: number): string {
  const a = paraRgb(cor);
  const b = paraRgb(outra);
  return paraHex([0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * proporcao) as unknown as Rgb);
}

/** "8,3:1": uma casa decimal, arredondada para baixo (nunca mostra mais contraste do que há). */
export function formatarContraste(valor: number): string {
  return `${(Math.floor(valor * 10) / 10).toFixed(1).replace('.', ',')}:1`;
}
