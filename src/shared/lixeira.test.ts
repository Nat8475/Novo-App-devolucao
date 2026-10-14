import { describe, expect, it } from 'vitest';
import {
  diasParaApagar,
  excluirNotasSchema,
  fimDaLixeira,
  notaPodeSerExcluida,
  textoDiasParaApagar,
  transferenciaPodeSerExcluida,
} from './lixeira';

const DIA = 86_400_000;

describe('lixeira', () => {
  it('conta os dias até apagar de vez', () => {
    const excluido = Date.UTC(2026, 9, 9, 15, 22);
    const prazo = { quantidade: 30, unidade: 'dias' } as const;
    expect(diasParaApagar(excluido, prazo, excluido)).toBe(30);
    expect(diasParaApagar(excluido, prazo, excluido + DIA)).toBe(29);
    expect(diasParaApagar(excluido, prazo, excluido + 29.5 * DIA)).toBe(1);
    expect(diasParaApagar(excluido, prazo, excluido + 40 * DIA)).toBe(0);
  });

  it('meses pelo calendário (31/01 + 1 mês = fim de fevereiro)', () => {
    const fim = fimDaLixeira(Date.UTC(2026, 0, 31), { quantidade: 1, unidade: 'meses' });
    expect(new Date(fim).toISOString().slice(0, 10)).toBe('2026-02-28');
  });

  it('texto do prazo', () => {
    expect(textoDiasParaApagar(0)).toBe('hoje');
    expect(textoDiasParaApagar(1)).toBe('1 dia');
    expect(textoDiasParaApagar(29)).toBe('29 dias');
  });

  it('o que pode ir para a lixeira', () => {
    expect(notaPodeSerExcluida('pendente')).toBe(true);
    expect(notaPodeSerExcluida('arquivada')).toBe(true);
    expect(notaPodeSerExcluida('em-transferencia')).toBe(false);
    expect(notaPodeSerExcluida('devolvido')).toBe(false);
    expect(notaPodeSerExcluida('venda')).toBe(false);
    expect(transferenciaPodeSerExcluida('em-transferencia')).toBe(true);
    expect(transferenciaPodeSerExcluida('cancelada')).toBe(true);
    expect(transferenciaPodeSerExcluida('concluida')).toBe(false);
  });

  it('exige o motivo', () => {
    const r = excluirNotasSchema.safeParse({ ids: [1], motivo: '  ' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('Diga o motivo da exclusão.');
  });
});
