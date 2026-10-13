import { describe, expect, it } from 'vitest';
import { codigoLancamento, lancamentoManualSchema } from './notas';

const CHAVE = '42260979379491002399550010030000011100000014';

const base = {
  numero: 3210455,
  serie: 1,
  emissao: '2026-10-10',
  tipo: 'avaria',
  fornecedorId: 3,
  valorTotal: 3480,
};

describe('lançamento manual', () => {
  it('aceita o mínimo, sem chave e sem itens', () => {
    const dados = lancamentoManualSchema.parse(base);
    expect(dados).toMatchObject({ chave: '', volumes: 0, pesoBruto: 0, itens: [], fotos: [] });
  });

  it('rejeição exige o motivo', () => {
    const r = lancamentoManualSchema.safeParse({ ...base, tipo: 'rejeicao' });
    expect(r.error?.issues[0]).toMatchObject({ path: ['motivo'] });
    expect(
      lancamentoManualSchema.safeParse({ ...base, tipo: 'rejeicao', motivo: 'AVARIA' }).success,
    ).toBe(true);
  });

  it('com a chave, número e série têm de bater', () => {
    const errado = lancamentoManualSchema.safeParse({ ...base, chave: CHAVE });
    expect(errado.error?.issues[0].message).toMatch(/nota 3000001, série 1/);
    const certo = lancamentoManualSchema.parse({
      ...base,
      chave: CHAVE.replace(/(\d{4})/g, '$1 '),
      numero: 3000001,
    });
    expect(certo.chave).toBe(CHAVE);
    expect(
      lancamentoManualSchema.safeParse({ ...base, chave: CHAVE.slice(0, 43) + '9' }).success,
    ).toBe(false);
  });

  it('código do lançamento', () => {
    expect(codigoLancamento(123)).toBe('LAN-000123');
  });
});
