import { describe, expect, it } from 'vitest';
import { moverItem } from './ordem';

describe('moverItem', () => {
  const lista = ['a', 'b', 'c', 'd'];

  it('leva o item para baixo e para cima', () => {
    expect(moverItem(lista, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moverItem(lista, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moverItem(lista, 1, 2)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('não muda a lista original nem aceita posição fora dos limites', () => {
    expect(moverItem(lista, 1, 1)).toEqual(lista);
    expect(moverItem(lista, -1, 2)).toEqual(lista);
    expect(moverItem(lista, 0, 4)).toEqual(lista);
    expect(lista).toEqual(['a', 'b', 'c', 'd']);
  });
});
