import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';
import { apagarLixeiraVencida, contarLixeiraVencida } from '../services/tarefas-lixeira';
import { criarDb } from '../db/cliente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';
const DIA = 86_400_000;

type Corpo = Record<string, unknown> & { erro?: string };

async function enviar(caminho: string, json: object = {}, method = 'POST') {
  const r = await amb.requisitar(caminho, { method, json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function get<T = Corpo>(caminho: string) {
  const r = await amb.requisitar(caminho);
  return { status: r.status, corpo: (await r.json()) as T };
}

type Lixeira = {
  itens: {
    tipo: string;
    id: number;
    rotulo: string;
    descricao: string;
    motivo: string;
    excluidoPor: string;
    diasParaApagar: number;
  }[];
  contadores: Record<string, number>;
};

async function idDaNota(numero: number) {
  const linha = await amb.db
    .prepare('select id from notas where numero = ?')
    .bind(numero)
    .first<{ id: number }>();
  return linha!.id;
}

/** Duas notas lançadas (falta 3000001 e avaria 3000002) e uma foto na avaria. */
async function prepararNotas() {
  await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
  await enviar('/api/leitura/chave', { chave: CHAVE_AVARIA });
  await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA }] });
  const avaria = await idDaNota(3000002);
  await amb.env.ARQUIVOS.put('fotos/teste.jpg', 'imagem');
  await amb.db
    .prepare(
      `insert into arquivos (chave_r2, categoria, nome, tipo, tamanho, nota_id, enviado_por)
       values ('fotos/teste.jpg', 'foto', 'foto-1.jpg', 'image/jpeg', 6, ?, 1)`,
    )
    .bind(avaria)
    .run();
  const foto = await amb.db.prepare('select id from arquivos').first<{ id: number }>();
  return { falta: await idDaNota(3000001), avaria, foto: foto!.id };
}

