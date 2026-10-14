import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';

type Corpo = Record<string, unknown> & { erro?: string };
type Lista = {
  comentarios: {
    id: number;
    texto: string;
    autor: string;
    meu: boolean;
    editadoEm: number | null;
    mencionados: { id: number; nome: string }[];
  }[];
};

async function enviar(caminho: string, json: object = {}, method = 'POST') {
  const r = await amb.requisitar(caminho, { method, json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function get<T = Corpo>(caminho: string) {
  const r = await amb.requisitar(caminho);
  return { status: r.status, corpo: (await r.json()) as T };
}

let notaId: number;
let carlaId: number;

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await enviar('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
  await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
  await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
  notaId = (await amb.db.prepare('select id from notas').first<{ id: number }>())!.id;
  carlaId = (await amb.db
    .prepare(
      "insert into usuarios (email, nome, cargo_id) values ('carla@exemplo.com.br', 'Carla Martins', 1) returning id",
    )
    .first<{ id: number }>())!.id;
});

afterEach(() => amb.encerrar());

describe('comentários', { timeout: 30_000 }, () => {
  it('cria com menção, lista, edita e exclui o próprio (vai para a lixeira)', async () => {
    const sugestao = await get<{ usuarios: { id: number; nome: string }[] }>(
      '/api/comentarios/usuarios?busca=mar',
    );
    expect(sugestao.corpo.usuarios).toEqual([{ id: carlaId, nome: 'Carla Martins' }]);
    const curta = await get<{ usuarios: unknown[] }>('/api/comentarios/usuarios?busca=m');
    expect(curta.corpo.usuarios).toEqual([]);

    const criado = await enviar('/api/comentarios', {
      entidade: 'nota',
      id: notaId,
      texto: '@Carla Martins as caixas estão na doca 4?',
      mencoes: [carlaId, 999],
    });
    expect(criado.status).toBe(201);
    expect(criado.corpo.mencoes).toEqual([carlaId]);

    const lista = await get<Lista>(`/api/comentarios?entidade=nota&id=${notaId}`);
    expect(lista.corpo.comentarios).toMatchObject([
      { autor: 'Ana Souza', meu: true, mencionados: [{ id: carlaId, nome: 'Carla Martins' }] },
    ]);
    const id = lista.corpo.comentarios[0].id;

    const editado = await enviar(`/api/comentarios/${id}`, { texto: 'Achei na doca 4.' }, 'PUT');
    expect(editado.corpo.mencoes).toEqual([]);
    const depois = await get<Lista>(`/api/comentarios?entidade=nota&id=${notaId}`);
    expect(depois.corpo.comentarios[0]).toMatchObject({ texto: 'Achei na doca 4.' });
    expect(depois.corpo.comentarios[0].editadoEm).not.toBeNull();

    expect((await enviar(`/api/comentarios/${id}`, {}, 'DELETE')).status).toBe(200);
    expect(
      (await get<Lista>(`/api/comentarios?entidade=nota&id=${notaId}`)).corpo.comentarios,
    ).toEqual([]);
    const lixeira = await get<{ itens: { tipo: string; descricao: string }[] }>('/api/lixeira');
    expect(lixeira.corpo.itens).toMatchObject([
      { tipo: 'comentario', descricao: 'NFD 3.000.001 · “Achei na doca 4.”' },
    ]);
  });

  it('não edita comentário de outra pessoa', async () => {
    const outro = await amb.db
      .prepare(
        "insert into comentarios (entidade, entidade_id, texto, autor_id, criado_em) values ('nota', ?, 'oi', ?, ?) returning id",
      )
      .bind(notaId, carlaId, Date.now())
      .first<{ id: number }>();
    const r = await enviar(`/api/comentarios/${outro!.id}`, { texto: 'mudado' }, 'PUT');
    expect(r.status).toBe(404);
    expect((await enviar(`/api/comentarios/${outro!.id}`, {}, 'DELETE')).status).toBe(404);
  });

  it('comentário na transferência vai para a linha do tempo', async () => {
    const t = await amb.db
      .prepare(
        "insert into transferencias (fornecedor_id, tipo_frete, agendada_para, criado_por) values ((select fornecedor_id from notas limit 1), 'Cortesia', ?, 1) returning id",
      )
      .bind(Date.now())
      .first<{ id: number }>();
    const r = await enviar('/api/comentarios', {
      entidade: 'transferencia',
      id: t!.id,
      texto: 'confirmar placa',
    });
    expect(r.status).toBe(201);
    const linha = await amb.db
      .prepare(
        "select acao, depois from auditoria where entidade = 'transferencia' and entidade_id = ?",
      )
      .bind(String(t!.id))
      .first<{ acao: string; depois: string }>();
    expect(linha!.acao).toBe('comentario.criado');
    expect(JSON.parse(linha!.depois).detalhe).toBe('“confirmar placa”');
  });

  it('nota inexistente ou na lixeira: 404', async () => {
    expect((await get('/api/comentarios?entidade=nota&id=999')).status).toBe(404);
    await amb.db.prepare('update notas set excluido_em = ?').bind(Date.now()).run();
    const r = await enviar('/api/comentarios', { entidade: 'nota', id: notaId, texto: 'oi' });
    expect(r.status).toBe(404);
  });
});
