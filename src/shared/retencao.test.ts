import { describe, expect, it } from 'vitest';
import { configuracoesSchema, resolverConfiguracao } from './configuracoes';
import {
  cumpreMinimo,
  descreverPrazo,
  inicioDoPrazo,
  naHoraDaLimpeza,
  proximaLimpeza,
} from './retencao';

describe('prazos de retenção', () => {
  it('compara com o mínimo em unidades diferentes', () => {
    const cincoAnos = { quantidade: 5, unidade: 'anos' } as const;
    expect(cumpreMinimo({ quantidade: 60, unidade: 'meses' }, cincoAnos)).toBe(true);
    expect(cumpreMinimo({ quantidade: 59, unidade: 'meses' }, cincoAnos)).toBe(false);
    expect(cumpreMinimo({ quantidade: 1827, unidade: 'dias' }, cincoAnos)).toBe(true);
    expect(cumpreMinimo({ quantidade: 1800, unidade: 'dias' }, cincoAnos)).toBe(false);
  });

  it('volta o prazo pelo calendário', () => {
    const agora = Date.UTC(2026, 9, 13, 6, 0);
    expect(inicioDoPrazo(agora, { quantidade: 12, unidade: 'meses' }).toISOString()).toBe(
      '2025-10-13T06:00:00.000Z',
    );
    expect(inicioDoPrazo(agora, { quantidade: 30, unidade: 'dias' }).toISOString()).toBe(
      '2026-09-13T06:00:00.000Z',
    );
    // 31/03 menos 1 mês: último dia de fevereiro.
    expect(
      inicioDoPrazo(Date.UTC(2026, 2, 31), { quantidade: 1, unidade: 'meses' }).toISOString(),
    ).toBe('2026-02-28T00:00:00.000Z');
  });

  it('descreve o prazo', () => {
    expect(descreverPrazo({ quantidade: 1, unidade: 'meses' })).toBe('1 mês');
    expect(descreverPrazo({ quantidade: 5, unidade: 'anos' })).toBe('5 anos');
  });

  it('roda a limpeza às 3h de Brasília', () => {
    expect(naHoraDaLimpeza(Date.UTC(2026, 9, 13, 6, 35))).toBe(true);
    expect(naHoraDaLimpeza(Date.UTC(2026, 9, 13, 7, 0))).toBe(false);
    expect(proximaLimpeza(Date.UTC(2026, 9, 13, 2)).toISOString()).toBe('2026-10-13T06:00:00.000Z');
    expect(proximaLimpeza(Date.UTC(2026, 9, 13, 8)).toISOString()).toBe('2026-10-14T06:00:00.000Z');
  });
});

describe('configuração de retenção', () => {
  it('tem os padrões dos requisitos', () => {
    expect(resolverConfiguracao('retencao', undefined)).toEqual({
      fotos: { quantidade: 12, unidade: 'meses' },
      comprovantes: { quantidade: 5, unidade: 'anos' },
      xmls: { quantidade: 5, unidade: 'anos' },
      relatorios: { quantidade: 90, unidade: 'dias' },
      acessos: { quantidade: 12, unidade: 'meses' },
      lixeira: { quantidade: 30, unidade: 'dias' },
      webhooksEntregas: { quantidade: 90, unidade: 'dias' },
      notificacoes: { quantidade: 90, unidade: 'dias' },
      alertasEnvios: { quantidade: 12, unidade: 'meses' },
      arquivosNaoLancadosDias: 2,
      xmlsNaoLancadosDias: 2,
    });
  });

  it('não deixa salvar abaixo do mínimo legal', () => {
    const r = configuracoesSchema.retencao.safeParse({
      xmls: { quantidade: 4, unidade: 'anos' },
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe('XMLs das notas: o mínimo legal é 5 anos.');

    const acessos = configuracoesSchema.retencao.safeParse({
      acessos: { quantidade: 150, unidade: 'dias' },
    });
    expect(acessos.error?.issues[0].message).toBe('Registros de acesso: o mínimo legal é 6 meses.');

    expect(
      configuracoesSchema.retencao.safeParse({ fotos: { quantidade: 3, unidade: 'dias' } }).success,
    ).toBe(true);
  });
});