/** Transferência (direto no banco) com a nota dada, em transferência. */
async function criarTransferencia(notaId: number, status = 'em-transferencia') {
  const nota = await amb.db
    .prepare('select fornecedor_id from notas where id = ?')
    .bind(notaId)
    .first<{ fornecedor_id: number }>();
  const t = await amb.db
    .prepare(
      `insert into transferencias (fornecedor_id, status, tipo_frete, agendada_para, criado_por)
       values (?, ?, 'Cortesia', ?, 1) returning id`,
    )
    .bind(nota!.fornecedor_id, status, Date.now())
    .first<{ id: number }>();
  await amb.db.batch([
    amb.db
      .prepare('insert into transferencias_notas (transferencia_id, nota_id) values (?, ?)')
      .bind(t!.id, notaId),
    amb.db
      .prepare('update notas set status = ? where id = ?')
      .bind(status === 'em-transferencia' ? 'em-transferencia' : 'pendente', notaId),
  ]);
  return t!.id;
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await enviar('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('lixeira', { timeout: 30_000 }, () => {
  it('nota excluída some da lista, dos contadores, da busca e do detalhe; volta ao restaurar', async () => {
    const { falta, avaria } = await prepararNotas();
    const semMotivo = await enviar('/api/lixeira/notas', { ids: [avaria], motivo: '' });
    expect(semMotivo.status).toBe(400);

    const r = await enviar('/api/lixeira/notas', {
      ids: [avaria],
      motivo: 'Lançada em duplicidade',
    });
    expect(r.status).toBe(200);

    const lista = await get<{ notas: { id: number }[]; contadores: { todas: number } }>(
      '/api/notas?aba=todas',
    );
    expect(lista.corpo.notas.map((n) => n.id)).toEqual([falta]);
    expect(lista.corpo.contadores.todas).toBe(1);
    expect((await get(`/api/notas/${avaria}`)).status).toBe(404);
    expect((await get(`/api/notas/${avaria}/xml`)).status).toBe(404);
    const busca = await get<{ notas: unknown[] }>('/api/busca?q=3000002');
    expect(busca.corpo.notas).toEqual([]);

    const lixeira = await get<Lixeira>('/api/lixeira');
    expect(lixeira.corpo.contadores).toMatchObject({ tudo: 1, nfds: 1 });
    expect(lixeira.corpo.itens[0]).toMatchObject({
      tipo: 'nota',
      id: avaria,
      rotulo: 'NFD',
      motivo: 'Lançada em duplicidade',
      excluidoPor: 'Ana Souza',
      diasParaApagar: 30,
    });
    expect(lixeira.corpo.itens[0].descricao).toMatch(/^3\.000\.002 · Avaria · /);

    // Lançar de novo a mesma chave avisa que está na lixeira.
    const leitura = await enviar('/api/leitura/chave', { chave: CHAVE_AVARIA });
    expect(leitura.corpo.jaLancada).toMatchObject({ naLixeira: true });
    const relancar = await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_AVARIA }] });
    expect(relancar.status).toBe(409);
    expect(relancar.corpo.erro).toMatch(/está na lixeira/);

    const restaurada = await enviar('/api/lixeira/restaurar', {
      itens: [{ tipo: 'nota', id: avaria }],
    });
    expect(restaurada.corpo).toEqual({ restaurados: 1 });
    const detalhe = await get<{ anexos: unknown[]; eventos: { acao: string }[] }>(
      `/api/notas/${avaria}`,
    );
    expect(detalhe.status).toBe(200);
    // Fotos e histórico voltam junto.
    expect(detalhe.corpo.anexos).toHaveLength(1);
    expect(detalhe.corpo.eventos.map((e) => e.acao)).toEqual(
      expect.arrayContaining(['nota.excluida', 'nota.restaurada']),
    );
  });

  it('nota em transferência não vai para a lixeira', async () => {
    const { falta } = await prepararNotas();
    await criarTransferencia(falta);
    const r = await enviar('/api/lixeira/notas', { ids: [falta], motivo: 'teste' });
    expect(r.status).toBe(409);
    expect(r.corpo.erro).toMatch(/só notas pendentes ou arquivadas/);
  });

  it('foto excluída some do detalhe e só quem cuida da lixeira a vê', async () => {
    const { avaria, foto } = await prepararNotas();
    const r = await enviar('/api/lixeira/excluir', {
      tipo: 'arquivo',
      id: foto,
      motivo: 'Foto tremida',
    });
    expect(r.status).toBe(200);
    const detalhe = await get<{ anexos: unknown[]; eventos: { acao: string }[] }>(
      `/api/notas/${avaria}`,
    );
    expect(detalhe.corpo.anexos).toEqual([]);
    expect(detalhe.corpo.eventos[0].acao).toBe('nota.arquivo-excluido');
    // O Admin tem a permissão: ainda abre a foto para decidir se restaura.
    expect((await amb.requisitar(`/api/arquivos/${foto}`)).status).toBe(200);
    const lixeira = await get<Lixeira>('/api/lixeira');
    expect(lixeira.corpo.itens[0]).toMatchObject({
      tipo: 'arquivo',
      rotulo: 'Foto',
      descricao: 'NFD 3.000.002 · foto-1.jpg',
    });
  });

  it('transferência em andamento: notas voltam para Pendente e voltam ao restaurar', async () => {
    const { falta } = await prepararNotas();
    const id = await criarTransferencia(falta);
    const r = await enviar('/api/lixeira/excluir', {
      tipo: 'transferencia',
      id,
      motivo: 'Criada com a filial errada',
    });
    expect(r.status).toBe(200);
    const status = () =>
      amb.db
        .prepare('select status from notas where id = ?')
        .bind(falta)
        .first<{ status: string }>();
    expect((await status())!.status).toBe('pendente');
    const linha = await amb.db
      .prepare(
        "select acao from auditoria where entidade = 'transferencia' and entidade_id = ? order by id",
      )
      .bind(String(id))
      .all<{ acao: string }>();
    expect(linha.results.map((l) => l.acao)).toEqual(['transferencia.excluida']);

    await enviar('/api/lixeira/restaurar', { itens: [{ tipo: 'transferencia', id }] });
    expect((await status())!.status).toBe('em-transferencia');
  });

  it('transferência concluída não pode ser excluída', async () => {
    const { falta } = await prepararNotas();
    const id = await criarTransferencia(falta, 'concluida');
    const r = await enviar('/api/lixeira/excluir', { tipo: 'transferencia', id, motivo: 'x' });
    expect(r.status).toBe(409);
  });

  it('esvaziar apaga de vez, com as fotos no R2', async () => {
    const { avaria } = await prepararNotas();
    await enviar('/api/lixeira/notas', { ids: [avaria], motivo: 'Teste de lançamento' });
    const r = await enviar('/api/lixeira/esvaziar');
    expect(r.corpo).toEqual({ apagados: 1, restantes: 0 });
    expect(await amb.env.ARQUIVOS.get('fotos/teste.jpg')).toBeNull();
    const n = await amb.db.prepare('select count(*) as n from notas').first<{ n: number }>();
    expect(n!.n).toBe(1);
    const auditoria = await amb.db
      .prepare("select entidade from auditoria where acao = 'lixeira.apagado'")
      .all<{ entidade: string }>();
    expect(auditoria.results).toEqual([{ entidade: 'nota' }]);
  });

  it('limpeza diária apaga só o que passou do prazo', async () => {
    const { falta, avaria } = await prepararNotas();
    await enviar('/api/lixeira/notas', { ids: [falta, avaria], motivo: 'Teste' });
    await amb.db
      .prepare('update notas set excluido_em = ? where id = ?')
      .bind(Date.now() - 31 * DIA, falta)
      .run();
    const db = criarDb(amb.env.DB);
    expect(await contarLixeiraVencida(db, Date.now())).toBe(1);
    const previa = await get<{ lixeira: number }>('/api/retencao/previa');
    expect(previa.corpo.lixeira).toBe(1);
    expect(await apagarLixeiraVencida(db, amb.env, Date.now())).toEqual({ apagados: 1 });
    const lixeira = await get<Lixeira>('/api/lixeira');
    expect(lixeira.corpo.itens.map((i) => i.id)).toEqual([avaria]);
  });

  it('exige a permissão da lixeira', async () => {
    await amb.db
      .prepare("insert into cargos (nome, permissoes) values ('Consulta', '[\"consultar\"]')")
      .run();
    await amb.db
      .prepare(
        "insert into usuarios (email, nome, cargo_id) values ('leitor@exemplo.com.br', 'Leitor', (select id from cargos where nome = 'Consulta'))",
      )
      .run();
    await enviar('/api/auth/simulado', { email: 'leitor@exemplo.com.br', nome: 'Leitor' });
    expect((await get('/api/lixeira')).status).toBe(403);
    expect((await enviar('/api/lixeira/notas', { ids: [1], motivo: 'x' })).status).toBe(403);
  });
});
