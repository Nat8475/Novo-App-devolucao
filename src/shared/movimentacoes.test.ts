import { describe, expect, it } from 'vitest';
import {
  dataVendaValida,
  detalheLocalizada,
  podeLocalizar,
  podeReabrir,
  podeVender,
  reaberturaSchema,
  vendaSchema,
} from './movimentacoes';

describe('movimentações', () => {
  it('situações que permitem cada ação', () => {
    expect(podeVender({ status: 'pendente' })).toBe(true);
    expect(podeVender({ status: 'em-transferencia' })).toBe(false);
    expect(podeReabrir({ status: 'devolvido' })).toBe(true);
    expect(podeReabrir({ status: 'venda' })).toBe(true);
    expect(podeReabrir({ status: 'arquivada' })).toBe(false);
    expect(podeLocalizar({ status: 'arquivada', tipo: 'falta' })).toBe(true);
    expect(podeLocalizar({ status: 'arquivada', tipo: 'avaria' })).toBe(false);
  });

  it('valida a venda e tira ids repetidos', () => {
    const r = vendaSchema.parse({
      notas: [3, 3, 4],
      motivo: 'Não compensa devolver',
      valorCentavos: 100,
      data: '2026-10-10',
      numeroDocumento: ' NF 1 ',
    });
    expect(r).toMatchObject({ notas: [3, 4], numeroDocumento: 'NF 1', observacoes: '' });
    expect(vendaSchema.safeParse({ ...r, notas: [] }).success).toBe(false);
    expect(reaberturaSchema.safeParse({ notas: [1], motivo: 'oi' }).success).toBe(false);
  });

  it('data da venda e frase do histórico', () => {
    expect(dataVendaValida('2026-10-10', '2026-10-10')).toBe(true);
    expect(dataVendaValida('2026-10-11', '2026-10-10')).toBe(false);
    expect(detalheLocalizada({ ondeEstava: 'Doca 3', caixas: 1 })).toBe(
      'estava em: Doca 3 · 1 caixa',
    );
    expect(detalheLocalizada({ ondeEstava: 'Doca 3', caixas: null })).toBe('estava em: Doca 3');
  });
});
