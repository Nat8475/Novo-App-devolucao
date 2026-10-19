/**
 * Cor de destaque escolhida pelo usuário (requisitos §16.1; rodada 3c, "Preferências"): botão
 * principal, filtro ativo e foco. Paletas prontas ou cor livre, com ajuste automático de contraste.
 * Regra pura: a tela aplica as variáveis devolvidas por `variaveisDestaque()`.
 */

/** Paletas prontas do protótipo. `sistema` = a cor do tema (marinho). */
export const PALETA_DESTAQUE = [
  { nome: 'Marinho (padrão)', cor: 'sistema' },
  { nome: 'Azul', cor: '#2846a8' },
  { nome: 'Verde', cor: '#1c6e37' },
  { nome: 'Vinho', cor: '#7a1f3d' },
  { nome: 'Grafite', cor: '#2e3342' },
] as const;

export const COR_HEX = /^#[0-9a-f]{6}$/i;

/** Contraste mínimo do texto branco sobre a cor (WCAG AA, texto normal). */
const CONTRASTE_TEXTO = 4.5;
/** Contraste mínimo da cor com o fundo dos cartões no tema escuro, para o botão aparecer. */
const CONTRASTE_FUNDO_ESCURO = 2;
const BRANCO = '#ffffff';
const SUPERFICIE_ESCURO = '#121839';

type Rgb = [number, number, number];

function paraRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function paraHex([r, g, b]: Rgb): string {
  return `#${[r, g, b]
    .map((c) =>
      Math.round(Math.min(255, Math.max(0, c)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Luminância relativa (WCAG 2). */
export function luminancia(hex: string): number {
  const [r, g, b] = paraRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste entre duas cores (1 a 21). */
export function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Mistura `hex` com `alvo` na proporção `t` (0 = a própria cor, 1 = o alvo). */
function misturar(hex: string, alvo: string, t: number): string {
  const a = paraRgb(hex);
  const b = paraRgb(alvo);
  return paraHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
}

/** Escurece aos poucos até o texto branco ficar legível. */
function legivelComBranco(hex: string): string {
  let cor = hex;
  for (let i = 0; i < 40 && contraste(cor, BRANCO) < CONTRASTE_TEXTO; i++) {
    cor = misturar(cor, '#000000', 0.05);
  }
  return cor;
}

/**
 * Variáveis do tema para a cor escolhida, já com o contraste ajustado:
 * - texto branco sobre o botão sempre legível (4,5:1), escurecendo a cor se precisar;
 * - no tema escuro, clareia a cor (sem perder a legibilidade do texto) para o botão não sumir no
 *   fundo, e mantém o foco do tema (claro, visível no fundo escuro).
 * Com a cor do sistema ou no alto contraste, `null`: valem as cores do tema.
 */
export function variaveisDestaque(
  cor: string,
  tema: 'claro' | 'escuro' | 'alto-contraste',
): Record<string, string> | null {
  if (!COR_HEX.test(cor) || tema === 'alto-contraste') return null;
  let base = legivelComBranco(cor.toLowerCase());
  if (tema === 'escuro') {
    for (let i = 0; i < 40 && contraste(base, SUPERFICIE_ESCURO) < CONTRASTE_FUNDO_ESCURO; i++) {
      const mais = misturar(base, BRANCO, 0.05);
      if (contraste(mais, BRANCO) < CONTRASTE_TEXTO) break;
      base = mais;
    }
  }
  // Ao passar o mouse, um pouco mais claro (como o par --primary/--primary2 do tema).
  const clara = misturar(base, BRANCO, 0.1);
  const variaveis: Record<string, string> = {
    '--primary': base,
    '--primary2': contraste(clara, BRANCO) >= CONTRASTE_TEXTO ? clara : base,
  };
  if (tema === 'claro') variaveis['--focus'] = base;
  return variaveis;
}
