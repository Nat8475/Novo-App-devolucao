import { z } from 'zod';
import {
  CONTRASTE_MINIMO,
  REGEX_COR_HEX,
  contraste,
  formatarContraste,
  misturar,
} from './contraste';
import { ROTULOS_STATUS_NOTA, STATUS_NOTA, type StatusNota } from './notas';

/**
 * Nomes exibidos e cores dos status da nota (requisitos §8 e §17, "Listas editáveis" e "Cores de
 * status e de tipo"; rodada 3c, "Status (nome e cor)"). O significado do status não muda: só o
 * nome que aparece e a cor. Iguais para todos os usuários.
 *
 * Cor `null` = a cor padrão do design system (tokens da rodada 2, ajustados à mão em cada tema).
 * Cor escolhida = uma cor base; o fundo e as variações do tema escuro e do alto contraste saem
 * dela pela regra de `coresDoStatus` (design §4.1: "regra de geração de fundo/borda a partir de
 * uma cor base"), sempre com contraste conferido.
 */

export const TEMAS = ['claro', 'escuro', 'alto-contraste'] as const;
export type Tema = (typeof TEMAS)[number];

export const ROTULOS_TEMA: Record<Tema, string> = {
  claro: 'Claro',
  escuro: 'Escuro',
  'alto-contraste': 'Alto contraste',
};

/** Nome da variável CSS de cada status (os mesmos tokens de `styles/tokens.css`). */
export const TOKEN_STATUS: Record<StatusNota, string> = {
  pendente: 'pend',
  'em-transferencia': 'transf',
  devolvido: 'dev',
  venda: 'venda',
  arquivada: 'arq',
};

/** Superfície de cada tema (a pílula de status fica sobre ela): `--surface` de `tokens.css`. */
const SUPERFICIE: Record<Tema, string> = {
  claro: '#ffffff',
  escuro: '#121839',
  'alto-contraste': '#ffffff',
};

export type CoresTema = { texto: string; fundo: string };
export type CoresStatus = Record<Tema, CoresTema>;

/** Cores padrão (cópia de `styles/tokens.css`), para mostrar o contraste da cor padrão. */
export const CORES_PADRAO_STATUS: Record<StatusNota, CoresStatus> = {
  pendente: {
    claro: { texto: '#2846a8', fundo: '#eaf0ff' },
    escuro: { texto: '#afc2ff', fundo: '#1b2a66' },
    'alto-contraste': { texto: '#0b2a8f', fundo: '#ffffff' },
  },
  'em-transferencia': {
    claro: { texto: '#0f6b64', fundo: '#e3f4f2' },
    escuro: { texto: '#7fdcd0', fundo: '#0e3b3a' },
    'alto-contraste': { texto: '#00504a', fundo: '#ffffff' },
  },
  devolvido: {
    claro: { texto: '#1c6e37', fundo: '#e6f4ea' },
    escuro: { texto: '#8fe0a8', fundo: '#123a23' },
    'alto-contraste': { texto: '#0b4f22', fundo: '#ffffff' },
  },
  venda: {
    claro: { texto: '#6a3a9e', fundo: '#f2ecfa' },
    escuro: { texto: '#d2b6f7', fundo: '#33224f' },
    'alto-contraste': { texto: '#4a1f7a', fundo: '#ffffff' },
  },
  arquivada: {
    claro: { texto: '#4f5670', fundo: '#eceef3' },
    escuro: { texto: '#c2c7dd', fundo: '#262c4a' },
    'alto-contraste': { texto: '#000000', fundo: '#ffffff' },
  },
};

/**
 * Opções seguras (rodada 2, cores do design system): todas passam no contraste nos três temas.
 * O admin também pode digitar outra cor, que passa pela mesma conferência.
 */
