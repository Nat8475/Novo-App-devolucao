import { describe, expect, it } from 'vitest';
import { resolverPreferencias } from './preferencias';

describe('preferências', () => {
  it('usa o menu lateral por padrão', () => {
    expect(resolverPreferencias({})).toEqual({ posicaoMenu: 'lateral', visaoNotas: 'tabela' });
    expect(resolverPreferencias(null)).toEqual({ posicaoMenu: 'lateral', visaoNotas: 'tabela' });
  });

  it('mantém o que foi escolhido', () => {
    expect(resolverPreferencias({ posicaoMenu: 'topo' })).toEqual({
      posicaoMenu: 'topo',
      visaoNotas: 'tabela',
    });
  });

  it('valor inválido volta ao padrão sem perder os outros', () => {
    expect(resolverPreferencias({ posicaoMenu: 'diagonal' })).toEqual({
      posicaoMenu: 'lateral',
      visaoNotas: 'tabela',
    });
  });
});
