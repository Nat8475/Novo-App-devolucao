import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

type Corpo = Record<string, unknown> & { erro?: string };

async function post(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function get<T = Corpo>(caminho: string) {
  const r = await amb.requisitar(caminho);
  return { status: r.status, corpo: (await r.json()) as T };
}

type Nota = { id: number; status: string; venda_id: number | null; saida_em: number | null };

async function nota(numero: number) {
  return (await amb.db
    .prepare('select id, status, venda_id, saida_em from notas where numero = ?')
    .bind(numero)
    .first()) as Nota;
}

async function historico(id: number) {
  const r = await get<{ eventos: { acao: string; detalhe: string }[] }>(`/api/notas/${id}`);
  return r.corpo.eventos;
}

/** Lança a falta (3000001) e a avaria (3000002), ambas pendentes. */
async function lancarExemplos() {
  await post('/api/leitura/chave', { chave: CHAVE_FALTA });
  await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
  await post('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA }] });
  return { falta: await nota(3000001), avaria: await nota(3000002) };
}

const VENDA = {
  motivo: 'Não compensa devolver',
  valorCentavos: 1_450_000,
  data: '2026-10-10',
  numeroDocumento: 'NF 58.112',
};

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await post('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('baixa para venda', () => {
  it('vende as notas pendentes em lote e registra no histórico', async () => {
    const { falta, avaria } = await lancarExemplos();
    const motivos = await get<{ motivos: string[] }>('/api/movimentacoes/motivos-venda');
    expect(motivos.corpo.motivos).toContain('Não compensa devolver');

    const r = await post('/api/movimentacoes/venda', { ...VENDA, notas: [falta.id, avaria.id] });
    expect(r.status).toBe(200);
    expect(r.corpo).toMatchObject({ notas: 2 });
    const venda = (await amb.db.prepare('select * from vendas').first()) as Record<string, unknown>;
    expect(venda).toMatchObject({
      id: r.corpo.venda,
      valor_centavos: 1_450_000,
      numero_documento: 'NF 58.112',
    });
    const vendida = await nota(3000001);
    expect(vendida).toMatchObject({ status: 'venda', venda_id: r.corpo.venda });
    expect(vendida.saida_em).toBe(Date.parse('2026-10-10T12:00:00Z'));
    expect((await historico(falta.id))[0]).toMatchObject({
      acao: 'nota.vendida',
      detalhe: 'documento NF 58.112 · não compensa devolver',
    });
  });

  it('recusa nota que não está pendente, motivo fora da lista e data futura', async () => {
    const { falta, avaria } = await lancarExemplos();
    await amb.db
      .prepare("update notas set status = 'devolvido' where id = ?")
      .bind(avaria.id)
      .run();
    const fora = await post('/api/movimentacoes/venda', { ...VENDA, notas: [falta.id, avaria.id] });
    expect(fora.status).toBe(409);
    expect(fora.corpo.erro).toMatch(/3\.000\.002 está Devolvido/);
    expect((await nota(3000001)).status).toBe('pendente');

    const motivo = await post('/api/movimentacoes/venda', {
      ...VENDA,
      motivo: 'Outro',
      notas: [falta.id],
    });
    expect(motivo.status).toBe(400);
    const futura = await post('/api/movimentacoes/venda', {
      ...VENDA,
      data: '2999-01-01',
      notas: [falta.id],
    });
    expect(futura.corpo.erro).toBe('A data da venda não pode ser depois de hoje.');

    // Nota na lixeira não é encontrada.
    await amb.db.prepare('update notas set excluido_em = 1 where id = ?').bind(falta.id).run();
    expect((await post('/api/movimentacoes/venda', { ...VENDA, notas: [falta.id] })).status).toBe(
      404,
    );
  });
});

describe('reabertura', () => {
  it('venda volta para pendente, sem venda e sem saída', async () => {
    const { falta } = await lancarExemplos();
    await post('/api/movimentacoes/venda', { ...VENDA, notas: [falta.id] });
    const r = await post('/api/movimentacoes/reabertura', {
      notas: [falta.id],
      motivo: 'Baixada por engano',
    });
    expect(r.corpo).toEqual({ notas: 1, transferencias: [] });
    expect(await nota(3000001)).toMatchObject({
      status: 'pendente',
      venda_id: null,
      saida_em: null,
    });
    expect((await historico(falta.id))[0]).toMatchObject({
      acao: 'nota.reaberta',
      detalhe: 'Baixada por engano',
    });
  });

  it('devolvida numa transferência concluída: anota a reabertura na transferência', async () => {
    const { avaria } = await lancarExemplos();
    await amb.db
      .prepare(
        `insert into transferencias (fornecedor_id, status, tipo_frete, agendada_para, criado_por)
         select fornecedor_id, 'concluida', 'Tabela', 0, criado_por from notas where id = ?`,
      )
      .bind(avaria.id)
      .run();
    await amb.db
      .prepare('insert into transferencias_notas (transferencia_id, nota_id) values (1, ?)')
      .bind(avaria.id)
      .run();
    await amb.db
      .prepare("update notas set status = 'devolvido', saida_em = 5 where id = ?")
      .bind(avaria.id)
      .run();

    const previa = await get(`/api/movimentacoes/transferencias-concluidas?notas=${avaria.id}`);
    expect(previa.corpo).toEqual({
      transferencias: [{ id: 1, codigo: 'TR-000001', notaId: avaria.id }],
    });

    const r = await post('/api/movimentacoes/reabertura', {
      notas: [avaria.id],
      motivo: 'Mercadoria ainda está na doca 2',
    });
    expect(r.corpo).toEqual({ notas: 1, transferencias: [1] });
    const ligacao = (await amb.db
      .prepare('select reaberta_em from transferencias_notas')
      .first()) as { reaberta_em: number | null };
    expect(ligacao.reaberta_em).toBeGreaterThan(0);
    const linha = (await amb.db
      .prepare("select acao, depois from auditoria where entidade = 'transferencia'")
      .first()) as { acao: string; depois: string };
    expect(linha.acao).toBe('transferencia.nota-reaberta');
    expect(JSON.parse(linha.depois).detalhe).toBe(
      'NFD 3.000.002 · Mercadoria ainda está na doca 2',
    );
    expect((await historico(avaria.id))[0].detalhe).toMatch(/TR-000001 continua no histórico/);
  });

  it('recusa nota pendente', async () => {
    const { falta } = await lancarExemplos();
    const r = await post('/api/movimentacoes/reabertura', { notas: [falta.id], motivo: 'Engano!' });
    expect(r.status).toBe(409);
  });
});

describe('localizada no CD', () => {
  it('falta arquivada volta para pendente; outras não', async () => {
    const { falta, avaria } = await lancarExemplos();
    const pendente = await post('/api/movimentacoes/localizada-no-cd', {
      notas: [falta.id],
      ondeEstava: 'Doca 3',
    });
    expect(pendente.status).toBe(409);

    await amb.db.prepare("update notas set status = 'arquivada' where id = ?").bind(falta.id).run();
    const r = await post('/api/movimentacoes/localizada-no-cd', {
      notas: [falta.id],
      ondeEstava: 'Doca 3, pallet sem etiqueta',
      caixas: 2,
    });
    expect(r.corpo).toEqual({ notas: 1 });
    expect((await nota(3000001)).status).toBe('pendente');
    expect((await historico(falta.id))[0]).toMatchObject({
      acao: 'nota.localizada-no-cd',
      detalhe: 'estava em: Doca 3, pallet sem etiqueta · 2 caixas',
    });

    await amb.db
      .prepare("update notas set status = 'arquivada' where id = ?")
      .bind(avaria.id)
      .run();
    const avariaR = await post('/api/movimentacoes/localizada-no-cd', {
      notas: [avaria.id],
      ondeEstava: 'Doca 3',
    });
    expect(avariaR.status).toBe(409);
  });
});

describe('permissões', () => {
  it('sem a permissão, recusa', async () => {
    const { falta } = await lancarExemplos();
    await post('/api/cargos', { nome: 'Consulta', permissoes: ['consultar'] });
    await post('/api/usuarios', { email: 'leitor@exemplo.com', cargoId: 2 });
    amb.cookies.clear();
    await post('/api/auth/simulado', { email: 'leitor@exemplo.com' });
    const r = await post('/api/movimentacoes/venda', { ...VENDA, notas: [falta.id] });
    expect(r.status).toBe(403);
  });
});