export const OPCOES_COR_STATUS: readonly { nome: string; cor: string }[] = [
  { nome: 'Azul', cor: '#2846a8' },
  { nome: 'Verde-azulado', cor: '#0f6b64' },
  { nome: 'Verde', cor: '#1c6e37' },
  { nome: 'Roxo', cor: '#6a3a9e' },
  { nome: 'Cinza', cor: '#4f5670' },
  { nome: 'Marinho', cor: '#17215a' },
  { nome: 'Vinho', cor: '#7a1f3d' },
  { nome: 'Grafite', cor: '#2e3342' },
  { nome: 'Âmbar', cor: '#8f4e05' },
];

/** No alto contraste o texto precisa de mais contraste que o mínimo AA (os tokens têm 7:1 ou mais). */
const CONTRASTE_ALTO = 7;

/** Clareia (escuro) ou escurece (alto contraste) aos poucos até passar no contraste pedido. */
function ajustarAte(base: string, rumo: string, inicio: number, fundo: string, minimo: number) {
  for (let p = inicio; p < 1; p += 0.05) {
    const cor = misturar(base, rumo, p);
    if (contraste(cor, fundo) >= minimo) return cor;
  }
  return rumo;
}

/**
 * Regra de geração das cores de um status a partir da cor base (design §4.1):
 * - claro: o texto é a própria cor; o fundo, a cor com 90% de branco;
 * - escuro: o fundo é a cor com 65% da superfície escura; o texto, a cor clareada (65% de
 *   branco, ou mais até passar no contraste);
 * - alto contraste: fundo branco; o texto, a cor escurecida (40% de preto, ou mais até 7:1).
 * Só o tema claro pode ficar ilegível (o texto é exatamente a cor escolhida): é ele que recusa.
 */
export function coresDoStatus(cor: string): CoresStatus {
  const base = cor.toLowerCase();
  const fundoEscuro = misturar(base, SUPERFICIE.escuro, 0.65);
  return {
    claro: { texto: base, fundo: misturar(base, '#ffffff', 0.9) },
    escuro: {
      texto: ajustarAte(base, '#ffffff', 0.65, fundoEscuro, CONTRASTE_MINIMO),
      fundo: fundoEscuro,
    },
    'alto-contraste': {
      texto: ajustarAte(base, '#000000', 0.4, '#ffffff', CONTRASTE_ALTO),
      fundo: '#ffffff',
    },
  };
}

/** Contraste do texto da pílula no tema: o pior entre o fundo da pílula e a superfície. */
export function contrasteNoTema(cores: CoresTema, tema: Tema): number {
  return Math.min(contraste(cores.texto, cores.fundo), contraste(cores.texto, SUPERFICIE[tema]));
}

export type VerificacaoCor = {
  cores: CoresStatus;
  contrastes: Record<Tema, number>;
  /** O pior dos três temas. */
  minimo: number;
  aprovada: boolean;
};

/** Cores e contraste de um status nos três temas (cor `null` = cor padrão do design system). */
export function verificarCorStatus(status: StatusNota, cor: string | null): VerificacaoCor {
  const cores = cor ? coresDoStatus(cor) : CORES_PADRAO_STATUS[status];
  const contrastes = Object.fromEntries(
    TEMAS.map((t) => [t, contrasteNoTema(cores[t], t)]),
  ) as Record<Tema, number>;
  const minimo = Math.min(...TEMAS.map((t) => contrastes[t]));
  return { cores, contrastes, minimo, aprovada: minimo >= CONTRASTE_MINIMO };
}

/** "Pouco contraste no tema Claro (3,1:1; o mínimo é 4,5:1). Escolha uma cor mais escura." */
export function problemaDaCor(verificacao: VerificacaoCor): string | null {
  if (verificacao.aprovada) return null;
  const pior = TEMAS.find((t) => verificacao.contrastes[t] < CONTRASTE_MINIMO)!;
  return `Pouco contraste no tema ${ROTULOS_TEMA[pior]} (${formatarContraste(verificacao.contrastes[pior])}; o mínimo é ${formatarContraste(CONTRASTE_MINIMO)}). Escolha uma cor mais escura.`;
}

