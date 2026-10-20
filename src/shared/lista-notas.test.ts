import { describe, expect, it } from 'vitest';
import {
  COLUNAS_NOTAS,
  descreverMovimento,
  diasDesde,
  explicarAlternativas,
  explicarSemResultado,
  filtrosNotasSchema,
  lerColunas,
  prazoDaNota,
  rotuloVerTipo,
} from './lista-notas';

describe('lista de notas', () => {
  it('filtros da URL: padrões e valores inválidos ignorados', () => {
    expect(filtrosNotasSchema.parse({})).toEqual({
      aba: 'pendentes',
      entrada: 'todas',
      lancamento: 'todos',
      ordem: 'parada',
      pagina: 1,
      porPagina: 50,
    });
    expect(
      filtrosNotasSchema.parse({ aba: 'x', tipo: 'avaria', fornecedorId: '7', pagina: '-3' }),
    ).toMatchObject({ aba: 'pendentes', tipo: 'avaria', fornecedorId: 7, pagina: 1 });
  });

  it('colunas visíveis: na ordem escolhida, sem desconhecidas nem repetidas; nenhuma = preferência', () => {
    expect(lerColunas('valor,tipo,xyz,valor')).toEqual(['valor', 'tipo']);
    expect(lerColunas(['status'])).toEqual(['status']);
    expect(lerColunas('')).toBeUndefined();
    expect(lerColunas(COLUNAS_NOTAS.join(','))).toEqual([...COLUNAS_NOTAS]);
    expect(lerColunas(42)).toBeUndefined();
    expect(filtrosNotasSchema.parse({ colunas: 'fornecedor,valor' }).colunas).toEqual([
      'fornecedor',
      'valor',
    ]);
  });

  it('notas por página: só as opções da preferência', () => {
    expect(filtrosNotasSchema.parse({}).porPagina).toBe(50);
    expect(filtrosNotasSchema.parse({ porPagina: '100' }).porPagina).toBe(100);
    expect(filtrosNotasSchema.parse({ porPagina: '7' }).porPagina).toBe(50);
  });

  it('dias corridos desde a entrada', () => {
    const agora = Date.parse('2026-10-12T15:00:00Z');
    expect(diasDesde(Date.parse('2026-10-12T08:00:00Z'), agora)).toBe(0);
    expect(diasDesde(Date.parse('2026-08-16T15:00:00Z'), agora)).toBe(57);
  });

  it('prazo: por tipo, do fornecedor ou o padrão', () => {
    const alerta = { desligado: false, prazoDias: null, prazoPorTipo: null, frequencia: null };
    expect(prazoDaNota(alerta, 'avaria', 30)).toBe(30);
    expect(prazoDaNota({ ...alerta, prazoDias: 20 }, 'avaria', 30)).toBe(20);
    expect(
      prazoDaNota(
        { ...alerta, prazoDias: 20, prazoPorTipo: { falta: null, avaria: 10, rejeicao: null } },
        'avaria',
        30,
      ),
    ).toBe(10);
  });

  it('filtro sem resultado: explica o que os filtros escondem', () => {
    const base = filtrosNotasSchema.parse({});
    expect(explicarSemResultado(base)).toBe('Nenhuma NFD pendente.');
    expect(
      explicarSemResultado(
        { ...base, tipo: 'rejeicao', fornecedorId: 4, entrada: '30' },
        { fornecedor: 'Plásticos Rio Novo' },
      ),
    ).toBe('Plásticos Rio Novo não tem NFD de rejeição pendente com entrada nos últimos 30 dias.');
    expect(
      explicarSemResultado(
        { ...base, aba: 'todas', filialId: 3, lancamento: 'manual', busca: 'vale' },
        { filial: 'F3 – Brusque' },
      ),
    ).toBe('Nenhuma NFD da filial F3 – Brusque lançada manualmente com "vale".');
    expect(explicarSemResultado({ ...base, aba: 'paradas', fornecedorId: 9 })).toBe(
      'O fornecedor escolhido não tem NFD parada além do prazo.',
    );
  });
});

describe('lista vazia: o que os filtros escondem', () => {
  it('explica as notas de outro tipo e de outros status', () => {
    expect(
      explicarAlternativas(
        { tipo: 'rejeicao' },
        { porTipo: [{ tipo: 'avaria', quantidade: 2 }], emOutrosStatus: 1 },
      ),
    ).toBe('Há 2 notas de avaria com os mesmos filtros e 1 nota de rejeição em outros status.');
    expect(explicarAlternativas({}, { porTipo: [], emOutrosStatus: 3 })).toBe(
      'Há 3 notas em outros status.',
    );
    expect(explicarAlternativas({}, { porTipo: [], emOutrosStatus: 0 })).toBe('');
    expect(explicarAlternativas({}, null)).toBe('');
  });

  it('nomeia o botão da sugestão', () => {
    expect(rotuloVerTipo({ tipo: 'avaria', quantidade: 2 })).toBe('Ver as 2 avarias');
    expect(rotuloVerTipo({ tipo: 'rejeicao', quantidade: 5 })).toBe('Ver as 5 rejeições');
    expect(rotuloVerTipo({ tipo: 'falta', quantidade: 1 })).toBe('Ver a falta');
  });

  it('descreve a última movimentação', () => {
    const agora = Date.UTC(2026, 9, 13, 15);
    expect(descreverMovimento('devolvido', agora - 3_600_000, agora)).toBe('devolvida hoje');
    expect(descreverMovimento('devolvido', agora - 86_400_000, agora)).toBe('devolvida ontem');
    expect(descreverMovimento('arquivada', Date.UTC(2026, 9, 9, 15), agora)).toBe(
      'arquivada em 09/10',
    );
    expect(descreverMovimento('em-transferencia', agora, agora)).toBe('em transferência');
  });
});
