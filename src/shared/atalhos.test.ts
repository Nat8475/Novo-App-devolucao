import { describe, expect, it } from 'vitest';
import {
  atalhosEfetivos,
  combinacaoDoEvento,
  combinacaoValida,
  conflitoAtalho,
  partesCombinacao,
  problemaNosAtalhos,
} from './atalhos';

const tecla = (key: string, code: string, mods: Partial<Record<string, boolean>> = {}) => ({
  key,
  code,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

describe('atalhos', () => {
  it('lê a combinação do evento', () => {
    expect(combinacaoDoEvento(tecla('k', 'KeyK', { ctrlKey: true }))).toBe('Ctrl+K');
    // No Mac, Alt+L digita "¬": vale a tecla física.
    expect(combinacaoDoEvento(tecla('¬', 'KeyL', { altKey: true }))).toBe('Alt+L');
    expect(combinacaoDoEvento(tecla('k', 'KeyK', { metaKey: true }))).toBe('Ctrl+K');
    // O "?" pede Shift em qualquer teclado: o Shift não conta.
    expect(combinacaoDoEvento(tecla('?', 'Slash', { shiftKey: true }))).toBe('?');
    expect(combinacaoDoEvento(tecla('J', 'KeyJ', { shiftKey: true }))).toBe('Shift+J');
    expect(combinacaoDoEvento(tecla('Enter', 'Enter'))).toBe('Enter');
    expect(combinacaoDoEvento(tecla('Escape', 'Escape'))).toBe('Esc');
    expect(combinacaoDoEvento(tecla('Control', 'ControlLeft', { ctrlKey: true }))).toBeNull();
  });

  it('abre a ajuda com F1, sem conflitar com os outros padrões', () => {
    const efetivos = atalhosEfetivos();
    expect(efetivos.ajuda).toBe('F1');
    expect(combinacaoDoEvento(tecla('F1', 'F1'))).toBe('F1');
    expect(conflitoAtalho('ajuda', 'F1', efetivos)).toBeNull();
    expect(new Set(Object.values(efetivos)).size).toBe(Object.keys(efetivos).length);
  });

  it('confere a combinação', () => {
    expect(combinacaoValida('Ctrl+Alt+Q')).toBe(true);
    expect(combinacaoValida('?')).toBe(true);
    expect(combinacaoValida('Alt+Ctrl+Q')).toBe(false);
    expect(combinacaoValida('Ctrl+')).toBe(false);
    expect(partesCombinacao('Ctrl+K')).toEqual(['Ctrl', 'K']);
  });

  it('usa o padrão no que não foi trocado e não troca o Esc', () => {
    const efetivos = atalhosEfetivos({ conferencia: 'Alt+Q', fechar: 'Q' });
    expect(efetivos.conferencia).toBe('Alt+Q');
    expect(efetivos.busca).toBe('Ctrl+K');
    expect(efetivos.fechar).toBe('Esc');
  });

  it('avisa conflito com outro atalho e com o navegador', () => {
    const efetivos = atalhosEfetivos();
    expect(conflitoAtalho('conferencia', 'Alt+Q', efetivos)).toBeNull();
    expect(conflitoAtalho('conferencia', 'Alt+L', efetivos)).toMatch(/Novo lançamento/);
    expect(conflitoAtalho('conferencia', 'Ctrl+W', efetivos)).toMatch(/navegador/);
    // Trocar para a própria combinação não é conflito.
    expect(conflitoAtalho('conferencia', 'Alt+C', efetivos)).toBeNull();
    expect(problemaNosAtalhos({ conferencia: 'Alt+T' })).toMatch(/Nova transferência/);
    expect(problemaNosAtalhos({ conferencia: 'Alt+Q', transferencia: 'Alt+C' })).toBeNull();
  });
});
