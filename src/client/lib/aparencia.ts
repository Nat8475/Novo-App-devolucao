import { useEffect } from 'react';
import { variaveisDestaque } from '@/shared/cor-destaque';
import type { Preferencias } from '@/shared/preferencias';

/**
 * Aparência da pessoa (requisitos §16.1) aplicada no `<html>`: `data-tema`, `data-densidade`,
 * `data-fonte`, `data-animacoes` e as variáveis da cor de destaque.
 *
 * A última aparência fica guardada neste navegador (`localStorage`), e `public/aparencia.js` a
 * aplica antes de a página aparecer (inclusive no login), sem piscar. Ele é um arquivo à parte
 * porque a CSP não deixa script dentro do HTML. Os dois precisam ler o mesmo formato.
 */
export const CHAVE_APARENCIA = 'rms-aparencia';

export type Aparencia = {
  tema: Preferencias['tema'];
  altoContraste: boolean;
  densidade: Preferencias['densidade'];
  fonte: Preferencias['fonte'];
  animacoes: Preferencias['animacoes'];
  /** Variáveis da cor de destaque já ajustadas para cada tema (`null` = as do tema). */
  cores: { claro: Record<string, string> | null; escuro: Record<string, string> | null };
};

const VARIAVEIS_COR = ['--primary', '--primary2', '--focus'];

export function aparenciaDe(p: Preferencias): Aparencia {
  return {
    tema: p.tema,
    altoContraste: p.altoContraste,
    densidade: p.densidade,
    fonte: p.fonte,
    animacoes: p.animacoes,
    cores: {
      claro: variaveisDestaque(p.corDestaque, 'claro'),
      escuro: variaveisDestaque(p.corDestaque, 'escuro'),
    },
  };
}

const escuroNoComputador = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

/** Tema que vale agora (o automático segue o computador; alto contraste vale sobre o tema). */
export function temaAtual(a: Pick<Aparencia, 'tema' | 'altoContraste'>) {
  if (a.altoContraste) return 'alto-contraste' as const;
  if (a.tema === 'automatico')
    return escuroNoComputador() ? ('escuro' as const) : ('claro' as const);
  return a.tema;
}

/** Aplica no elemento (o `<html>` por padrão; a prévia usa um elemento só dela). */
export function aplicarAparencia(a: Aparencia, elemento: HTMLElement = document.documentElement) {
  const tema = temaAtual(a);
  elemento.dataset.tema = tema;
  elemento.dataset.densidade = a.densidade;
  elemento.dataset.fonte = a.fonte;
  elemento.dataset.animacoes = a.animacoes;
  const cores = tema === 'alto-contraste' ? null : a.cores[tema];
  for (const nome of VARIAVEIS_COR) elemento.style.removeProperty(nome);
  for (const [nome, valor] of Object.entries(cores ?? {})) elemento.style.setProperty(nome, valor);
}

function guardar(a: Aparencia) {
  try {
    localStorage.setItem(CHAVE_APARENCIA, JSON.stringify(a));
  } catch {
    // Sem armazenamento (navegação privada): só não abre já com a aparência da pessoa.
  }
}

/** Aplica as preferências da sessão e acompanha o tema do computador no modo automático. */
export function useAparencia(preferencias: Preferencias | undefined) {
  const chave = preferencias ? JSON.stringify(aparenciaDe(preferencias)) : null;
  useTabelas(preferencias);
  useEffect(() => {
    if (!chave) return;
    const aparencia = JSON.parse(chave) as Aparencia;
    aplicarAparencia(aparencia);
    guardar(aparencia);
    if (aparencia.tema !== 'automatico' || typeof matchMedia !== 'function') return;
    const consulta = matchMedia('(prefers-color-scheme: dark)');
    const aoMudar = () => aplicarAparencia(aparencia);
    consulta.addEventListener('change', aoMudar);
    return () => consulta.removeEventListener('change', aoMudar);
  }, [chave]);
}

/** Preferências das tabelas (requisitos §16.2) no `<html>`; o CSS fica em `global.css`. */
function useTabelas(p: Preferencias | undefined) {
  const ligadas = {
    'data-tabela-cabecalho-fixo': p?.tabelaCabecalhoFixo,
    'data-tabela-zebrada': p?.tabelaZebrada,
    'data-tabela-quebra': p?.tabelaQuebraTexto,
    'data-tabela-primeira-fixa': p?.tabelaPrimeiraColunaFixa,
  };
  const chave = JSON.stringify(ligadas);
  useEffect(() => {
    for (const [atributo, ligada] of Object.entries(JSON.parse(chave) as typeof ligadas)) {
      document.documentElement.toggleAttribute(atributo, Boolean(ligada));
    }
  }, [chave]);
}
