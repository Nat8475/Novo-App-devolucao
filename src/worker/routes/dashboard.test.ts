import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';
const DIA = 86_400_000;

async function post(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo livre nos testes
async function get(caminho: string): Promise<{ status: number; corpo: any }> {
  const r = await amb.requisitar(caminho);
  return { status: r.status, corpo: await r.json() };
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await post('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
  await post('/api/leitura/chave', { chave: CHAVE_FALTA });
  await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
  await post('/api/lancamentos', {
    notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA, pallets: 2 }],
  });
});

afterEach(() => amb.encerrar());

describe('dashboard', () => {
  it('situação agora: pendentes, paradas, armazenagem e atenção', async () => {
    // A avaria entrou há 40 dias: parada pelo padrão de 30 dias.
    await amb.db
      .prepare('update notas set criado_em = ? where chave = ?')
      .bind(Date.now() - 40 * DIA, CHAVE_AVARIA)
      .run();
    const { status, corpo } = await get('/api/dashboard?visao=situacao');
    expect(status).toBe(200);
    const b = corpo.blocos;
    expect(Object.keys(b).sort()).toEqual(
      [
        'agenda',
        'armazenagem',
        'atencao',
        'em-transferencia',
        'falhas',
        'paradas',
        'pendentes',
        'prazo-vencendo',
      ].sort(),
    );
    expect(b.pendentes).toMatchObject({ notas: 2, pallets: 2 });
    expect(b.pendentes.porTipo).toEqual([
      { tipo: 'falta', notas: 1 },
      { tipo: 'avaria', notas: 1 },
      { tipo: 'rejeicao', notas: 0 },
    ]);
    expect(b.paradas.notas).toBe(1);
    expect(b.armazenagem.faixas.map((f: { notas: number }) => f.notas)).toEqual([1, 0, 0, 1]);
    // A avaria sem fotos entra no aviso; a falta não.
    expect(b.atencao.semFotos).toBe(1);
    expect(b.agenda.dias).toHaveLength(7);

    const avarias = await get('/api/dashboard?visao=situacao&tipo=avaria&blocos=pendentes');
    expect(Object.keys(avarias.corpo.blocos)).toEqual(['pendentes']);
    expect(avarias.corpo.blocos.pendentes.notas).toBe(1);
  });

  it('análise do período: todos os blocos calculam', async () => {
    const { status, corpo } = await get('/api/dashboard?visao=analise&periodo=mes-atual');
    expect(status).toBe(200);
    const b = corpo.blocos;
    expect(b.comparativo.atual.lancadas).toBe(2);
    expect(b.tendencia.meses).toHaveLength(12);
    expect(b.tendencia.meses.at(-1).entradas).toBe(2);
    expect(b.fornecedores.fornecedores[0].notas).toBeGreaterThan(0);
    expect(b.metas.metas.length).toBeGreaterThan(0);
    expect(b.conquistas.conquistas.length).toBe(6);
    expect(b.movimento.total.lancadas).toBe(2);
    expect(
      b['dia-semana'].celulas.reduce((s: number, c: { notas: number }) => s + c.notas, 0),
    ).toBe(2);
    expect(b.produtos.produtos.length).toBeGreaterThan(0);
    for (const id of [
      'tempo-medio',
      'categorias',
      'filiais',
      'fretes',
      'conferencia',
      'faltas-localizadas',
    ]) {
      expect(b[id]).toBeDefined();
    }
  });

  it('conquista "100% conferidas" mostra as semanas seguidas', async () => {
    for (const semanas of [0, 1, 2]) {
      const criado = Date.now() - semanas * 7 * DIA;
      const t = await amb.db
        .prepare(
          "insert into transferencias (fornecedor_id, tipo_frete, agendada_para, criado_por, criado_em) values ((select fornecedor_id from notas limit 1), 'Cortesia', ?, 1, ?) returning id",
        )
        .bind(criado, criado)
        .first<{ id: number }>();
      await amb.db
        .prepare(
          'insert into conferencias (transferencia_id, iniciada_por, concluida_em) values (?, 1, ?)',
        )
        .bind(t!.id, criado)
        .run();
    }
    const { corpo } = await get('/api/dashboard?visao=analise&periodo=mes-atual&blocos=conquistas');
    const conferidas = corpo.blocos.conquistas.conquistas.find(
      (c: { id: string }) => c.id === 'conferidas-100',
    );
    expect(conferidas).toMatchObject({ conquistada: true, detalhe: '3 semanas seguidas' });
  });

  it('ficha do fornecedor, opções, produtividade e consumo', async () => {
    const opcoes = await get('/api/dashboard/opcoes');
    expect(opcoes.status).toBe(200);
    const id = opcoes.corpo.fornecedores[0].id;
    const ficha = await get(`/api/dashboard/fornecedores/${id}`);
    expect(ficha.status).toBe(200);
    expect(ficha.corpo.devolucoesPorMes).toHaveLength(12);
    expect(ficha.corpo.prazoCumpridoMinimo).toBe(80);
    const salvar = await amb.requisitar('/api/configuracoes/metas', {
      method: 'PUT',
      json: { prazoCumpridoMinimo: 90 },
    });
    expect(salvar.status).toBe(200);
    expect((await get(`/api/dashboard/fornecedores/${id}`)).corpo.prazoCumpridoMinimo).toBe(90);
    expect((await get('/api/dashboard/fornecedores/999999')).status).toBe(404);

    const prod = await get('/api/dashboard/produtividade?periodo=mes-atual');
    expect(prod.corpo.usuarios).toMatchObject([{ nome: 'Ana Souza', lancadas: 2 }]);
    const cons = await get('/api/dashboard/consumo');
    expect(cons.status).toBe(200);
    expect(cons.corpo.emails.limiteDiario).toBe(500);
  });
});
