import { describe, expect, it } from 'vitest';
import { contemPalavras, escaparLike, interpretarBusca, normalizarTexto } from './busca';
import { calcularDigitoChave } from './nfe/chave-acesso';

const base = '4225100000000000000155001000000123100000000';
const chave = base + calcularDigitoChave(base);

describe('interpretarBusca', () => {
  it('ignora textos muito curtos', () => {
    expect(interpretarBusca('')).toEqual({ tipo: 'vazio' });
    expect(interpretarBusca(' a ')).toEqual({ tipo: 'vazio' });
  });

  it('reconhece a chave de acesso lida do DANFE, com ou sem espaços', () => {
    expect(interpretarBusca(chave)).toEqual({ tipo: 'chave', chave });
    const emBlocos = chave.replace(/(\d{4})(?=\d)/g, '$1 ');
    expect(interpretarBusca(emBlocos)).toEqual({ tipo: 'chave', chave });
  });

  it('chave com dígito errado vira busca por número', () => {
    const errada = chave.slice(0, 43) + ((Number(chave[43]) + 1) % 10);
    expect(interpretarBusca(errada)).toEqual({ tipo: 'numero', digitos: errada });
  });

  it('número da nota e CNPJ com pontuação', () => {
    expect(interpretarBusca('3.199.447')).toEqual({ tipo: 'numero', digitos: '3199447' });
    expect(interpretarBusca('11.222.333/0001-81')).toEqual({
      tipo: 'numero',
      digitos: '11222333000181',
    });
  });

  it('texto vira palavras', () => {
    expect(interpretarBusca('  vale   azul ')).toEqual({
      tipo: 'texto',
      palavras: ['vale', 'azul'],
    });
  });
});

describe('textos', () => {
  it('normaliza maiúsculas e acentos', () => {
    expect(normalizarTexto('Têxtil CONFECÇÕES')).toBe('textil confeccoes');
  });

  it('confere todas as palavras', () => {
    expect(contemPalavras('Têxtil Vale Azul Ltda', 'vale textil')).toBe(true);
    expect(contemPalavras('Têxtil Vale Azul Ltda', 'vale verde')).toBe(false);
  });

  it('escapa os curingas do LIKE', () => {
    expect(escaparLike('50%_a\\b')).toBe('50\\%\\_a\\\\b');
  });
});
