import { describe, expect, it } from 'vitest';
import {
  calcularDigitoChave,
  chaveDoCodigo,
  conferirChave,
  formatarChave,
  normalizarChave,
  partesDaChave,
} from './chave-acesso';

// Chaves das notas de exemplo (test/fixtures/nfe/README.md).
const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_ORIGEM_FALTA = '42260911222333000181550020000010011200000010';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

describe('chave de acesso', () => {
  it.each([CHAVE_FALTA, CHAVE_ORIGEM_FALTA, CHAVE_AVARIA])('aceita %s', (chave) => {
    expect(conferirChave(chave)).toBeNull();
  });

  it('aceita a chave com espaços, como vem impressa', () => {
    expect(conferirChave(formatarChave(CHAVE_FALTA))).toBeNull();
    expect(normalizarChave('4226 0979 3794')).toBe('422609793794');
  });

  it('aponta o problema da chave', () => {
    expect(conferirChave('')).toBe('vazia');
    expect(conferirChave(CHAVE_FALTA.slice(0, 43))).toBe('tamanho');
    expect(conferirChave(CHAVE_FALTA.slice(0, 43) + '5')).toBe('digito');
  });

  it('calcula o dígito', () => {
    expect(calcularDigitoChave(CHAVE_AVARIA.slice(0, 43))).toBe(0);
  });

  it('separa as partes: emitente, série e número (requisitos §3.2)', () => {
    expect(partesDaChave(CHAVE_ORIGEM_FALTA)).toEqual({
      uf: '42',
      anoMes: '2609',
      cnpjEmitente: '11222333000181',
      modelo: '55',
      serie: 2,
      numero: 1001,
    });
  });

  it('chave lida de um código de barras: só a chave válida', () => {
    expect(chaveDoCodigo(CHAVE_FALTA)).toBe(CHAVE_FALTA);
    expect(chaveDoCodigo(` ${formatarChave(CHAVE_AVARIA)}\n`)).toBe(CHAVE_AVARIA);
    expect(chaveDoCodigo(CHAVE_FALTA.slice(0, 43) + '5')).toBeNull();
    expect(chaveDoCodigo('7891234567895')).toBeNull();
  });
});
