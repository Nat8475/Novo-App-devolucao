import { describe, expect, it } from 'vitest';
import {
  alertasSchema,
  fornecedorNaVez,
  horarioDeHoje,
  naJanelaDoHorario,
  periodoDoAlerta,
  periodoNaHora,
  resumoAgenda,
  semanaIso,
} from './alertas-config';

/** Momento em Brasília (UTC−3). */
const br = (data: string) => Date.parse(`${data}-03:00`);

describe('alertas por tipo', () => {
  it('preenche os padrões e recusa variável desconhecida', () => {
    const config = alertasSchema.parse({});
    expect(config['nota-parada'].ligado).toBe(true);
    expect(config['nota-parada'].destinatarios).toEqual([]);
    expect(config['cadastro-incompleto'].horario).toBe('09:00');
    expect(config.notificacoes.prazoVencendoDias).toBe(3);
    const ruim = alertasSchema.safeParse({
      'nota-parada': { modelo: { assunto: 'Notas {fornecedor}' } },
    });
    expect(ruim.success).toBe(false);
  });

  it('semana ISO e períodos em Brasília', () => {
    expect(semanaIso(new Date('2026-10-19T12:00:00Z'))).toBe('2026-W43');
    expect(semanaIso(new Date('2027-01-01T12:00:00Z'))).toBe('2026-W53');
    expect(semanaIso(new Date('2026-01-01T12:00:00Z'))).toBe('2026-W01');
    // 23h de Brasília ainda é o dia 19 (já é 20 em UTC).
    expect(periodoDoAlerta('diario', br('2026-10-19T23:30:00'))).toBe('2026-10-19');
    expect(periodoDoAlerta('mensal', br('2026-10-31T23:30:00'))).toBe('2026-10');
  });

  it('chega na hora no dia e horário marcados e vale até o fim do período', () => {
    const diario = { frequencia: 'diario' as const, diaSemana: 1, diaMes: 1, horario: '08:00' };
    expect(periodoNaHora(diario, br('2026-10-19T07:55:00'))).toBeNull();
    expect(periodoNaHora(diario, br('2026-10-19T08:00:00'))).toBe('2026-10-19');
    expect(periodoNaHora(diario, br('2026-10-19T15:00:00'))).toBe('2026-10-19');

    // Segunda-feira (19/10/2026) às 07:30.
    const semanal = { ...diario, frequencia: 'semanal' as const, horario: '07:30' };
    expect(periodoNaHora(semanal, br('2026-10-19T07:00:00'))).toBeNull();
    expect(periodoNaHora(semanal, br('2026-10-19T07:30:00'))).toBe('2026-W43');
    expect(periodoNaHora(semanal, br('2026-10-22T03:00:00'))).toBe('2026-W43');
    // Domingo é o último dia da semana ISO.
    const domingo = { ...semanal, diaSemana: 0 };
    expect(periodoNaHora(domingo, br('2026-10-24T10:00:00'))).toBeNull();
    expect(periodoNaHora(domingo, br('2026-10-25T10:00:00'))).toBe('2026-W43');

    const mensal = { ...diario, frequencia: 'mensal' as const, diaMes: 5 };
    expect(periodoNaHora(mensal, br('2026-10-04T10:00:00'))).toBeNull();
    expect(periodoNaHora(mensal, br('2026-10-05T08:00:00'))).toBe('2026-10');
    expect(periodoNaHora(mensal, br('2026-10-20T08:00:00'))).toBe('2026-10');
  });

  it('janela de 5 minutos e horário de hoje', () => {
    expect(naJanelaDoHorario('08:00', br('2026-10-19T08:00:00'))).toBe(true);
    expect(naJanelaDoHorario('08:03', br('2026-10-19T08:05:00'))).toBe(true);
    expect(naJanelaDoHorario('08:00', br('2026-10-19T08:05:00'))).toBe(false);
    expect(horarioDeHoje('18:00', br('2026-10-19T23:30:00'))).toBe(br('2026-10-19T18:00:00'));
  });

  it('frequência de cada fornecedor na nota parada', () => {
    const agora = br('2026-10-21T08:00:00');
    expect(fornecedorNaVez('diario', [br('2026-10-20T08:00:00')], agora)).toBe(true);
    expect(fornecedorNaVez('semanal', [br('2026-10-19T08:00:00')], agora)).toBe(false);
    expect(fornecedorNaVez('semanal', [br('2026-10-16T08:00:00')], agora)).toBe(true);
    expect(fornecedorNaVez('mensal', [br('2026-10-01T08:00:00')], agora)).toBe(false);
    expect(fornecedorNaVez('mensal', [br('2026-09-30T08:00:00')], agora)).toBe(true);
  });

  it('resumo da agenda na lista de tipos', () => {
    const a = { frequencia: 'semanal' as const, diaSemana: 1, diaMes: 1, horario: '07:30' };
    expect(resumoAgenda('transferencia-vencida', a)).toBe('Segunda · 07:30');
    expect(resumoAgenda('falhas-sistema', a)).toBe('Na hora');
    expect(resumoAgenda('cadastro-incompleto', { ...a, frequencia: 'mensal' })).toBe(
      'Dia 1 · 07:30',
    );
  });
});
