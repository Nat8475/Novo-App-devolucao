import { describe, expect, it } from 'vitest';
import { diasParaExpirar, estadoDoLink, expiracaoDoLink, precisaLembrete } from './filial';

const DIA = 86_400_000;
const base = {
  expiraEm: 10 * DIA,
  revogadoEm: null,
  statusTransferencia: 'em-transferencia' as const,
  transferenciaExcluida: false,
  confirmacao: null,
};

describe('estadoDoLink', () => {
  it('ativo dentro da validade', () => {
    expect(estadoDoLink(base, 5 * DIA)).toBe('ativo');
  });
  it('expirado depois da validade', () => {
    expect(estadoDoLink(base, 10 * DIA)).toBe('expirado');
  });
  it('revogado, cancelada ou excluída', () => {
    expect(estadoDoLink({ ...base, revogadoEm: 1 }, 0)).toBe('revogado');
    expect(estadoDoLink({ ...base, statusTransferencia: 'cancelada' }, 0)).toBe('revogado');
    expect(estadoDoLink({ ...base, transferenciaExcluida: true }, 0)).toBe('revogado');
  });
  it('confirmado vence os outros estados; recusada volta a aceitar', () => {
    expect(estadoDoLink({ ...base, confirmacao: 'aguardando', revogadoEm: 1 }, 99 * DIA)).toBe(
      'confirmado',
    );
    expect(estadoDoLink({ ...base, statusTransferencia: 'concluida' }, 0)).toBe('confirmado');
    expect(estadoDoLink({ ...base, confirmacao: 'recusada' }, 0)).toBe('ativo');
  });
});

describe('validade', () => {
  it('conta os dias da criação', () => {
    expect(expiracaoDoLink(0, 7)).toBe(7 * DIA);
    expect(diasParaExpirar(7 * DIA, DIA + 1)).toBe(6);
    expect(diasParaExpirar(DIA, 2 * DIA)).toBe(0);
  });
});

describe('precisaLembrete', () => {
  const config = { lembreteDiasDepois: 2, repetirLembreteDias: 0 };
  it('só depois dos dias da data agendada', () => {
    expect(precisaLembrete({ agendadaPara: 0, lembreteEm: null }, config, DIA)).toBe(false);
    expect(precisaLembrete({ agendadaPara: 0, lembreteEm: null }, config, 2 * DIA)).toBe(true);
  });
  it('sem lembrete quando 0; sem repetir, lembra uma vez', () => {
    expect(
      precisaLembrete(
        { agendadaPara: 0, lembreteEm: null },
        { ...config, lembreteDiasDepois: 0 },
        9 * DIA,
      ),
    ).toBe(false);
    expect(precisaLembrete({ agendadaPara: 0, lembreteEm: 2 * DIA }, config, 9 * DIA)).toBe(false);
  });
  it('repete a cada N dias', () => {
    const repetir = { ...config, repetirLembreteDias: 3 };
    expect(precisaLembrete({ agendadaPara: 0, lembreteEm: 2 * DIA }, repetir, 4 * DIA)).toBe(false);
    expect(precisaLembrete({ agendadaPara: 0, lembreteEm: 2 * DIA }, repetir, 5 * DIA)).toBe(true);
  });
});
