import { describe, expect, it } from 'vitest';
import {
  barrasCode128,
  modulosCode128,
  PADROES_CODE128,
  simbolosCode128,
  textoValidoCode128,
} from './codigo-barras';

describe('Code 128', () => {
  it('tabela: 107 padrões, 11 módulos cada (a parada tem 13) e sem repetição', () => {
    expect(PADROES_CODE128).toHaveLength(107);
    const somas = PADROES_CODE128.map((p) => [...p].reduce((s, d) => s + Number(d), 0));
    expect(somas.slice(0, 106).every((s) => s === 11)).toBe(true);
    expect(somas[106]).toBe(13);
    expect(new Set(PADROES_CODE128).size).toBe(107);
  });

  it('texto usa o conjunto B com o verificador certo ("PJJ123C": soma 879, resto 55)', () => {
    const simbolos = simbolosCode128('PJJ123C');
    expect(simbolos[0]).toBe(104);
    expect(simbolos.at(-2)).toBe(55);
    expect(simbolos.at(-1)).toBe(106);
  });

  it('número com dígitos pares usa o conjunto C (dois dígitos por símbolo)', () => {
    expect(simbolosCode128('319944')).toEqual([
      105,
      31,
      99,
      44,
      (105 + 31 + 99 * 2 + 44 * 3) % 103,
      106,
    ]);
  });

  it('número com dígitos ímpares usa o conjunto B', () => {
    const simbolos = simbolosCode128('3199447');
    expect(simbolos[0]).toBe(104);
    expect(simbolos).toHaveLength(7 + 3);
  });

  it('módulos: começa com o início B e termina com a parada e a barra final', () => {
    const modulos = modulosCode128('AB');
    expect(modulos.startsWith('11010010000')).toBe(true);
    expect(modulos.endsWith('1100011101011')).toBe(true);
    expect(modulos).toHaveLength(11 * 4 + 13);
  });

  it('barras: sequências de 1 com posição e largura', () => {
    const barras = barrasCode128('AB');
    expect(barras[0]).toEqual({ x: 0, largura: 2 });
    const total = barras.reduce((s, b) => s + b.largura, 0);
    expect(total).toBe([...modulosCode128('AB')].filter((m) => m === '1').length);
  });

  it('recusa acento e texto vazio', () => {
    expect(textoValidoCode128('')).toBe(false);
    expect(textoValidoCode128('Ação')).toBe(false);
    expect(() => simbolosCode128('Ação')).toThrow();
  });
});
