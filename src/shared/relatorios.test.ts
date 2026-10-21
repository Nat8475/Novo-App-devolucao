import { describe, expect, it } from 'vitest';
import {
  agendamentoDevido,
  chaveDaAssinatura,
  descreverPeriodo,
  mesDe,
  pedidoRelatorioSchema,
  relatorioVazio,
  semanaDe,
  semanaIso,
  tituloRelatorio,
} from './relatorios';
import { envioRelatorioSchema, relatoriosConfigSchema } from './relatorios-config';
import { escaparHtml, montarHtmlRelatorio } from './relatorios-html';
import { crc32, gerarXlsx, nomeColuna } from './xlsx';

/** 20/10/2026 (terça) às `hora` de Brasília. */
const brasilia = (dia: string, hora: string) => Date.parse(`${dia}T${hora}:00-03:00`);

describe('períodos', () => {
  it('semana de segunda a domingo, mês e semana ISO', () => {
    expect(semanaDe('2026-10-20')).toEqual({ inicio: '2026-10-19', fim: '2026-10-25' });
    expect(semanaDe('2026-10-25')).toEqual({ inicio: '2026-10-19', fim: '2026-10-25' });
    expect(mesDe('2026-02-10')).toEqual({ inicio: '2026-02-01', fim: '2026-02-28' });
    expect(semanaIso('2026-10-19')).toBe('2026-W43');
    expect(semanaIso('2027-01-01')).toBe('2026-W53');
  });

  it('descreve o período e monta o título', () => {
    expect(descreverPeriodo('mensal', '2026-09-01', '2026-09-30')).toBe('setembro/2026');
    expect(descreverPeriodo('semanal', '2026-09-29', '2026-10-05')).toBe('29/09 a 05/10');
    expect(descreverPeriodo('diario', '2026-10-18', '2026-10-18')).toBe('18/10/2026');
    const agora = brasilia('2026-10-02', '09:40');
    expect(tituloRelatorio({ tipo: 'pendentes' }, null, agora)).toBe('Pendentes · 02/10');
    expect(
      tituloRelatorio({ tipo: 'fornecedor', inicio: '2026-07-01', fim: '2026-07-31' }, 'Gallo'),
    ).toBe('Por fornecedor · Gallo · julho/2026');
  });

  it('valida o pedido', () => {
    expect(pedidoRelatorioSchema.safeParse({ tipo: 'mensal' }).success).toBe(false);
    expect(
      pedidoRelatorioSchema.safeParse({ tipo: 'mensal', inicio: '2026-10-02', fim: '2026-10-01' })
        .success,
    ).toBe(false);
    expect(pedidoRelatorioSchema.safeParse({ tipo: 'pendentes' }).success).toBe(true);
  });

  it('o retrato vale para o dia na assinatura', () => {
    const p = pedidoRelatorioSchema.parse({ tipo: 'pendentes' });
    const manha = chaveDaAssinatura(p, brasilia('2026-10-20', '08:00'));
    expect(chaveDaAssinatura(p, brasilia('2026-10-20', '18:00'))).toBe(manha);
    expect(chaveDaAssinatura(p, brasilia('2026-10-21', '08:00'))).not.toBe(manha);
  });
});

