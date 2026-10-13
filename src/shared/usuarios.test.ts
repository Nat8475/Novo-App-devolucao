import { describe, expect, it } from 'vitest';
import { cargoSchema } from './cargos';
import { alteracaoUsuarioSchema, novoUsuarioSchema, situacaoUsuario } from './usuarios';

describe('usuários', () => {
  it('guarda o e-mail em minúsculas e sem espaços', () => {
    expect(novoUsuarioSchema.parse({ email: ' Lucas.Gomes@Transben.com.br ', cargoId: 2 })).toEqual(
      { email: 'lucas.gomes@transben.com.br', cargoId: 2 },
    );
  });

  it('exige e-mail válido e cargo', () => {
    expect(novoUsuarioSchema.safeParse({ email: 'lucas', cargoId: 2 }).success).toBe(false);
    expect(novoUsuarioSchema.safeParse({ email: 'a@b.com', cargoId: 0 }).success).toBe(false);
  });

  it('alteração precisa mudar alguma coisa', () => {
    expect(alteracaoUsuarioSchema.safeParse({}).success).toBe(false);
    expect(alteracaoUsuarioSchema.safeParse({ ativo: false }).success).toBe(true);
  });

  it('situação: convite pendente até o primeiro acesso', () => {
    expect(situacaoUsuario({ ativo: true, ultimoAcessoEm: null })).toBe('convite-pendente');
    expect(situacaoUsuario({ ativo: true, ultimoAcessoEm: Date.now() })).toBe('ativo');
    expect(situacaoUsuario({ ativo: false, ultimoAcessoEm: null })).toBe('desativado');
  });
});

describe('cargos', () => {
  it('recusa permissão desconhecida e remove repetidas', () => {
    expect(cargoSchema.safeParse({ nome: 'Operação', permissoes: ['voar'] }).success).toBe(false);
    expect(
      cargoSchema.parse({ nome: ' Operação ', permissoes: ['consultar', 'consultar'] }),
    ).toEqual({ nome: 'Operação', permissoes: ['consultar'] });
  });
});
