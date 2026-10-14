import { describe, expect, it } from 'vitest';
import { gravarFila, juntarLeituras, lerFila, type LeituraNaFila } from './fila-leituras';

const catalogo = [{ gtin: '17896459704572', produtoId: 1, codigo: '445612-1', pecasPorCaixa: 6 }];
const itens = [
  { notaId: 1, numeroNota: 10, codigo: '445612-1', descricao: 'Escorredor', quantidade: 12 },
];
const naFila = (idCliente: string, codigo: string): LeituraNaFila => ({
  idCliente,
  codigo,
  lidaEm: 1,
  manual: false,
  codigoItem: null,
  pecas: null,
  motivo: '',
});

describe('fila de leituras', () => {
  it('resolve as leituras do aparelho com o catálogo e marca a caixa repetida', () => {
    const doServidor = [
      {
        idCliente: 'a',
        lidaEm: 0,
        gtin: '17896459704572',
        serie: '2942',
        codigoItem: '445612-1',
        pecas: 6,
        manual: false,
        repetida: false,
      },
    ];
    const todas = juntarLeituras(
      doServidor,
      [
        naFila('a', '305B03234784464000000B7E'),
        naFila('b', '305B03234784464000000B7E'),
        naFila('c', '305B03234784464000000B7F'),
      ],
      catalogo,
      itens,
    );
    expect(todas.map((l) => [l.idCliente, l.situacao, l.enviada])).toEqual([
      ['a', 'contada', true],
      ['b', 'repetida', false],
      ['c', 'contada', false],
    ]);
  });

  it('guarda e lê a fila (na memória quando não há armazenamento)', () => {
    gravarFila(1, 7, [naFila('x', '17896459704572')]);
    expect(lerFila(1, 7).map((l) => l.idCliente)).toEqual(['x']);
    // Outro usuário no mesmo aparelho não vê (nem envia) a fila.
    expect(lerFila(2, 7)).toEqual([]);
    gravarFila(1, 7, []);
    expect(lerFila(1, 7)).toEqual([]);
  });
});
