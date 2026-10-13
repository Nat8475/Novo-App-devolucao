import { describe, expect, it } from 'vitest';
import {
  formatarMoeda,
  formatarMomento,
  formatarNumeroNota,
  formatarPercentual,
  formatarPeso,
  hojeIso,
  lerNumeroBr,
} from './formatacao';

const agora = new Date(2026, 9, 9, 14, 0);

describe('formatarMomento', () => {
  it.each([
    [null, 'nunca'],
    [new Date(2026, 9, 9, 13, 59), 'agora'],
    [new Date(2026, 9, 9, 13, 30), 'há 30 min'],
    [new Date(2026, 9, 9, 12, 0), 'há 2 h'],
    [new Date(2026, 9, 8, 23, 0), 'ontem'],
    [new Date(2026, 9, 6, 10, 0), 'há 3 dias'],
    [new Date(2026, 8, 12, 10, 0), '12/09'],
    [new Date(2025, 11, 20, 10, 0), '20/12/2025'],
  ])('%s → %s', (data, esperado) => {
    expect(formatarMomento(data, agora)).toBe(esperado);
  });
});

describe('números da nota', () => {
  it('formata valor, número, peso e percentual como no protótipo', () => {
    // O Intl usa espaço não separável depois do "R$".
    expect(formatarMoeda(1128375).replace(/\s/, ' ')).toBe('R$ 11.283,75');
    expect(formatarNumeroNota(3199447)).toBe('3.199.447');
    expect(formatarPeso(234)).toBe('234,0 kg');
    expect(formatarPercentual(2.78)).toBe('2,78%');
    expect(formatarPercentual(100)).toBe('100%');
  });
});

describe('números digitados', () => {
  it.each([
    ['3.480,00', 3480],
    ['R$ 3.480,00', 3480],
    ['42,5', 42.5],
    ['3.210.455', 3210455],
    ['7902', 7902],
    ['1.5', 1.5],
    ['', undefined],
  ])('"%s" → %s', (texto, numero) => {
    expect(lerNumeroBr(texto)).toBe(numero);
  });

  it('texto que não é número vira NaN', () => {
    expect(lerNumeroBr('abc')).toBeNaN();
  });

  it('data de hoje no formato do campo', () => {
    expect(hojeIso(new Date(2026, 9, 2))).toBe('2026-10-02');
  });
});
