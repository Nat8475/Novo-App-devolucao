import { describe, expect, it } from 'vitest';
import { dividirMencoes, mencoesNoTexto, termoDaMencao } from './comentarios';

describe('comentários com menção', () => {
  it('guarda só quem continua mencionado no texto', () => {
    const pessoas = [
      { id: 1, nome: 'Carla Martins' },
      { id: 2, nome: 'Bruno Lima' },
    ];
    expect(mencoesNoTexto('@Carla Martins as 2 caixas estão na doca 4?', pessoas)).toEqual([1]);
    expect(mencoesNoTexto('sem menção', pessoas)).toEqual([]);
  });

  it('divide o texto nas menções para destacar', () => {
    expect(dividirMencoes('@Carla Martins as caixas, @Ana?', ['Carla Martins', 'Ana'])).toEqual([
      { texto: '@Carla Martins', mencao: true },
      { texto: ' as caixas, ', mencao: false },
      { texto: '@Ana', mencao: true },
      { texto: '?', mencao: false },
    ]);
    expect(dividirMencoes('nada', [])).toEqual([{ texto: 'nada', mencao: false }]);
  });

  it('acha o termo depois do @ (até o cursor)', () => {
    expect(termoDaMencao('fala @car')).toBe('car');
    expect(termoDaMencao('@')).toBe('');
    expect(termoDaMencao('e-mail ana@x')).toBeNull();
    expect(termoDaMencao('fala @carla ')).toBeNull();
  });
});
