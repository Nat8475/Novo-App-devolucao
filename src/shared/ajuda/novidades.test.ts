import { describe, expect, it } from 'vitest';
import { preferenciasSchema } from '../preferencias';
import { NOVIDADES, novidadesNaoVistas, type Novidade } from './novidades';

const lista: Novidade[] = [
  { data: '2026-10-20', titulo: 'C', texto: 'c' },
  { data: '2026-10-20', titulo: 'B', texto: 'b' },
  { data: '2026-10-19', titulo: 'A', texto: 'a' },
];

const vistas = (novidadesVistas: number | null, novidadesVistasEm: string | null = null) => ({
  novidadesVistas,
  novidadesVistasEm,
});

describe('novidades da ajuda', () => {
  it('conta uma a uma: cada novidade nova no topo conta, mesmo com a data de uma já vista', () => {
    expect(novidadesNaoVistas(vistas(null), lista)).toBe(3);
    expect(novidadesNaoVistas(vistas(1), lista)).toBe(2);
    expect(novidadesNaoVistas(vistas(2), lista)).toBe(1);
    expect(novidadesNaoVistas(vistas(3), lista)).toBe(0);
    expect(novidadesNaoVistas(vistas(5), lista)).toBe(0);
    expect(novidadesNaoVistas(vistas(null), [])).toBe(0);
  });

  it('converte a preferência antiga: vistas as novidades com data até a marcada', () => {
    expect(novidadesNaoVistas(vistas(null, '2026-10-18'), lista)).toBe(3);
    expect(novidadesNaoVistas(vistas(null, '2026-10-19'), lista)).toBe(2);
    expect(novidadesNaoVistas(vistas(null, '2026-10-20'), lista)).toBe(0);
    // A contagem nova vale sobre a data antiga.
    expect(novidadesNaoVistas(vistas(1, '2026-10-20'), lista)).toBe(2);
  });

  it('a lista está da mais recente para a mais antiga, com datas válidas', () => {
    const datas = NOVIDADES.map((n) => n.data);
    expect(datas).toEqual([...datas].sort().reverse());
    for (const data of datas) {
      expect(preferenciasSchema.shape.novidadesVistasEm.safeParse(data).success).toBe(true);
    }
  });
});
