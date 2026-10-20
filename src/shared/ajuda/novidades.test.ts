import { describe, expect, it } from 'vitest';
import { preferenciasSchema } from '../preferencias';
import { NOVIDADES, temNovidadeNaoVista, ultimaNovidade, type Novidade } from './novidades';

const lista: Novidade[] = [
  { data: '2026-10-20', titulo: 'B', texto: 'b' },
  { data: '2026-10-19', titulo: 'A', texto: 'a' },
];

describe('novidades da ajuda', () => {
  it('tem novidade até a pessoa ver a mais recente', () => {
    expect(temNovidadeNaoVista(null, lista)).toBe(true);
    expect(temNovidadeNaoVista('2026-10-19', lista)).toBe(true);
    expect(temNovidadeNaoVista('2026-10-20', lista)).toBe(false);
    expect(temNovidadeNaoVista(null, [])).toBe(false);
    expect(ultimaNovidade(lista)).toBe('2026-10-20');
  });

  it('a lista está da mais recente para a mais antiga, com datas válidas', () => {
    const datas = NOVIDADES.map((n) => n.data);
    expect(datas).toEqual([...datas].sort().reverse());
    for (const data of datas) {
      expect(preferenciasSchema.shape.novidadesVistasEm.safeParse(data).success).toBe(true);
    }
  });
});
