import { describe, expect, it } from 'vitest';
import { configuracoesSchema, resolverConfiguracao } from './configuracoes';
import {
  descreverRegra,
  destaqueDaNota,
  REGRAS_DESTAQUE_PADRAO,
  type RegraDestaque,
} from './destaques';

const regra = (r: Partial<RegraDestaque>): RegraDestaque => ({
  ativa: true,
  status: 'pendente',
  tipo: null,
  diasMaisQue: 0,
  cor: 'vermelho',
  ...r,
});

describe('destaques globais', () => {
  it('a primeira regra ativa que bater vale', () => {
    const regras = REGRAS_DESTAQUE_PADRAO;
    expect(destaqueDaNota(regras, { status: 'pendente', tipo: 'falta', dias: 57 })?.cor).toBe(
      'vermelho',
    );
    expect(destaqueDaNota(regras, { status: 'pendente', tipo: 'falta', dias: 27 })?.cor).toBe(
      'amarelo',
    );
    expect(destaqueDaNota(regras, { status: 'pendente', tipo: 'falta', dias: 20 })).toBeNull();
    expect(destaqueDaNota(regras, { status: 'devolvido', tipo: 'falta', dias: 57 })).toBeNull();
  });

  it('pula a regra desligada e respeita o tipo', () => {
    const regras = [
      regra({ ativa: false, diasMaisQue: 10 }),
      regra({ tipo: 'avaria', cor: 'azul' }),
      regra({ status: 'em-transferencia', cor: 'verde' }),
    ];
    expect(destaqueDaNota(regras, { status: 'pendente', tipo: 'falta', dias: 50 })).toBeNull();
    expect(destaqueDaNota(regras, { status: 'pendente', tipo: 'avaria', dias: 1 })?.cor).toBe(
      'azul',
    );
    expect(
      destaqueDaNota(regras, { status: 'em-transferencia', tipo: 'falta', dias: 0 })?.cor,
    ).toBe('verde');
  });

  it('descreve a regra numa frase', () => {
    expect(descreverRegra(regra({ diasMaisQue: 30 }))).toBe('Pendente parada há mais de 30 dias');
    expect(descreverRegra(regra({ tipo: 'avaria', diasMaisQue: 1 }))).toBe(
      'Pendente de avaria parada há mais de 1 dia',
    );
    expect(descreverRegra(regra({ status: 'arquivada' }))).toBe('Arquivada');
    expect(descreverRegra(regra({ status: 'em-transferencia', diasMaisQue: 5 }))).toBe(
      'Em Transferência, entrada há mais de 5 dias',
    );
  });

  it('tem o padrão do protótipo e limita as regras', () => {
    expect(resolverConfiguracao('destaques', undefined).regras).toEqual(REGRAS_DESTAQUE_PADRAO);
    const muitas = configuracoesSchema.destaques.safeParse({
      regras: Array.from({ length: 11 }, () => regra({})),
    });
    expect(muitas.error?.issues[0].message).toBe('Use no máximo 10 regras.');
    const semCor = configuracoesSchema.destaques.safeParse({
      regras: [{ status: 'pendente', diasMaisQue: 3 }],
    });
    expect(semCor.error?.issues[0].message).toBe('Escolha a cor da regra.');
  });
});
