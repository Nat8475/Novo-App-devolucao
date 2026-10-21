import { describe, expect, it } from 'vitest';
import {
  inicioDaSemana,
  semanasSeguidas,
  BLOCOS_DASHBOARD,
  blocosDoUsuario,
  faixaArmazenagem,
  filtrosDashboardSchema,
  intervaloDoPeriodo,
  linkNotas,
  mesesAte,
  periodoDoUsuario,
  preferenciaDosBlocos,
  variacaoPercentual,
} from './dashboard';
import { avaliarMeta, descreverMeta, faltaPouco, metasSchema } from './metas';

// 10/10/2026 09:40 em Brasília.
const AGORA = Date.parse('2026-10-10T12:40:00Z');

describe('blocos do usuário', () => {
  it('sem preferência, vale o padrão', () => {
    const blocos = blocosDoUsuario(null);
    expect(blocos.map((b) => b.id)).toEqual(BLOCOS_DASHBOARD.map((b) => b.id));
    expect(blocos.find((b) => b.id === 'falhas')?.ligado).toBe(false);
  });

  it('ligados na ordem escolhida; desconhecidos ignorados; o resto desligado', () => {
    const blocos = blocosDoUsuario(['metas', 'nao-existe', 'pendentes', 'metas']);
    expect(blocos.slice(0, 2)).toEqual([
      { id: 'metas', ligado: true },
      { id: 'pendentes', ligado: true },
    ]);
    expect(blocos.slice(2).every((b) => !b.ligado)).toBe(true);
    expect(blocos).toHaveLength(BLOCOS_DASHBOARD.length);
  });

  it('gravar igual ao padrão volta a null', () => {
    expect(preferenciaDosBlocos(blocosDoUsuario(null))).toBeNull();
    expect(preferenciaDosBlocos(blocosDoUsuario(['metas']))).toEqual(['metas']);
  });

  it('período desconhecido vira o padrão', () => {
    expect(periodoDoUsuario('xyz')).toBe('mes-atual');
    expect(periodoDoUsuario('7-dias')).toBe('7-dias');
  });
});

describe('períodos', () => {
  it('mês atual × mês anterior inteiro, em Brasília', () => {
    const i = intervaloDoPeriodo('mes-atual', AGORA);
    expect(new Date(i.inicio).toISOString()).toBe('2026-10-01T03:00:00.000Z');
    expect(new Date(i.fim).toISOString()).toBe('2026-10-11T03:00:00.000Z');
    expect(new Date(i.anteriorInicio).toISOString()).toBe('2026-09-01T03:00:00.000Z');
    expect(i.rotulo).toBe('outubro de 2026');
    expect(i.rotuloAnterior).toBe('setembro');
  });

  it('mês anterior em janeiro cai no ano anterior', () => {
    const i = intervaloDoPeriodo('mes-anterior', Date.parse('2026-01-15T12:00:00Z'));
    expect(i.rotulo).toBe('dezembro de 2025');
  });

  it('hoje × ontem; 7 dias × os 7 anteriores', () => {
    const hoje = intervaloDoPeriodo('hoje', AGORA);
    expect(hoje.fim - hoje.inicio).toBe(86_400_000);
    const sete = intervaloDoPeriodo('7-dias', AGORA);
    expect(sete.anteriorFim).toBe(sete.inicio);
  });

  it('12 meses até o atual', () => {
    const meses = mesesAte(AGORA);
    expect(meses).toHaveLength(12);
    expect(meses[0].rotulo).toBe('nov');
    expect(meses[11].rotulo).toBe('out');
  });
});

describe('regras', () => {
  it('filtros inválidos são ignorados', () => {
    expect(filtrosDashboardSchema.parse({ visao: 'x', raiz: '12', tipo: 'avaria' })).toEqual({
      visao: 'situacao',
      tipo: 'avaria',
    });
  });

  it('link para a lista filtrada', () => {
    expect(linkNotas({ tipo: 'avaria', fornecedorId: 3 }, { aba: 'paradas' })).toBe(
      '/notas?aba=paradas&tipo=avaria&fornecedorId=3',
    );
    expect(linkNotas({})).toBe('/notas');
  });

  it('variação, faixas', () => {
    expect(variacaoPercentual(110, 100)).toBeCloseTo(10);
    expect(variacaoPercentual(5, 0)).toBeNull();
    expect([0, 7, 8, 15, 16, 30, 31].map(faixaArmazenagem)).toEqual([
      '0-7',
      '0-7',
      '8-15',
      '8-15',
      '16-30',
      '16-30',
      '30+',
    ]);
  });
});

