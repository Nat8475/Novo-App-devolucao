import { describe, expect, it } from 'vitest';
import { contraste, formatarContraste, luminancia, misturar } from './contraste';

describe('contraste (WCAG 2)', () => {
  it('preto e branco: 21:1; a mesma cor: 1:1', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contraste('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contraste('#2846a8', '#2846a8')).toBe(1);
  });

  it('confere com os valores do protótipo (rodada 2: contraste sobre a superfície branca)', () => {
    expect(formatarContraste(contraste('#2846A8', '#ffffff'))).toBe('8,2:1');
    expect(contraste('#2846A8', '#ffffff')).toBeCloseTo(8.29, 2);
    expect(contraste('#1C6E37', '#ffffff')).toBeCloseTo(6.3, 1);
    expect(contraste('#6A3A9E', '#ffffff')).toBeCloseTo(7.74, 2);
    expect(contraste('#17215A', '#ffffff')).toBeCloseTo(15.0, 0);
  });

  it('luminância de 0 a 1', () => {
    expect(luminancia('#000000')).toBe(0);
    expect(luminancia('#FFFFFF')).toBe(1);
  });

  it('mistura como o color-mix do CSS', () => {
    expect(misturar('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(misturar('#2846a8', '#ffffff', 0)).toBe('#2846a8');
    expect(misturar('#2846a8', '#000000', 1)).toBe('#000000');
  });

  it('formata com vírgula e nunca arredonda para cima', () => {
    expect(formatarContraste(4.499)).toBe('4,4:1');
    expect(formatarContraste(4.5)).toBe('4,5:1');
    expect(formatarContraste(21)).toBe('21,0:1');
  });

  it('recusa cor fora do formato #RRGGBB', () => {
    expect(() => contraste('azul', '#ffffff')).toThrow();
    expect(() => contraste('#fff', '#ffffff')).toThrow();
  });
});
