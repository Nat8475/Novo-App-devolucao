import { describe, expect, it } from 'vitest';
import { resolverPreferencias } from './preferencias';

const LEITURA = { leituraSom: true, leituraVibracao: true, leituraContinua: true };

describe('preferências', () => {
  it('usa o menu lateral por padrão', () => {
    expect(resolverPreferencias({})).toEqual({
      posicaoMenu: 'lateral',
      visaoNotas: 'tabela',
      ...LEITURA,
    });
    expect(resolverPreferencias(null)).toEqual({
      posicaoMenu: 'lateral',
      visaoNotas: 'tabela',
      ...LEITURA,
    });
  });

  it('mantém o que foi escolhido', () => {
    expect(resolverPreferencias({ posicaoMenu: 'topo' })).toEqual({
      posicaoMenu: 'topo',
      visaoNotas: 'tabela',
      ...LEITURA,
    });
  });

  it('guarda as opções da leitura de código', () => {
    expect(resolverPreferencias({ leituraSom: false, leituraContinua: 'sim' })).toMatchObject({
      leituraSom: false,
      leituraVibracao: true,
      leituraContinua: true,
    });
  });

  it('valor inválido volta ao padrão sem perder os outros', () => {
    expect(resolverPreferencias({ posicaoMenu: 'diagonal' })).toEqual({
      posicaoMenu: 'lateral',
      visaoNotas: 'tabela',
      ...LEITURA,
    });
  });
});
