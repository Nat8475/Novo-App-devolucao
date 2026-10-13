import { describe, expect, it } from 'vitest';
import { configuracoesSchema, resolverConfiguracao } from './configuracoes';

describe('configurações', () => {
  it('usa os padrões quando nada foi gravado', () => {
    expect(resolverConfiguracao('sessao', undefined)).toEqual({
      inatividadeMinutos: 720,
      permitirManterConectado: true,
      manterConectadoDias: 30,
    });
  });

  it('completa com os padrões o que não foi gravado', () => {
    expect(resolverConfiguracao('sessao', { inatividadeMinutos: 60 }).inatividadeMinutos).toBe(60);
    expect(resolverConfiguracao('sessao', { inatividadeMinutos: 60 }).manterConectadoDias).toBe(30);
  });

  it('volta ao padrão quando o valor gravado é inválido', () => {
    expect(resolverConfiguracao('sessao', { inatividadeMinutos: 1 }).inatividadeMinutos).toBe(720);
  });
});

describe('modelos do e-mail de NFD', () => {
  it('recusa variável que não existe', () => {
    const modelo = { assuntoAvaria: 'NFD {tipo} · {valor}' };
    const resultado = configuracoesSchema.emailNfd.safeParse({ modelo });
    expect(resultado.success).toBe(false);
    expect(resultado.error?.issues[0].message).toBe('Variável desconhecida: {valor}.');
  });
});