describe('agendados', () => {
  const { agendamentos } = relatoriosConfigSchema.parse({
    agendamentos: {
      diario: { ligado: true, destinatarios: ['a@b.com'] },
      semanal: { ligado: true, destinatarios: ['a@b.com'], diaSemana: 2 },
      mensal: { ligado: true, destinatarios: ['a@b.com'], diaMes: 20 },
    },
  });

  it('saem depois do horário, no dia certo, com o período anterior', () => {
    expect(agendamentoDevido('diario', agendamentos.diario, brasilia('2026-10-20', '18:00'))).toBe(
      null,
    );
    expect(
      agendamentoDevido('diario', agendamentos.diario, brasilia('2026-10-20', '18:35')),
    ).toEqual({ periodo: '2026-10-20', inicio: '2026-10-20', fim: '2026-10-20' });
    expect(
      agendamentoDevido('semanal', agendamentos.semanal, brasilia('2026-10-20', '08:00')),
    ).toEqual({ periodo: '2026-W42', inicio: '2026-10-12', fim: '2026-10-18' });
    expect(
      agendamentoDevido('mensal', agendamentos.mensal, brasilia('2026-10-20', '08:00')),
    ).toEqual({ periodo: '2026-09', inicio: '2026-09-01', fim: '2026-09-30' });
    // Desligado (padrão) não sai.
    expect(
      agendamentoDevido('pendentes', agendamentos.pendentes, brasilia('2026-10-23', '17:00')),
    ).toBe(null);
  });

  it('ligado exige destinatário', () => {
    const r = relatoriosConfigSchema.safeParse({ agendamentos: { diario: { ligado: true } } });
    expect(r.success).toBe(false);
  });

  it('converte o formato antigo (destinatários só por e-mail)', () => {
    const antigo = {
      cor: '#112233',
      agendamentos: {
        diario: { ligado: true, horario: '18:00', destinatarios: ['Gestao@Exemplo.com'] },
        pendentes: { ligado: false, horario: '16:00', destinatarios: [], diaSemana: 5 },
      },
    };
    const { agendamentos: a, cor } = relatoriosConfigSchema.parse(antigo);
    expect(cor).toBe('#112233');
    expect(a.diario).toMatchObject({
      ligado: true,
      horario: '18:00',
      frequencia: 'diario',
      destinatarios: [{ tipo: 'avulso', email: 'gestao@exemplo.com' }],
      modelo: { assunto: 'Relatório {relatorio}' },
    });
    expect(a.pendentes).toMatchObject({ frequencia: 'semanal', diaSemana: 5 });
    // Os tipos novos chegam com o padrão, desligados.
    expect(a.faltas).toMatchObject({ ligado: false, frequencia: 'mensal', diaMes: 1 });
    // Gravar de novo o convertido dá o mesmo valor.
    expect(relatoriosConfigSchema.parse(relatoriosConfigSchema.parse(antigo))).toEqual(
      relatoriosConfigSchema.parse(antigo),
    );
  });

  it('cada tipo tem a sua agenda; os de período fixo não mudam a frequência', () => {
    const { agendamentos: a } = relatoriosConfigSchema.parse({
      agendamentos: {
        diario: { frequencia: 'mensal' },
        faltas: {
          ligado: true,
          frequencia: 'semanal',
          diaSemana: 1,
          horario: '07:00',
          destinatarios: [{ tipo: 'cargo', id: 2 }],
        },
      },
    });
    expect(a.diario.frequencia).toBe('diario');
    // Terça 08:00: a semana anterior; e vale até o fim da semana se o cron perder a hora.
    const semanaAnterior = { periodo: '2026-W42', inicio: '2026-10-12', fim: '2026-10-18' };
    expect(agendamentoDevido('faltas', a.faltas, brasilia('2026-10-20', '08:00'))).toEqual(
      semanaAnterior,
    );
    expect(agendamentoDevido('faltas', a.faltas, brasilia('2026-10-25', '23:00'))).toEqual(
      semanaAnterior,
    );
    expect(agendamentoDevido('faltas', a.faltas, brasilia('2026-10-19', '06:59'))).toBe(null);
    expect(
      agendamentoDevido(
        'pendentes',
        { ...a.pendentes, ligado: true },
        brasilia('2026-10-23', '16:00'),
      ),
    ).toEqual({ periodo: '2026-W43' });
  });

  it('relatório não aceita comerciais nem filial', () => {
    const r = relatoriosConfigSchema.safeParse({
      agendamentos: { mensal: { ligado: true, destinatarios: [{ tipo: 'filial' }] } },
    });
    expect(r.success).toBe(false);
    const pedido = { tipo: 'pendentes' };
    const envio = (destinatarios: object[]) =>
      envioRelatorioSchema.safeParse({ pedido, destinatarios }).success;
    expect(envio([{ tipo: 'avulso', email: 'a@b.com' }])).toBe(true);
    expect(envio([{ tipo: 'comerciais' }])).toBe(false);
    expect(envio([])).toBe(false);
  });

  it('filtro e "quando vazio": padrão todos e enviar; aceita fornecedor, empresa e filial', () => {
    const { agendamentos: a } = relatoriosConfigSchema.parse({
      agendamentos: { pendentes: { enviarVazio: false, raizCnpj: '79379491', filialId: 3 } },
    });
    expect(a.diario).toMatchObject({
      enviarVazio: true,
      fornecedorId: null,
      raizCnpj: null,
      filialId: null,
    });
    expect(a.pendentes).toMatchObject({ enviarVazio: false, raizCnpj: '79379491', filialId: 3 });
    const errado = relatoriosConfigSchema.safeParse({
      agendamentos: { pendentes: { raizCnpj: '123' } },
    });
    expect(errado.success).toBe(false);
  });
});

