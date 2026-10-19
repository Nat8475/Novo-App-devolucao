import { z } from 'zod';

/**
 * Aviso geral e manutenção programada (requisitos §17; rodada 7, "Aviso geral e manutenção" e
 * "Sistema em manutenção"). Vai na configuração `avisoGeral`.
 */

export const TIPOS_AVISO = ['info', 'atencao', 'urgente'] as const;

export type TipoAviso = (typeof TIPOS_AVISO)[number];

export const ROTULOS_TIPO_AVISO: Record<TipoAviso, string> = {
  info: 'Informação',
  atencao: 'Atenção',
  urgente: 'Urgente',
};

/** Onde o aviso pode aparecer (rodada 7). */
export const LOCAIS_AVISO = ['topo', 'modoTv', 'login'] as const;

export type LocalAviso = (typeof LOCAIS_AVISO)[number];

export const ROTULOS_LOCAL_AVISO: Record<LocalAviso, string> = {
  topo: 'Topo do sistema',
  modoTv: 'Modo TV',
  login: 'Tela de login',
};

export const MAXIMO_TEXTO_AVISO = 140;

/** A manutenção é anunciada a todos este tempo antes de começar (rodada 7: "1 hora antes"). */
export const ANTECEDENCIA_MANUTENCAO_MS = 60 * 60_000;

/** Momento em milissegundos; null = sem data. */
const momento = z.number().int().nonnegative().nullable().default(null);

const avisoSchema = z
  .object({
    publicado: z.boolean().default(false),
    texto: z
      .string()
      .trim()
      .max(MAXIMO_TEXTO_AVISO, `O aviso pode ter até ${MAXIMO_TEXTO_AVISO} caracteres.`)
      .default(''),
    tipo: z.enum(TIPOS_AVISO).default('info'),
    /** A partir de quando aparece; null = desde já. */
    inicio: momento,
    /** Até quando aparece; null = até o Admin tirar. */
    fim: momento,
    topo: z.boolean().default(true),
    modoTv: z.boolean().default(true),
    login: z.boolean().default(false),
    /** Cada um pode fechar a faixa (volta se o texto mudar). */
    podeFechar: z.boolean().default(false),
  })
  .superRefine((a, ctx) => {
    if (a.publicado && !a.texto) {
      ctx.addIssue({ code: 'custom', message: 'Escreva o texto do aviso para publicar.' });
    }
    if (a.publicado && !a.topo && !a.modoTv && !a.login) {
      ctx.addIssue({ code: 'custom', message: 'Escolha pelo menos um lugar para o aviso.' });
    }
    if (a.inicio != null && a.fim != null && a.fim <= a.inicio) {
      ctx.addIssue({
        code: 'custom',
        message: 'O fim do aviso tem de ser depois do início.',
      });
    }
  });

const manutencaoSchema = z
  .object({
    agendada: z.boolean().default(false),
    inicio: momento,
    /** Volta prevista: depois dela o sistema volta sozinho. */
    fim: momento,
  })
  .superRefine((m, ctx) => {
    if (!m.agendada) return;
    if (m.inicio == null || m.fim == null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Informe o início e a volta prevista da manutenção.',
      });
    } else if (m.fim <= m.inicio) {
      ctx.addIssue({
        code: 'custom',
        message: 'A volta prevista tem de ser depois do início da manutenção.',
      });
    }
  });

export const avisoGeralSchema = z.object({
  aviso: avisoSchema.prefault({}),
  manutencao: manutencaoSchema.prefault({}),
});

export type AvisoGeral = z.infer<typeof avisoGeralSchema>;

export type Aviso = AvisoGeral['aviso'];

export type Manutencao = AvisoGeral['manutencao'];

/** O aviso aparece agora neste lugar? */
export function avisoVisivel(aviso: Aviso, local: LocalAviso, agora = Date.now()): boolean {
  if (!aviso.publicado || !aviso.texto || !aviso[local]) return false;
  if (aviso.inicio != null && agora < aviso.inicio) return false;
  if (aviso.fim != null && agora >= aviso.fim) return false;
  return true;
}

/**
 * Situação da manutenção agora: `proxima` na hora antes do início (todos são avisados),
 * `em-andamento` do início até a volta prevista; depois dela o sistema volta sozinho.
 */
export type SituacaoManutencao = 'nenhuma' | 'proxima' | 'em-andamento';

export function situacaoManutencao(m: Manutencao, agora = Date.now()): SituacaoManutencao {
  if (!m.agendada || m.inicio == null || m.fim == null || agora >= m.fim) return 'nenhuma';
  if (agora >= m.inicio) return 'em-andamento';
  if (agora >= m.inicio - ANTECEDENCIA_MANUTENCAO_MS) return 'proxima';
  return 'nenhuma';
}

/**
 * Durante a manutenção, a API só atende quem tem o Painel Admin (para conferir e encerrar) e os
 * endereços do login e do próprio aviso. O resto recebe 503 e as telas mostram "Sistema em
 * manutenção"; o coletor guarda as leituras e envia quando o sistema voltar.
 */
export const LIVRES_NA_MANUTENCAO = ['/api/saude', '/api/auth/', '/api/sistema'];

export function liberadoNaManutencao(caminho: string, permissoes: readonly string[]): boolean {
  if (permissoes.includes('painelAdmin')) return true;
  return LIVRES_NA_MANUTENCAO.some((p) => caminho === p || caminho.startsWith(p));
}

/**
 * Identifica o texto do aviso para "fechar": quem fechou volta a ver se o Admin trocar o texto,
 * o tipo ou o período.
 */
export function idAviso(aviso: Aviso): string {
  const base = `${aviso.tipo}|${aviso.inicio ?? ''}|${aviso.fim ?? ''}|${aviso.texto}`;
  let h = 0;
  for (let i = 0; i < base.length; i++) h = (Math.imul(31, h) + base.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
