import { describe, expect, it } from 'vitest';
import { formatarCnpj, raizCnpj, validarCnpj } from './cnpj';

describe('CNPJ', () => {
  it.each(['11.222.333/0001-81', '22333444000181', '03.523.549/0001-59', '12.140.895/0001-49'])(
    'aceita %s',
    (cnpj) => expect(validarCnpj(cnpj)).toBe(true),
  );

  it.each(['11.222.333/0001-82', '11111111111111', '123', ''])('recusa %s', (cnpj) =>
    expect(validarCnpj(cnpj)).toBe(false),
  );

  it('formata enquanto se digita', () => {
    expect(formatarCnpj('12')).toBe('12');
    expect(formatarCnpj('12140')).toBe('12.140');
    expect(formatarCnpj('12140895000')).toBe('12.140.895/000');
    expect(formatarCnpj('12140895000491')).toBe('12.140.895/0004-91');
    expect(formatarCnpj('12.140.895/0004-91999')).toBe('12.140.895/0004-91');
  });

  it('raiz são os 8 primeiros dígitos', () => {
    expect(raizCnpj('12.140.895/0004-91')).toBe('12140895');
  });
});
