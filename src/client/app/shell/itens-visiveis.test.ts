import { describe, expect, it } from 'vitest';
import { abasVisiveis, mostraAbas } from './itens-visiveis';

describe('abasVisiveis', () => {
  it('mostra Notas, Transferências, Conferência e Avisos para quem consulta', () => {
    expect(abasVisiveis(['consultar']).map((a) => a.titulo)).toEqual([
      'Notas',
      'Transferências',
      'Conferência',
      'Avisos',
    ]);
  });

  it('esconde Notas de quem não pode consultar nem lançar', () => {
    expect(abasVisiveis(['painelAdmin']).map((a) => a.titulo)).toEqual([
      'Transferências',
      'Conferência',
      'Avisos',
    ]);
  });
});

describe('mostraAbas', () => {
  it('aparece nas telas de consulta', () => {
    expect(mostraAbas('/notas')).toBe(true);
    expect(mostraAbas('/transferencias')).toBe(true);
    expect(mostraAbas('/fornecedores/3')).toBe(true);
  });

  it('some no lançamento e na nota em página inteira', () => {
    expect(mostraAbas('/lancamento')).toBe(false);
    expect(mostraAbas('/lancamento/manual')).toBe(false);
    expect(mostraAbas('/notas/12')).toBe(false);
  });
});
