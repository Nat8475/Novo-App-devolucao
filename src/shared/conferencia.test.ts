import { describe, expect, it } from 'vitest';
import {
  calcularConferencia,
  decodificarSgtin96,
  fraseDivergencia,
  interpretarCodigo,
  normalizarGtin,
  resolverLeitura,
  type ItemEsperado,
  type LeituraContada,
} from './conferencia';

describe('códigos da etiqueta sorter', () => {
  it('decodifica o QR SGTIN-96 do exemplo (GTIN + série 2942)', () => {
    expect(decodificarSgtin96('305B03234784464000000B7E')).toEqual({
      gtin: '17896459704572',
      serie: '2942',
    });
  });

  it('recusa hexadecimal que não é SGTIN-96', () => {
    expect(decodificarSgtin96('315B03234784464000000B7E')).toBeNull();
    expect(decodificarSgtin96('305B0323478446')).toBeNull();
    expect(decodificarSgtin96('ZZ5B03234784464000000B7E')).toBeNull();
  });

  it('aceita o GTIN-14 do código de barras e confere o dígito', () => {
    expect(normalizarGtin('17896459704572')).toBe('17896459704572');
    expect(normalizarGtin('17896459704573')).toBeNull();
    expect(normalizarGtin('7896459704575')).toBe('07896459704575');
  });

  it('interpreta QR, código de barras e GS1-128 com (01)', () => {
    expect(interpretarCodigo(' 305b03234784464000000b7e ')).toEqual({
      gtin: '17896459704572',
      serie: '2942',
    });
    expect(interpretarCodigo('17896459704572')).toEqual({ gtin: '17896459704572', serie: null });
    expect(interpretarCodigo('0117896459704572')).toEqual({
      gtin: '17896459704572',
      serie: null,
    });
    expect(interpretarCodigo('TR-000124')).toBeNull();
  });
});

const itens: ItemEsperado[] = [
  { notaId: 1, numeroNota: 3202880, codigo: '445612-1', descricao: 'Escorredor', quantidade: 72 },
  {
    notaId: 1,
    numeroNota: 3202880,
    codigo: '445613-1',
    descricao: 'Porta-talheres',
    quantidade: 72,
  },
  { notaId: 2, numeroNota: 3191402, codigo: '445612-1', descricao: 'Escorredor', quantidade: 6 },
];
const catalogo = [{ gtin: '17896459704572', produtoId: 10, codigo: '445612-1', pecasPorCaixa: 6 }];

describe('resolverLeitura', () => {
  it('conta a caixa conhecida com as peças por caixa', () => {
    expect(resolverLeitura({ gtin: '17896459704572', serie: '1' }, catalogo, itens, [])).toEqual({
      situacao: 'contada',
      produtoId: 10,
      codigoItem: '445612-1',
      notaId: 1,
      pecas: 6,
    });
  });

  it('avisa a mesma caixa (mesmo QR) e não conta de novo', () => {
    const anteriores = [{ gtin: '17896459704572', serie: '1', repetida: false, manual: false }];
    expect(
      resolverLeitura({ gtin: '17896459704572', serie: '1' }, catalogo, itens, anteriores).situacao,
    ).toBe('repetida');
    // Código de barras não identifica a caixa: conta sempre.
    expect(
      resolverLeitura({ gtin: '17896459704572', serie: null }, catalogo, itens, anteriores)
        .situacao,
    ).toBe('contada');
  });

  it('GTIN fora do catálogo é desconhecido', () => {
    expect(
      resolverLeitura({ gtin: '17896459704589', serie: '1' }, catalogo, itens, []).situacao,
    ).toBe('desconhecida');
  });
});

describe('calcularConferencia', () => {
  const caixa = (
    codigoItem: string | null,
    pecas: number,
    extra: Partial<LeituraContada> = {},
  ) => ({
    gtin: '17896459704572',
    serie: null,
    codigoItem,
    pecas,
    manual: false,
    repetida: false,
    ...extra,
  });

  it('soma as NFDs por código e mostra falta, sobra e manuais', () => {
    const leituras = [
      ...Array.from({ length: 12 }, () => caixa('445612-1', 6)),
      caixa('445612-1', 6, { repetida: true }),
      caixa('445613-1', 80, { manual: true, gtin: null }),
    ];
    const r = calcularConferencia(itens, leituras, new Map([['445612-1', 6]]));
    const escorredor = r.linhas.find((l) => l.codigo === '445612-1')!;
    expect(escorredor).toMatchObject({
      esperado: 78,
      conferido: 72,
      caixas: 12,
      caixasEsperadas: 13,
      diferenca: -6,
      notas: [
        { id: 1, numero: 3202880 },
        { id: 2, numero: 3191402 },
      ],
    });
    expect(r).toMatchObject({
      caixasLidas: 12,
      repetidas: 1,
      pecasManuais: 80,
      falta: 6,
      sobra: 8,
      itensComFalta: 1,
      itensComSobra: 1,
      divergente: true,
    });
    expect(fraseDivergencia(r)).toBe('Faltam 6 peças em 1 item; Sobram 8 peças em 1 item');
  });

  it('GTIN desconhecido deixa divergente; tudo certo não', () => {
    const r = calcularConferencia(itens.slice(1, 2), [caixa(null, 0)]);
    expect(r.gtinsDesconhecidos).toEqual(['17896459704572']);
    expect(r.divergente).toBe(true);

    const ok = calcularConferencia(itens.slice(1, 2), [caixa('445613-1', 72)]);
    expect(ok.divergente).toBe(false);
    expect(fraseDivergencia(ok)).toBe('Tudo confere com as NFDs');
  });
});