describe('relatório vazio', () => {
  const ind = (pares: [string, unknown][]) => pares.map(([rotulo, valor]) => ({ rotulo, valor }));

  it('movimento: sem lançadas nem saídas, mesmo com pendentes no fim', () => {
    const vazio = ind([
      ['Lançadas', 0],
      ['Saídas', 0],
      ['Tempo médio', null],
      ['Pendentes no fim', 5],
    ]);
    for (const tipo of ['diario', 'semanal', 'mensal', 'fornecedor', 'tipo-nota'] as const) {
      expect(relatorioVazio(tipo, vazio)).toBe(true);
    }
    expect(
      relatorioVazio(
        'mensal',
        ind([
          ['Lançadas', 0],
          ['Saídas', 1],
        ]),
      ),
    ).toBe(false);
  });

  it('pendentes, faltas e frete pelos seus números; indicador que falta não é vazio', () => {
    expect(relatorioVazio('pendentes', ind([['Pendentes', 0]]))).toBe(true);
    expect(relatorioVazio('pendentes', ind([['Pendentes', 2]]))).toBe(false);
    expect(
      relatorioVazio(
        'faltas',
        ind([
          ['Faltas lançadas', 0],
          ['Localizadas no CD', 1],
        ]),
      ),
    ).toBe(false);
    expect(
      relatorioVazio(
        'faltas',
        ind([
          ['Faltas lançadas', 0],
          ['Localizadas no CD', 0],
        ]),
      ),
    ).toBe(true);
    expect(relatorioVazio('tipo-frete', ind([['Transferências', 0]]))).toBe(true);
    expect(relatorioVazio('tipo-frete', [])).toBe(false);
  });
});

describe('HTML do relatório', () => {
  it('escapa os textos e põe o rodapé no CSS sem fechar o estilo', () => {
    const html = montarHtmlRelatorio(
      {
        titulo: 'Mensal <b>',
        alcance: 'Todos',
        indicadores: [{ rotulo: 'Valor', valor: { centavos: 123456 } }],
        secoes: [{ titulo: 'Tipos', colunas: [{ rotulo: 'Tipo' }], linhas: [] }],
      },
      {
        cor: '#17215a',
        cabecalho: '',
        rodape: 'Transben "x" </style>',
        logo: null,
        fontes: '',
        geradoEm: '01/10/2026 07:30',
      },
    );
    expect(html).toContain('Mensal &lt;b&gt;');
    expect(html).toContain('R$');
    expect(html.match(/<\/style>/g)).toHaveLength(1);
    expect(escaparHtml(`<a href="x">'`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;');
  });
});

describe('xlsx', () => {
  it('crc32 e nomes de coluna', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect([0, 25, 26, 701, 702].map(nomeColuna)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA']);
  });

  it('gera um ZIP com as abas', () => {
    const bytes = gerarXlsx([
      {
        nome: 'Notas',
        linhas: [
          ['NFD', 'Valor'],
          ['=1+1', 12.5],
        ],
      },
    ]);
    const texto = new TextDecoder().decode(bytes);
    expect(texto.startsWith('PK')).toBe(true);
    expect(texto).toContain('name="Notas"');
    expect(texto).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1');
    expect(texto).toContain('<v>12.5</v>');
  });
});
