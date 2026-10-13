import { describe, expect, it } from 'vitest';
import {
  alteracaoFornecedorSchema,
  cadastroIncompleto,
  novoFornecedorSchema,
  resumoAlerta,
  resumoFreetime,
  temPrazoProprio,
} from './fornecedores';

const alertaPadrao = { desligado: false, prazoDias: null, prazoPorTipo: null, frequencia: null };

describe('fornecedores', () => {
  it('cadastro manual: CNPJ válido e razão social', () => {
    expect(
      novoFornecedorSchema.parse({ cnpj: '11.222.333/0001-81', razaoSocial: ' Têxtil Vale Azul ' }),
    ).toMatchObject({ cnpj: '11222333000181', razaoSocial: 'Têxtil Vale Azul', uf: '' });
    expect(novoFornecedorSchema.safeParse({ cnpj: '123', razaoSocial: 'X Ltda' }).success).toBe(
      false,
    );
  });

  it('incompleto sem filial ou sem e-mails', () => {
    expect(cadastroIncompleto({ filialId: null, emails: ['a@b.com'] })).toBe(true);
    expect(cadastroIncompleto({ filialId: 3, emails: [] })).toBe(true);
    expect(cadastroIncompleto({ filialId: 3, emails: ['a@b.com'] })).toBe(false);
  });

  it('resumos da lista', () => {
    expect(resumoFreetime(null, 15)).toBe('Padrão · 15 d');
    expect(resumoFreetime(20, 15)).toBe('Próprio · 20 d');
    expect(resumoAlerta(alertaPadrao, 30)).toBe('Padrão · 30 d');
    expect(resumoAlerta({ ...alertaPadrao, prazoDias: 20 }, 30)).toBe('Próprio · 20 d');
    expect(resumoAlerta({ ...alertaPadrao, desligado: true }, 30)).toBe('Desligado');
  });

  it('prazo próprio quando algo difere do padrão', () => {
    expect(temPrazoProprio({ freetimeDias: null, alerta: alertaPadrao })).toBe(false);
    expect(temPrazoProprio({ freetimeDias: 20, alerta: alertaPadrao })).toBe(true);
    expect(
      temPrazoProprio({ freetimeDias: null, alerta: { ...alertaPadrao, frequencia: 'semanal' } }),
    ).toBe(true);
  });

  it('alteração valida prazos e e-mails', () => {
    const base = {
      filialId: 1,
      comercialIds: [2, 2],
      emails: ['Logistica@ValeAzul.com.br'],
      copiaContatos: true,
      freetimeDias: null,
      alerta: alertaPadrao,
      ativo: true,
    };
    expect(alteracaoFornecedorSchema.parse(base)).toMatchObject({
      comercialIds: [2],
      emails: ['logistica@valeazul.com.br'],
    });
    expect(alteracaoFornecedorSchema.safeParse({ ...base, freetimeDias: -1 }).success).toBe(false);
    expect(
      alteracaoFornecedorSchema.safeParse({ ...base, alerta: { ...alertaPadrao, prazoDias: 0 } })
        .success,
    ).toBe(false);
  });
});
