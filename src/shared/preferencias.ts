import { z } from 'zod';
import { combinacaoValida, IDS_ATALHOS, type IdAtalho } from './atalhos';
import { COR_HEX } from './cor-destaque';
import { COLUNAS_NOTAS, OPCOES_POR_PAGINA } from './lista-notas';
import { preferenciasNotificacoesSchema } from './notificacoes';

/** Telas que podem abrir ao entrar (requisitos §16.1, "Tela inicial"). */
export const TELAS_INICIAIS = {
  notas: { rotulo: 'Notas', caminho: '/notas' },
  lancamento: { rotulo: 'Lançamento', caminho: '/lancamento' },
  transferencias: { rotulo: 'Transferências', caminho: '/transferencias' },
  conferencia: { rotulo: 'Conferência', caminho: '/conferencia' },
  dashboard: { rotulo: 'Dashboard', caminho: '/dashboard' },
} as const;

export type TelaInicial = keyof typeof TELAS_INICIAIS;

/** Onde aparecem os avisos rápidos na tela (requisitos §16.2, "Avisos na tela"). */
export const POSICOES_AVISOS = {
  'baixo-direita': 'Embaixo, à direita',
  'baixo-centro': 'Embaixo, no meio',
  'topo-direita': 'No alto, à direita',
  'topo-centro': 'No alto, no meio',
} as const;

/** Formato padrão ao exportar (requisitos §16.2, "Exportação padrão"). */
export const FORMATOS_EXPORTACAO = {
  csv: 'Planilha (CSV para o Excel)',
  pdf: 'PDF',
} as const;

const atalhosSchema = z
  .partialRecord(
    z.enum(IDS_ATALHOS),
    z.string().max(30).refine(combinacaoValida, 'Combinação de teclas inválida.'),
  )
  .transform((v) => v as Partial<Record<IdAtalho, string>>);

/**
 * Campos das preferências de cada usuário (requisitos §16), guardadas na conta. Sem padrão aqui:
 * o padrão do sistema fica em `PREFERENCIAS_PADRAO` e o do Admin em `padroesUsuarios`.
 */
