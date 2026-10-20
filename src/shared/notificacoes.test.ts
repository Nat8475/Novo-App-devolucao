import { describe, expect, it } from 'vitest';
import { canalDoTipo } from './notificacoes';

describe('notificações', () => {
  it('sem escolha da pessoa, avisa só no sininho', () => {
    expect(canalDoTipo({}, 'mencao')).toEqual({ sistema: true, email: 'nao' });
    expect(canalDoTipo({ mencao: { sistema: false, email: 'na-hora' } }, 'mencao')).toEqual({
      sistema: false,
      email: 'na-hora',
    });
  });
});
