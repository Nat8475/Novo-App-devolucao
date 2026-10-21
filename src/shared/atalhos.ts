/**
 * Atalhos de teclado (requisitos §16.3; rodada 7, "Lista de atalhos" e "Meu perfil · atalhos").
 * Combinação em texto: modificadores na ordem Ctrl, Alt, Shift e a tecla (`Ctrl+K`, `Alt+L`, `?`,
 * `J`, `Enter`). No Mac, a tecla ⌘ conta como Ctrl.
 */

export const GRUPOS_ATALHOS = [
  { id: 'geral', titulo: 'Geral' },
  { id: 'ir', titulo: 'Ir para' },
  { id: 'listas', titulo: 'Nas listas' },
] as const;

export type GrupoAtalho = (typeof GRUPOS_ATALHOS)[number]['id'];

export const ATALHOS = [
  {
    id: 'busca',
    grupo: 'geral',
    rotulo: 'Busca rápida (notas, fornecedores, transferências, telas)',
    padrao: 'Ctrl+K',
  },
  { id: 'menu', grupo: 'geral', rotulo: 'Abrir/fechar o menu', padrao: 'Ctrl+B' },
  { id: 'listaAtalhos', grupo: 'geral', rotulo: 'Lista de atalhos', padrao: '?' },
  { id: 'ajuda', grupo: 'geral', rotulo: 'Abrir a ajuda', padrao: 'F1' },
  // O Esc fecha qualquer janela pelo próprio componente: não muda.
  { id: 'fechar', grupo: 'geral', rotulo: 'Fechar janela ou painel', padrao: 'Esc', fixo: true },
  { id: 'lancamento', grupo: 'ir', rotulo: 'Novo lançamento', padrao: 'Alt+L' },
  { id: 'transferencia', grupo: 'ir', rotulo: 'Nova transferência', padrao: 'Alt+T' },
  { id: 'conferencia', grupo: 'ir', rotulo: 'Conferência', padrao: 'Alt+C' },
  { id: 'dashboard', grupo: 'ir', rotulo: 'Dashboard', padrao: 'Alt+D' },
  { id: 'notificacoes', grupo: 'ir', rotulo: 'Central de notificações', padrao: 'Alt+N' },
  { id: 'proxima', grupo: 'listas', rotulo: 'Próxima da lista', padrao: 'J' },
  { id: 'anterior', grupo: 'listas', rotulo: 'Anterior da lista', padrao: 'K' },
  { id: 'abrir', grupo: 'listas', rotulo: 'Abrir a nota selecionada', padrao: 'Enter' },
  { id: 'marcar', grupo: 'listas', rotulo: 'Marcar / desmarcar', padrao: 'X' },
  { id: 'filtrar', grupo: 'listas', rotulo: 'Filtrar', padrao: 'F' },
] as const satisfies readonly {
  id: string;
  grupo: GrupoAtalho;
  rotulo: string;
  padrao: string;
  fixo?: boolean;
}[];

export type IdAtalho = (typeof ATALHOS)[number]['id'];

export const IDS_ATALHOS = ATALHOS.map((a) => a.id) as [IdAtalho, ...IdAtalho[]];

/** Atalhos que a pessoa pode trocar (o Esc fica fixo). */
export const atalhoFixo = (id: IdAtalho) =>
  ATALHOS.some((a) => a.id === id && 'fixo' in a && a.fixo);

/** Teclas com nome (além de letras, números e sinais). */
const TECLAS_COM_NOME: Record<string, string> = {
  Enter: 'Enter',
  Escape: 'Esc',
  ' ': 'Espaço',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Tab: 'Tab',
};

const TECLA =
  /^(?:[A-Z0-9]|F(?:[1-9]|1[0-2])|Enter|Esc|Espaço|[↑↓←→]|Backspace|Delete|Home|End|PageUp|PageDown|Tab|[^\sA-Za-z0-9+])$/;

/** Combinação válida: zero ou mais modificadores (na ordem) e uma tecla. */
export function combinacaoValida(texto: string): boolean {
  const m = /^(Ctrl\+)?(Alt\+)?(Shift\+)?(.+)$/.exec(texto);
  return Boolean(m && TECLA.test(m[4]));
}

/** Evento de teclado no formato que importa aqui (o do navegador serve). */
export type TeclaPressionada = {
  key: string;
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
};

