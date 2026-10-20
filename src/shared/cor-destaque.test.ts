import { describe, expect, it } from 'vitest';
import { contraste, variaveisDestaque } from './cor-destaque';

describe('cor de destaque', () => {
  it('a cor do sistema e o alto contraste usam as cores do tema', () => {
    expect(variaveisDestaque('sistema', 'claro')).toBeNull();
    expect(variaveisDestaque('#2846a8', 'alto-contraste')).toBeNull();
  });

  it('cor escura fica como está no tema claro', () => {
    expect(variaveisDestaque('#2846a8', 'claro')).toMatchObject({
      '--primary': '#2846a8',
      '--focus': '#2846a8',
    });
  });

  it('cor clara é escurecida até o texto branco ficar legível', () => {
    const v = variaveisDestaque('#ffd400', 'claro')!;
    expect(contraste(v['--primary'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contraste(v['--primary2'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('no escuro, clareia a cor para aparecer no fundo sem perder o texto branco', () => {
    const v = variaveisDestaque('#2e3342', 'escuro')!;
    expect(contraste(v['--primary'], '#121839')).toBeGreaterThan(contraste('#2e3342', '#121839'));
    expect(contraste(v['--primary'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(v['--focus']).toBeUndefined();
  });
});