const itemStatusSchema = (status: StatusNota) =>
  z
    .object({
      nome: z
        .string()
        .trim()
        .min(1, `Dê um nome ao status "${ROTULOS_STATUS_NOTA[status]}".`)
        .max(30, 'O nome do status tem até 30 letras.')
        .default(ROTULOS_STATUS_NOTA[status]),
      cor: z
        .string()
        .regex(REGEX_COR_HEX, 'Cor inválida. Use o formato #RRGGBB.')
        .transform((c) => c.toLowerCase())
        .nullable()
        .default(null),
    })
    .prefault({});

export const statusConfigSchema = z
  .object({
    notas: z
      .object({
        pendente: itemStatusSchema('pendente'),
        'em-transferencia': itemStatusSchema('em-transferencia'),
        devolvido: itemStatusSchema('devolvido'),
        venda: itemStatusSchema('venda'),
        arquivada: itemStatusSchema('arquivada'),
      })
      .prefault({}),
  })
  .superRefine((valor, ctx) => {
    const vistos = new Map<string, StatusNota>();
    for (const status of STATUS_NOTA) {
      const { nome, cor } = valor.notas[status];
      const chave = nome.toLocaleLowerCase('pt-BR');
      if (vistos.has(chave)) {
        ctx.addIssue({
          code: 'custom',
          path: ['notas', status, 'nome'],
          message: `Dois status com o nome "${nome}". Use nomes diferentes.`,
        });
      }
      vistos.set(chave, status);
      // Cor fora do formato já tem o seu erro (o zod segue para cá mesmo assim).
      if (cor !== null && !REGEX_COR_HEX.test(cor)) continue;
      const problema = problemaDaCor(verificarCorStatus(status, cor));
      if (problema) {
        ctx.addIssue({
          code: 'custom',
          path: ['notas', status, 'cor'],
          message: `${nome}: ${problema}`,
        });
      }
    }
  });

export type StatusConfig = z.infer<typeof statusConfigSchema>;

/** Nome exibido de cada status (o padrão quando não há configuração). */
export function nomesDosStatus(config?: StatusConfig | null): Record<StatusNota, string> {
  if (!config) return ROTULOS_STATUS_NOTA;
  return Object.fromEntries(STATUS_NOTA.map((s) => [s, config.notas[s].nome])) as Record<
    StatusNota,
    string
  >;
}

/** Variáveis CSS de um status num tema (`--pend` e `--pend-bg`, por exemplo). */
export function variaveisDoStatus(status: StatusNota, cores: CoresTema): Record<string, string> {
  const token = TOKEN_STATUS[status];
  return { [`--${token}`]: cores.texto, [`--${token}-bg`]: cores.fundo };
}

/** Seletores de cada tema. O atributo repetido vence os tokens de `tokens.css` sem `!important`. */
const SELETOR_TEMA: Record<Tema, string> = {
  claro: ":root[data-tema], [data-tema='claro'][data-tema]",
  escuro: "[data-tema='escuro'][data-tema]",
  'alto-contraste': "[data-tema='alto-contraste'][data-tema]",
};

/**
 * CSS com as cores escolhidas no Admin, por tema, trocando os tokens dos status. Vazio quando
 * todos usam a cor padrão. As cores já passaram pelo schema (só `#rrggbb`).
 */
export function cssDosStatus(config: StatusConfig): string {
  const escolhidos = STATUS_NOTA.filter((s) => config.notas[s].cor);
  if (!escolhidos.length) return '';
  return TEMAS.map((tema) => {
    const linhas = escolhidos.flatMap((s) =>
      Object.entries(variaveisDoStatus(s, coresDoStatus(config.notas[s].cor!)[tema])).map(
        ([nome, valor]) => `  ${nome}: ${valor};`,
      ),
    );
    return `${SELETOR_TEMA[tema]} {\n${linhas.join('\n')}\n}`;
  }).join('\n');
}