/**
 * Combinação do evento de teclado, ou `null` se só um modificador foi apertado.
 * Letras e números pela tecla física (`code`): no Mac, Alt+L digita "¬". Sinais pela tecla
 * digitada (`key`), sem contar o Shift (o "?" já pede Shift em qualquer teclado).
 */
export function combinacaoDoEvento(e: TeclaPressionada): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'CapsLock'].includes(e.key)) return null;
  let tecla: string | undefined;
  let contaShift = true;
  const letra = /^Key([A-Z])$/.exec(e.code);
  const digito = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
  if (letra) tecla = letra[1];
  else if (digito && !e.shiftKey) tecla = digito[1];
  else if (/^F(?:[1-9]|1[0-2])$/.test(e.key)) tecla = e.key;
  else if (e.key in TECLAS_COM_NOME) tecla = TECLAS_COM_NOME[e.key];
  else if (e.key.length === 1) {
    tecla = e.key;
    contaShift = false;
  }
  if (!tecla) return null;
  return [
    e.ctrlKey || e.metaKey ? 'Ctrl' : null,
    e.altKey ? 'Alt' : null,
    e.shiftKey && contaShift ? 'Shift' : null,
    tecla,
  ]
    .filter(Boolean)
    .join('+');
}

/** Partes para mostrar em `<kbd>`: `Ctrl+K` → `['Ctrl', 'K']`. */
export function partesCombinacao(combinacao: string): string[] {
  return combinacao === '+' ? ['+'] : combinacao.split(/\+(?!$)/);
}

/**
 * Combinações que o navegador ou o sistema usam e a página não consegue (ou não deve) tomar:
 * fechar e abrir abas e janelas, recarregar, endereço, copiar e colar.
 */
const RESERVADAS = new Set([
  'Ctrl+W',
  'Ctrl+T',
  'Ctrl+N',
  'Ctrl+Q',
  'Ctrl+Tab',
  'Ctrl+Shift+T',
  'Ctrl+Shift+N',
  'Ctrl+Shift+W',
  'Ctrl+Shift+Tab',
  'Ctrl+L',
  'Ctrl+R',
  'Ctrl+Shift+R',
  'Ctrl+F',
  'Ctrl+P',
  'Ctrl+S',
  'Ctrl+C',
  'Ctrl+V',
  'Ctrl+X',
  'Ctrl+A',
  'Ctrl+Z',
  'Ctrl+Y',
  'Alt+F4',
  'Alt+←',
  'Alt+→',
  'Alt+Tab',
  'F5',
  'F11',
  'F12',
  'Tab',
  'Shift+Tab',
  'Esc',
  'Espaço',
]);

/** Combinações de cada atalho: o que a pessoa trocou e, no resto, o padrão. */
export function atalhosEfetivos(
  personalizados: Partial<Record<IdAtalho, string>> = {},
): Record<IdAtalho, string> {
  return Object.fromEntries(
    ATALHOS.map((a) => {
      const escolhido = personalizados[a.id];
      return [
        a.id,
        !atalhoFixo(a.id) && escolhido && combinacaoValida(escolhido) ? escolhido : a.padrao,
      ];
    }),
  ) as Record<IdAtalho, string>;
}

/**
 * Por que a combinação não pode ser usada no atalho, ou `null` se pode. Usada na tela (aviso de
 * conflito) e no servidor.
 */
export function conflitoAtalho(
  id: IdAtalho,
  combinacao: string,
  efetivos: Record<IdAtalho, string>,
): string | null {
  if (!combinacaoValida(combinacao)) return 'Essa tecla não serve para atalho. Escolha outra.';
  if (RESERVADAS.has(combinacao)) {
    return `${combinacao.replaceAll('+', ' + ')} é usado pelo navegador. Escolha outra combinação.`;
  }
  const outro = ATALHOS.find((a) => a.id !== id && efetivos[a.id] === combinacao);
  if (outro) {
    return `${combinacao.replaceAll('+', ' + ')} já é usado por "${outro.rotulo}". Escolha outra combinação.`;
  }
  return null;
}

/** Confere todas as combinações juntas (o servidor usa antes de salvar). */
export function problemaNosAtalhos(personalizados: Partial<Record<IdAtalho, string>>) {
  const efetivos = atalhosEfetivos(personalizados);
  for (const [id, combinacao] of Object.entries(personalizados) as [IdAtalho, string][]) {
    if (atalhoFixo(id)) return 'O Esc não pode ser trocado.';
    const problema = conflitoAtalho(id, combinacao, efetivos);
    if (problema) return problema;
  }
  return null;
}
