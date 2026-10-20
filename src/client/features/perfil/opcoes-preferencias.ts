import { PALETA_DESTAQUE } from '@/shared/cor-destaque';
import type { ChaveTravavel } from '@/shared/padroes-usuarios';
import { OPCOES_POR_PAGINA } from '@/shared/lista-notas';
import { TELAS_INICIAIS, type ChavePreferencia, type Preferencias } from '@/shared/preferencias';

/** Escolhas de cada preferência e como aparecem (Meu perfil e Painel Admin). */
/** Segundos que os avisos ficam na tela (o valor salvo entra na lista se for outro). */
export const SEGUNDOS_AVISOS = [3, 5, 8, 10, 15];

export type Opcoes<T extends string> = readonly { valor: T; rotulo: string }[];

export const opcoesDe = <T extends string>(mapa: Record<T, string>): Opcoes<T> =>
  (Object.entries(mapa) as [T, string][]).map(([valor, rotulo]) => ({ valor, rotulo }));

export const POSICAO_MENU: Opcoes<Preferencias['posicaoMenu']> = [
  { valor: 'lateral', rotulo: 'Lateral' },
  { valor: 'topo', rotulo: 'Topo' },
];
export const MODO_MENU: Opcoes<Preferencias['modoMenu']> = [
  { valor: 'expandido', rotulo: 'Expandido' },
  { valor: 'recolhido', rotulo: 'Recolhido' },
  { valor: 'oculto', rotulo: 'Oculto' },
];
export const DICA_MODO: Record<Preferencias['modoMenu'], string> = {
  expandido: 'ícones e nomes',
  recolhido: 'só os ícones',
  oculto: 'abre ao encostar o mouse na borda',
};
export const TEMA: Opcoes<Preferencias['tema']> = [
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
  { valor: 'automatico', rotulo: 'Automático' },
];
export const DENSIDADE: Opcoes<Preferencias['densidade']> = [
  { valor: 'confortavel', rotulo: 'Confortável' },
  { valor: 'compacta', rotulo: 'Compacta' },
];
export const FONTE: Opcoes<Preferencias['fonte']> = [
  { valor: 'pequena', rotulo: 'Pequena' },
  { valor: 'normal', rotulo: 'Normal' },
  { valor: 'grande', rotulo: 'Grande' },
];
export const ANIMACOES: Opcoes<Preferencias['animacoes']> = [
  { valor: 'ligadas', rotulo: 'Ligadas' },
  { valor: 'reduzidas', rotulo: 'Reduzidas' },
];
export const DETALHE: Opcoes<Preferencias['detalheNota']> = [
  { valor: 'painel', rotulo: 'Painel lateral' },
  { valor: 'janela', rotulo: 'Janela' },
  { valor: 'pagina', rotulo: 'Página inteira' },
];
export const VISAO: Opcoes<Preferencias['visaoNotas']> = [
  { valor: 'tabela', rotulo: 'Tabela' },
  { valor: 'quadro', rotulo: 'Quadro por status' },
];
export const LEITURA = [
  { chave: 'leituraSom', rotulo: 'Som' },
  { chave: 'leituraVibracao', rotulo: 'Vibração' },
  { chave: 'leituraContinua', rotulo: 'Leitura contínua' },
] as const;

/** Opções que "Voltar ao padrão" devolve ao padrão (as desta aba). */
export const CHAVES_ABA_PREFERENCIAS: ChavePreferencia[] = [
  'posicaoMenu',
  'modoMenu',
  'tema',
  'corDestaque',
  'densidade',
  'fonte',
  'altoContraste',
  'animacoes',
  'telaInicial',
  'detalheNota',
  'visaoNotas',
  'leituraSom',
  'leituraVibracao',
  'leituraContinua',
  'previaNota',
  'avisosPosicao',
  'avisosSegundos',
  'exportacaoFormato',
  'tabelaColunasNotas',
  'tabelaPorPagina',
  'tabelaCabecalhoFixo',
  'tabelaZebrada',
  'tabelaQuebraTexto',
  'tabelaPrimeiraColunaFixa',
];

/** Opções liga/desliga da seção Tabelas (Meu perfil). */
export const TABELAS = [
  {
    chave: 'tabelaCabecalhoFixo',
    rotulo: 'Cabeçalho fixo',
    dica: 'Os títulos das colunas ficam à mostra ao rolar a tabela',
  },
  { chave: 'tabelaZebrada', rotulo: 'Linhas zebradas', dica: 'Fundo alternado nas linhas' },
  { chave: 'tabelaQuebraTexto', rotulo: 'Quebra de texto', dica: 'Texto longo em várias linhas' },
  {
    chave: 'tabelaPrimeiraColunaFixa',
    rotulo: 'Primeira coluna fixa',
    dica: 'Fica à mostra ao rolar a tabela para o lado',
  },
] as const;

export const POR_PAGINA = OPCOES_POR_PAGINA.map((n) => ({ valor: String(n), rotulo: String(n) }));

const LIGADO = [
  { valor: 'true', rotulo: 'Ligado' },
  { valor: 'false', rotulo: 'Desligado' },
] as const;

/**
 * Escolhas de cada opção que o Admin define para os usuários (Painel Admin › Identidade e
 * padrões). Os valores ficam em texto no `<select>`; `true`/`false` viram booleano ao salvar.
 */
export const OPCOES_ADMIN: Record<ChaveTravavel, Opcoes<string>> = {
  posicaoMenu: POSICAO_MENU,
  modoMenu: MODO_MENU,
  tema: TEMA,
  altoContraste: LIGADO,
  corDestaque: PALETA_DESTAQUE.map((c) => ({ valor: c.cor, rotulo: c.nome })),
  densidade: DENSIDADE,
  fonte: FONTE,
  animacoes: ANIMACOES,
  telaInicial: (Object.keys(TELAS_INICIAIS) as (keyof typeof TELAS_INICIAIS)[]).map((t) => ({
    valor: t,
    rotulo: TELAS_INICIAIS[t].rotulo,
  })),
  detalheNota: DETALHE,
  previaNota: [
    { valor: 'true', rotulo: 'Ligada' },
    { valor: 'false', rotulo: 'Desligada' },
  ],
  tabelaPorPagina: POR_PAGINA,
  tabelaCabecalhoFixo: LIGADO,
  tabelaZebrada: LIGADO,
  tabelaQuebraTexto: LIGADO,
  tabelaPrimeiraColunaFixa: LIGADO,
};