const campos = {
  /** Menu lateral ou no topo (§16.1). */
  posicaoMenu: z.enum(['lateral', 'topo']),
  /** Expandido (ícone e nome), recolhido (só ícones) ou oculto (abre ao encostar na borda). */
  modoMenu: z.enum(['expandido', 'recolhido', 'oculto']),
  /** Claro, escuro ou automático (segue o computador). */
  tema: z.enum(['claro', 'escuro', 'automatico']),
  /** Alto contraste: bordas e textos mais fortes (vale sobre o tema). */
  altoContraste: z.boolean(),
  /** Cor de destaque (`#rrggbb`) ou `sistema` (a do tema). O contraste é ajustado na tela. */
  corDestaque: z.union([z.literal('sistema'), z.string().regex(COR_HEX)]),
  densidade: z.enum(['confortavel', 'compacta']),
  fonte: z.enum(['pequena', 'normal', 'grande']),
  animacoes: z.enum(['ligadas', 'reduzidas']),
  /** Tela que abre ao entrar (sem permissão para ela, abre as Notas). */
  telaInicial: z.enum(Object.keys(TELAS_INICIAIS) as [TelaInicial, ...TelaInicial[]]),
  /** Onde o detalhe da nota abre ao clicar numa nota da lista (§16.2). */
  detalheNota: z.enum(['painel', 'janela', 'pagina']),
  /** Resumo da NFD ao passar o mouse no número (§16.2). */
  previaNota: z.boolean(),
  /** Lista de notas em tabela ou em quadro por status (rodada 3a). */
  visaoNotas: z.enum(['tabela', 'quadro']),
  /** Bipe na leitura de código: um para leitura certa, outro para errada (§16.2). */
  leituraSom: z.boolean(),
  /** Vibração na leitura de código (celular e coletor). */
  leituraVibracao: z.boolean(),
  /** Depois de ler um código, já fica pronto para o próximo (a câmera continua aberta). */
  leituraContinua: z.boolean(),
  /** Avisos na tela: posição e quantos segundos ficam à mostra (§16.2). */
  avisosPosicao: z.enum(
    Object.keys(POSICOES_AVISOS) as [
      keyof typeof POSICOES_AVISOS,
      ...(keyof typeof POSICOES_AVISOS)[],
    ],
  ),
  avisosSegundos: z.number().int().min(2).max(30),
  /** Formato padrão da exportação (as colunas entram com os relatórios, §12). */
  exportacaoFormato: z.enum(
    Object.keys(FORMATOS_EXPORTACAO) as [
      keyof typeof FORMATOS_EXPORTACAO,
      ...(keyof typeof FORMATOS_EXPORTACAO)[],
    ],
  ),
  /**
   * Tabelas (§16.2): colunas da lista de notas na ordem escolhida (a NFD fica sempre na frente);
   * na URL ou numa visão salva, valem as de lá.
   */
  tabelaColunasNotas: z
    .array(z.enum(COLUNAS_NOTAS))
    .min(1)
    .max(COLUNAS_NOTAS.length)
    .refine((lista) => new Set(lista).size === lista.length, 'Coluna repetida.'),
  /** Itens por página nas listas com páginas (a de notas). */
  tabelaPorPagina: z.literal(OPCOES_POR_PAGINA),
  /** Cabeçalho da tabela fica à mostra ao rolar a lista. */
  tabelaCabecalhoFixo: z.boolean(),
  /** Linhas alternando o fundo. */
  tabelaZebrada: z.boolean(),
  /** Texto longo quebra em várias linhas em vez de cortar com "…". */
  tabelaQuebraTexto: z.boolean(),
  /** Primeira coluna (a NFD na lista de notas) fica à mostra ao rolar para o lado. */
  tabelaPrimeiraColunaFixa: z.boolean(),
  /** Atalhos trocados pela pessoa (só os diferentes do padrão; §16.3). */
  atalhos: atalhosSchema,
  /** Avisos de cada tipo no sininho e/ou por e-mail (§11.3; tipos em `notificacoes.ts`). */
  notificacoes: preferenciasNotificacoesSchema,
  /** Horário do resumo diário das notificações por e-mail (HH:MM, hora de Brasília). */
  resumoHorario: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  /**
   * Dashboard personalizável (§16.2): blocos na ordem escolhida e período padrão. `null` = o
   * padrão do dashboard. Os ids e os períodos válidos ficam com o dashboard.
   */
  dashboard: z.object({
    blocos: z.array(z.string().max(40)).max(30).nullable(),
    periodo: z.string().max(20).nullable(),
  }),
  /**
   * Tour e dicas (§19.7): quando a pessoa concluiu ou pulou o tour (`null` = mostra no próximo
   * acesso; o Admin reapresenta voltando a `null`) e as dicas que ela já fechou.
   */
  tour: z.object({
    concluidoEm: z.number().int().nullable(),
    dicasFechadas: z.array(z.string().max(60)).max(200),
  }),
  // ── Novidades da ajuda (§19.7) ──
  /** Quantas novidades da ajuda a pessoa já viu (a lista cresce no topo); `null` = nunca abriu. */
  novidadesVistas: z.number().int().min(0).max(100_000).nullable(),
  /** Antiga (antes da contagem): data (AAAA-MM-DD) da última novidade vista. Só é lida. */
  novidadesVistasEm: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
};

export const preferenciasSchema = z.object(campos);

export type Preferencias = z.infer<typeof preferenciasSchema>;
export type ChavePreferencia = keyof Preferencias;

export const CHAVES_PREFERENCIAS = Object.keys(campos) as ChavePreferencia[];

