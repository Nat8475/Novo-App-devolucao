import { describe, expect, it } from 'vitest';
import {
  inicioDoDia,
  inicioDoMes,
  INTERVALO_ABERTURA_TV,
  modoTvSchema,
  registrarAbertura,
  variacao,
} from './modo-tv';

describe('modo TV', () => {
  it('preenche os padrões e recusa configuração inválida', () => {
    expect(modoTvSchema.parse({})).toMatchObject({ trocarSegundos: 20, atualizarMinutos: 2 });
    expect(modoTvSchema.safeParse({ paineis: [] }).success).toBe(false);
    expect(modoTvSchema.safeParse({ paineis: ['mes', 'mes'] }).success).toBe(false);
    expect(modoTvSchema.safeParse({ trocarSegundos: 2 }).success).toBe(false);
  });

  it('registra a abertura no máximo uma vez no intervalo', () => {
    expect(registrarAbertura(null, 1000)).toBe(true);
    expect(registrarAbertura(1000, 1000 + INTERVALO_ABERTURA_TV - 1)).toBe(false);
    expect(registrarAbertura(1000, 1000 + INTERVALO_ABERTURA_TV)).toBe(true);
  });

  it('calcula o início do dia e do mês em Brasília', () => {
    // 1º/11 às 01:00 em Brasília = 04:00 UTC.
    const agora = Date.parse('2026-11-01T04:00:00Z');
    expect(new Date(inicioDoDia(agora)).toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(new Date(inicioDoMes(agora)).toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(new Date(inicioDoMes(agora, -11)).toISOString()).toBe('2025-12-01T03:00:00.000Z');
    // 1º/11 às 02:00 UTC ainda é 31/10 em Brasília.
    const antes = Date.parse('2026-11-01T02:00:00Z');
    expect(new Date(inicioDoMes(antes)).toISOString()).toBe('2026-10-01T03:00:00.000Z');
  });

  it('calcula a variação', () => {
    expect(variacao(110, 100)).toBeCloseTo(10);
    expect(variacao(5, 0)).toBeNull();
  });
});
