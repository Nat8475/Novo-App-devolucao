import { describe, expect, it } from 'vitest';
import { anonimizarJson, anonimizarTexto } from './anonimizar';

describe('anonimizar', () => {
  it('troca o nome inteiro, sem diferença de maiúsculas nem espaços nas pontas', () => {
    expect(anonimizarTexto('  JOÃO silva ', 'João Silva')).toBe('Anonimizado');
    expect(anonimizarTexto('recebido por joão silva em 12/09', ' João Silva')).toBe(
      'recebido por Anonimizado em 12/09',
    );
  });

  it('não mexe em pedaço de outra palavra', () => {
    expect(anonimizarTexto('Banana agendada', 'Ana')).toBe('Banana agendada');
  });

  it('percorre o JSON', () => {
    expect(
      anonimizarJson({ recebedor: 'Ana', n: 2, lista: ['veículo: Ana · 2856'] }, 'ana'),
    ).toEqual({ recebedor: 'Anonimizado', n: 2, lista: ['veículo: Anonimizado · 2856'] });
  });
});