/** Padrão do sistema (vale quando nem a pessoa nem o Admin escolheram). */
export const PREFERENCIAS_PADRAO: Preferencias = {
  posicaoMenu: 'lateral',
  modoMenu: 'expandido',
  tema: 'claro',
  altoContraste: false,
  corDestaque: 'sistema',
  densidade: 'confortavel',
  fonte: 'normal',
  animacoes: 'ligadas',
  telaInicial: 'notas',
  detalheNota: 'painel',
  previaNota: true,
  visaoNotas: 'tabela',
  leituraSom: true,
  leituraVibracao: true,
  leituraContinua: true,
  avisosPosicao: 'baixo-direita',
  avisosSegundos: 5,
  exportacaoFormato: 'csv',
  tabelaColunasNotas: [...COLUNAS_NOTAS],
  tabelaPorPagina: 50,
  tabelaCabecalhoFixo: false,
  tabelaZebrada: false,
  tabelaQuebraTexto: false,
  tabelaPrimeiraColunaFixa: false,
  atalhos: {},
  notificacoes: {},
  resumoHorario: '07:00',
  dashboard: { blocos: null, periodo: null },
  tour: { concluidoEm: null, dicasFechadas: [] },
  novidadesVistas: null,
  novidadesVistasEm: null,
};

/**
 * Alteração enviada pela tela: só as opções que mudaram. `null` volta a opção ao padrão
 * (do Admin ou do sistema).
 */
export const alteracaoPreferenciasSchema = z.object(
  Object.fromEntries(
    Object.entries(campos).map(([chave, schema]) => [chave, schema.nullable().optional()]),
  ) as { [K in ChavePreferencia]: z.ZodOptional<z.ZodNullable<(typeof campos)[K]>> },
);

export type AlteracaoPreferencias = z.infer<typeof alteracaoPreferenciasSchema>;

/** Padrões do Admin e travas (ver `padroes-usuarios.ts`), no formato que o resolvedor usa. */
export type PadroesPreferencias = {
  valores: Partial<Record<ChavePreferencia, unknown>>;
  travadas: readonly ChavePreferencia[];
};

/** Lê um valor gravado: válido, o próprio; senão, `undefined`. */
function valorValido<K extends ChavePreferencia>(chave: K, valor: unknown) {
  if (valor === undefined) return undefined;
  const lido = campos[chave].safeParse(valor);
  return lido.success ? (lido.data as Preferencias[K]) : undefined;
}

/**
 * Preferências que valem para a pessoa:
 * - opção travada pelo Admin: o valor do Admin (ou o do sistema, se o Admin não escolheu);
 * - senão, o que a pessoa escolheu; depois, o padrão do Admin; por fim, o do sistema.
 * Valor gravado inválido (ex.: de uma versão antiga) é ignorado sem perder os outros.
 */
export function resolverPreferencias(
  gravado: unknown,
  padroes?: PadroesPreferencias,
): Preferencias {
  const base = (typeof gravado === 'object' && gravado !== null ? gravado : {}) as Record<
    string,
    unknown
  >;
  const resultado: Record<string, unknown> = {};
  for (const chave of CHAVES_PREFERENCIAS) {
    const doAdmin = valorValido(chave, padroes?.valores[chave]);
    const daPessoa = valorValido(chave, base[chave]);
    const travada = padroes?.travadas.includes(chave);
    resultado[chave] = travada
      ? (doAdmin ?? PREFERENCIAS_PADRAO[chave])
      : (daPessoa ?? doAdmin ?? PREFERENCIAS_PADRAO[chave]);
  }
  return resultado as Preferencias;
}

/**
 * Junta a alteração ao que estava gravado: guarda só o que a pessoa escolheu (o resto continua
 * seguindo o padrão do Admin) e tira as opções que voltaram ao padrão (`null`).
 */
export function juntarPreferencias(
  gravado: unknown,
  alteracao: AlteracaoPreferencias,
): Partial<Preferencias> {
  const base = (typeof gravado === 'object' && gravado !== null ? gravado : {}) as Record<
    string,
    unknown
  >;
  const resultado: Record<string, unknown> = {};
  for (const chave of CHAVES_PREFERENCIAS) {
    const valor = chave in alteracao ? alteracao[chave] : valorValido(chave, base[chave]);
    if (valor !== undefined && valor !== null) resultado[chave] = valor;
  }
  return resultado as Partial<Preferencias>;
}