describe('metas', () => {
  it('padrões e validação', () => {
    const padrao = metasSchema.parse({});
    expect(padrao.metas.length).toBeGreaterThan(0);
    expect(padrao.prazoVencendoDias).toBe(3);
    expect(padrao.prazoCumpridoMinimo).toBe(80);
    expect(metasSchema.safeParse({ prazoCumpridoMinimo: 101 }).success).toBe(false);
    expect(metasSchema.safeParse({ prazoCumpridoMinimo: -1 }).success).toBe(false);
    expect(padrao.faltaPoucoPercentual).toBe(30);
    expect(metasSchema.safeParse({ faltaPoucoPercentual: 0 }).success).toBe(false);
    expect(padrao.conquistas['mesmo-dia'].valor).toBe(95);
    const repetida = metasSchema.safeParse({
      metas: [
        { indicador: 'pendentes', comparacao: 'max', valor: 1, ligada: true },
        { indicador: 'pendentes', comparacao: 'max', valor: 2, ligada: true },
      ],
    });
    expect(repetida.success).toBe(false);
    const pct = metasSchema.safeParse({
      metas: [{ indicador: 'conferidas', comparacao: 'min', valor: 120, ligada: true }],
    });
    expect(pct.success).toBe(false);
  });

  it('verde ou vermelho, com a barra', () => {
    const verde = avaliarMeta({ comparacao: 'max', valor: 20 }, 18.4);
    expect(verde.cumprida).toBe(true);
    expect(verde.progresso).toBeCloseTo(0.92);
    expect(avaliarMeta({ comparacao: 'max', valor: 100 }, 128)).toEqual({
      cumprida: false,
      progresso: 1,
    });
    expect(avaliarMeta({ comparacao: 'min', valor: 80 }, 40)).toEqual({
      cumprida: false,
      progresso: 0.5,
    });
    expect(avaliarMeta({ comparacao: 'min', valor: 80 }, null).cumprida).toBeNull();
  });

  it('texto da meta', () => {
    expect(descreverMeta({ indicador: 'tempo-medio', comparacao: 'max', valor: 20 }, 18.4)).toBe(
      '18,4 de ≤ 20 dias',
    );
    expect(descreverMeta({ indicador: 'conferidas', comparacao: 'min', valor: 80 }, 86)).toBe(
      '86% de ≥ 80%',
    );
  });
});

describe('falta pouco', () => {
  it('meta fora a até N% do alvo (rodada 7)', () => {
    const max = { comparacao: 'max' as const, valor: 100 };
    expect(faltaPouco(max, 128, 30)).toBe(true);
    expect(faltaPouco(max, 130, 30)).toBe(true);
    expect(faltaPouco(max, 131, 30)).toBe(false);
    expect(faltaPouco({ comparacao: 'max', valor: 10 }, 17, 30)).toBe(false);
    const min = { comparacao: 'min' as const, valor: 80 };
    expect(faltaPouco(min, 60, 30)).toBe(true);
    expect(faltaPouco(min, 50, 30)).toBe(false);
  });

  it('meta cumprida ou sem valor não é "falta pouco"', () => {
    expect(faltaPouco({ comparacao: 'max', valor: 100 }, 90, 30)).toBe(false);
    expect(faltaPouco({ comparacao: 'min', valor: 80 }, null, 30)).toBe(false);
  });
});

describe('semanas seguidas', () => {
  const FUSO = 3 * 3_600_000;
  /** Meia-noite de Brasília de uma data (mês de 1 a 12). */
  const dia = (a: number, m: number, d: number) => Date.UTC(a, m - 1, d) + FUSO;
  const semanas = (...lista: [number, boolean][]) => new Map(lista);

  it('a semana começa na segunda-feira de Brasília', () => {
    // Quarta, 21/10/2026, 23h de Brasília (já é quinta em UTC).
    expect(inicioDaSemana(dia(2026, 10, 21) + 23 * 3_600_000)).toBe(dia(2026, 10, 19));
    expect(inicioDaSemana(dia(2026, 10, 19))).toBe(dia(2026, 10, 19));
    expect(inicioDaSemana(dia(2026, 10, 19) - 1)).toBe(dia(2026, 10, 12));
  });

  it('conta as semanas cumpridas até a atual', () => {
    const agora = dia(2026, 10, 21);
    const s = semanas(
      [dia(2026, 10, 19), true],
      [dia(2026, 10, 12), true],
      [dia(2026, 10, 5), true],
    );
    expect(semanasSeguidas(s, agora)).toBe(3);
    expect(semanasSeguidas(new Map(), agora)).toBe(0);
  });

  it('para na semana não cumprida', () => {
    const agora = dia(2026, 10, 21);
    const s = semanas(
      [dia(2026, 10, 19), true],
      [dia(2026, 10, 12), true],
      [dia(2026, 10, 5), false],
      [dia(2026, 9, 28), true],
    );
    expect(semanasSeguidas(s, agora)).toBe(2);
  });

  it('semana passada sem transferência quebra a sequência', () => {
    const agora = dia(2026, 10, 21);
    const s = semanas(
      [dia(2026, 10, 19), true],
      // 12/10: sem transferência
      [dia(2026, 10, 5), true],
      [dia(2026, 9, 28), true],
    );
    expect(semanasSeguidas(s, agora)).toBe(1);
  });

  it('a semana atual em andamento não quebra a sequência', () => {
    const agora = dia(2026, 10, 21);
    const s = semanas([dia(2026, 10, 19), false], [dia(2026, 10, 12), true]);
    expect(semanasSeguidas(s, agora)).toBe(1);
    // Semana atual ainda sem transferência também não zera.
    expect(
      semanasSeguidas(semanas([dia(2026, 10, 12), true], [dia(2026, 10, 5), true]), agora),
    ).toBe(2);
  });

  it('atravessa a virada do ano', () => {
    // 28/12/2026 é segunda; a semana vai até 03/01/2027.
    const agora = dia(2027, 1, 13);
    expect(inicioDaSemana(dia(2027, 1, 2))).toBe(dia(2026, 12, 28));
    const s = semanas(
      [dia(2027, 1, 11), true],
      [dia(2027, 1, 4), true],
      [dia(2026, 12, 28), true],
      [dia(2026, 12, 21), true],
      [dia(2026, 12, 14), false],
    );
    expect(semanasSeguidas(s, agora)).toBe(4);
  });
});
