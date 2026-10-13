import { describe, expect, it } from 'vitest';
import { comercialSchema, filialSchema } from './filiais';

const filial = {
  codigo: 'F3',
  nome: 'Filial 3 – Brusque',
  cnpj: '12.140.895/0004-91',
  endereco: 'Rod. Antônio Heil, 2400',
  cidade: 'Brusque',
  uf: 'SC',
  emails: ['Expedicao.F3@transben.com.br', 'expedicao.f3@transben.com.br '],
};

describe('filial', () => {
  it('guarda CNPJ só com dígitos e e-mails em minúsculas, sem repetir', () => {
    expect(filialSchema.parse(filial)).toMatchObject({
      cnpj: '12140895000491',
      emails: ['expedicao.f3@transben.com.br'],
      matriz: false,
      ativa: true,
    });
  });

  it('recusa CNPJ inválido, UF desconhecida e e-mail inválido', () => {
    expect(filialSchema.safeParse({ ...filial, cnpj: '12.140.895/0004-90' }).success).toBe(false);
    expect(filialSchema.safeParse({ ...filial, uf: 'XX' }).success).toBe(false);
    expect(filialSchema.safeParse({ ...filial, emails: ['nao-e-email'] }).success).toBe(false);
  });
});

describe('comercial', () => {
  it('exige nome e e-mail válido', () => {
    expect(
      comercialSchema.parse({ nome: ' João Lima ', email: 'Joao.Lima@Transben.com.br' }),
    ).toEqual({ nome: 'João Lima', email: 'joao.lima@transben.com.br', ativo: true });
    expect(comercialSchema.safeParse({ nome: '', email: 'a@b.com' }).success).toBe(false);
  });
});
