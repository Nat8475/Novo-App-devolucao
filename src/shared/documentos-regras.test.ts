import { describe, expect, it } from 'vitest';
import { resolverConfiguracao } from './configuracoes';
import { enderecoDocumento, type PedidoDocumento } from './documentos';
import {
  emPaginas,
  formatarData,
  lerPedidoDocumento,
  linhasProtocolo,
  localEDataPorExtenso,
  marcaDaFicha,
  moduloEmMm,
  volumesDaNota,
} from './documentos-regras';

function idaEVolta(pedido: PedidoDocumento) {
  const [caminho, busca] = enderecoDocumento(pedido).split('?');
  return lerPedidoDocumento(caminho.replace('/imprimir/', ''), new URLSearchParams(busca));
}

describe('lerPedidoDocumento', () => {
  it('lê de volta o endereço de cada documento', () => {
    const pedidos: PedidoDocumento[] = [
      { documento: 'comunicado', transferencia: 12 },
      { documento: 'carga-transferencia', transferencia: 3 },
      { documento: 'carga-venda', venda: 7 },
      { documento: 'protocolo', transferencias: [1, 2, 3] },
      { documento: 'ficha-002', notas: [5] },
      { documento: 'relacao-notas', notas: [5, 6] },
      { documento: 'etiquetas', notas: [5, 6], modelo: 'nf' },
    ];
    for (const pedido of pedidos) expect(idaEVolta(pedido)).toEqual(pedido);
  });

  it('recusa documento desconhecido, ids inválidos e etiqueta sem modelo', () => {
    expect(lerPedidoDocumento('outro', new URLSearchParams('notas=1'))).toBeNull();
    expect(lerPedidoDocumento('ficha-002', new URLSearchParams('notas=1,abc'))).toBeNull();
    expect(lerPedidoDocumento('ficha-002', new URLSearchParams(''))).toBeNull();
    expect(lerPedidoDocumento('etiquetas', new URLSearchParams('notas=1'))).toBeNull();
  });

  it('tira ids repetidos', () => {
    expect(lerPedidoDocumento('ficha-002', new URLSearchParams('notas=4,4,5'))).toEqual({
      documento: 'ficha-002',
      notas: [4, 5],
    });
  });
});

describe('datas', () => {
  it('local e data por extenso no fuso de Brasília, mês em maiúsculas', () => {
    // 07/10/2026 01:00 UTC ainda é 06/10 em Brasília.
    expect(localEDataPorExtenso('Barra Velha', Date.UTC(2026, 9, 7, 1))).toBe(
      'Barra Velha, 06 de OUTUBRO de 2026',
    );
    expect(formatarData(Date.UTC(2026, 9, 10, 15))).toBe('10/10/2026');
  });
});

describe('linhasProtocolo', () => {
  it('junta o mesmo veículo numa linha e cada fornecedor com as suas NFDs', () => {
    const linhas = linhasProtocolo([
      {
        frota: ['2856', '1365'],
        motorista: 'Carlos Eduardo',
        fornecedor: 'Metalúrgica Serra Leste',
        nfds: [3204126, 3210455],
      },
      {
        frota: ['2856', '1365'],
        motorista: 'carlos eduardo',
        fornecedor: 'Fiação Itajaí',
        nfds: [3191402],
      },
      {
        frota: ['2856', '1365'],
        motorista: 'Carlos Eduardo',
        fornecedor: 'Metalúrgica Serra Leste',
        nfds: [3186117],
      },
      {
        frota: ['3012', '1402'],
        motorista: 'Rogério Alves',
        fornecedor: 'Cerâmica Alto Vale',
        nfds: [3195530],
      },
    ]);
    expect(linhas).toEqual([
      {
        frota: '2856/1365',
        motorista: 'CARLOS EDUARDO',
        clientes: ['METALÚRGICA SERRA LESTE: 3204126, 3210455, 3186117', 'FIAÇÃO ITAJAÍ: 3191402'],
      },
      { frota: '3012/1402', motorista: 'ROGÉRIO ALVES', clientes: ['CERÂMICA ALTO VALE: 3195530'] },
    ]);
  });
});

describe('etiquetas', () => {
  it('uma etiqueta de caixa por volume; sem volumes, uma', () => {
    expect(volumesDaNota(3)).toEqual([
      { volume: 1, total: 3 },
      { volume: 2, total: 3 },
      { volume: 3, total: 3 },
    ]);
    expect(volumesDaNota(0)).toEqual([{ volume: 1, total: 1 }]);
  });

  it('folhas A4 de 10', () => {
    expect(emPaginas([...Array(23).keys()], 10).map((p) => p.length)).toEqual([10, 10, 3]);
  });

  it('módulo das barras em pontos inteiros da impressora', () => {
    const ponto203 = 25.4 / 203;
    // 90 módulos em 50 mm a 203 dpi: 50 / (90 × 0,125) = 4,4 → 4 pontos.
    expect(moduloEmMm(90, 50, 203)).toBeCloseTo(4 * ponto203);
    expect(moduloEmMm(1000, 10, 300)).toBeCloseTo(25.4 / 300);
  });

  it('configuração padrão: Zebra 100 × 50 mm a 203 dpi', () => {
    const config = resolverConfiguracao('documentos', undefined);
    expect(config.etiquetas).toMatchObject({
      formato: 'zebra',
      larguraMm: 100,
      alturaMm: 50,
      dpi: 203,
    });
    expect(config.comunicado.timbrado).toBeNull();
    expect(
      resolverConfiguracao('documentos', { comunicado: { timbrado: '../segredo.png' } }).comunicado
        .timbrado,
    ).toBeNull();
  });
});

describe('marcaDaFicha', () => {
  it('Venda quando a nota saiu por venda; senão Devolução', () => {
    expect(marcaDaFicha({ status: 'pendente', vendaId: null })).toBe('devolucao');
    expect(marcaDaFicha({ status: 'venda', vendaId: 3 })).toBe('venda');
  });
});
