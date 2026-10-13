import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

type Visao = {
  id: number;
  nome: string;
  minha: boolean;
  alcance: string;
  cargo: string | null;
  dono: string;
  mostrarComoAba: boolean;
  inicial: boolean;
  filtros: Record<string, unknown>;
};
type Lista = { visoes: Visao[]; podePublicar: boolean; cargos: { id: number; nome: string }[] };

async function req<T = Record<string, unknown>>(metodo: string, caminho: string, json?: object) {
  const r = await amb.requisitar(caminho, { method: metodo, json });
  return { status: r.status, corpo: (await r.json()) as T };
}

const NOMES: Record<string, string> = {
  'admin@exemplo.com.br': 'Natã Barbosa',
  'ana@exemplo.com': 'Ana Souza',
  'rui@exemplo.com': 'Rui Lima',
};

async function entrar(email: string) {
  amb.cookies.clear();
  await req('POST', '/api/auth/simulado', { email, nome: NOMES[email] });
}

const lista = async () => (await req<Lista>('GET', '/api/visoes')).corpo;
const nomes = async () => (await lista()).visoes.map((v) => v.nome);

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await entrar('admin@exemplo.com.br');
  // Cargos: Operação (2, consulta) e Gestão (3, consulta).
  await req('POST', '/api/cargos', { nome: 'Operação', permissoes: ['consultar'] });
  await req('POST', '/api/cargos', { nome: 'Gestão', permissoes: ['consultar'] });
  await req('POST', '/api/usuarios', { email: 'ana@exemplo.com', cargoId: 2 });
  await req('POST', '/api/usuarios', { email: 'rui@exemplo.com', cargoId: 3 });
});

afterEach(() => amb.encerrar());

describe('visões salvas', () => {
  it('cada um cria, renomeia, ordena, esconde e exclui as suas', async () => {
    await entrar('ana@exemplo.com');
    const a = await req<{ id: number }>('POST', '/api/visoes', {
      nome: 'Avarias · Filial 3',
      filtros: { tipo: 'avaria', filialId: 3, colunas: ['tipo', 'valor'], pagina: 9 },
    });
    expect(a.status).toBe(201);
    const b = await req<{ id: number }>('POST', '/api/visoes', {
      nome: 'Todas por valor',
      filtros: { aba: 'todas', ordem: 'valor' },
      layout: 'quadro',
      inicial: true,
    });

    let dados = await lista();
    expect(dados.podePublicar).toBe(false);
    expect(dados.cargos).toEqual([]);
    expect(dados.visoes[0]).toMatchObject({
      nome: 'Avarias · Filial 3',
      minha: true,
      alcance: 'eu',
      dono: 'Ana Souza',
      mostrarComoAba: true,
      inicial: false,
      filtros: { aba: 'pendentes', tipo: 'avaria', filialId: 3, colunas: ['tipo', 'valor'] },
    });
    expect(dados.visoes[0].filtros).not.toHaveProperty('pagina');
    expect(dados.visoes[1]).toMatchObject({ layout: 'quadro', inicial: true });

    // Outra pessoa não vê as visões de Ana.
    await entrar('rui@exemplo.com');
    expect(await nomes()).toEqual([]);
    expect((await req('PATCH', `/api/visoes/${a.corpo.id}`, { nome: 'X' })).status).toBe(404);
    expect((await req('DELETE', `/api/visoes/${a.corpo.id}`)).status).toBe(404);

    await entrar('ana@exemplo.com');
    expect((await req('PATCH', `/api/visoes/${a.corpo.id}`, { nome: '  ' })).status).toBe(400);
    await req('PATCH', `/api/visoes/${a.corpo.id}`, { nome: 'Avarias F3' });
    await req('PUT', '/api/visoes/ordem', { ids: [b.corpo.id, a.corpo.id, 999] });
    expect(await nomes()).toEqual(['Todas por valor', 'Avarias F3']);

    // Visão inicial: só uma por pessoa.
    await req('PATCH', `/api/visoes/${a.corpo.id}/ajustes`, {
      inicial: true,
      mostrarComoAba: false,
    });
    dados = await lista();
    expect(dados.visoes.map((v) => [v.nome, v.inicial, v.mostrarComoAba])).toEqual([
      ['Todas por valor', false, true],
      ['Avarias F3', true, false],
    ]);

    expect((await req('DELETE', `/api/visoes/${b.corpo.id}`)).status).toBe(200);
    expect(await nomes()).toEqual(['Avarias F3']);
  });

  it('publicar para um cargo ou para todos exige "Publicar visões"', async () => {
    await entrar('ana@exemplo.com');
    const r = await req('POST', '/api/visoes', { nome: 'X', filtros: {}, alcance: 'todos' });
    expect(r.status).toBe(403);
    expect(r.corpo.erro).toContain('Publicar visões');

    // O Administrador publica: uma para todos e uma para Gestão.
    await entrar('admin@exemplo.com.br');
    const dados = await lista();
    expect(dados.podePublicar).toBe(true);
    expect(dados.cargos.map((c) => c.nome)).toEqual(['Administrador', 'Gestão', 'Operação']);
    expect(
      (await req('POST', '/api/visoes', { nome: 'Sem cargo', filtros: {}, alcance: 'cargo' }))
        .status,
    ).toBe(400);
    const todos = await req<{ id: number }>('POST', '/api/visoes', {
      nome: 'Paradas há mais de 30 dias',
      filtros: { aba: 'paradas' },
      alcance: 'todos',
    });
    const gestao = await req<{ id: number }>('POST', '/api/visoes', {
      nome: 'Rejeições do mês',
      filtros: { tipo: 'rejeicao' },
      alcance: 'cargo',
      cargoId: 3,
    });

    await entrar('ana@exemplo.com');
    expect((await lista()).visoes).toMatchObject([
      { nome: 'Paradas há mais de 30 dias', minha: false, dono: 'Natã Barbosa', cargo: null },
    ]);
    // Ana não exclui nem renomeia a publicada; só esconde.
    expect((await req('DELETE', `/api/visoes/${todos.corpo.id}`)).status).toBe(403);
    expect((await req('PATCH', `/api/visoes/${todos.corpo.id}`, { nome: 'X' })).status).toBe(403);
    await req('PATCH', `/api/visoes/${todos.corpo.id}/ajustes`, { mostrarComoAba: false });
    expect((await lista()).visoes[0].mostrarComoAba).toBe(false);
    // A visão do cargo Gestão não aparece para Operação.
    expect((await req('PATCH', `/api/visoes/${gestao.corpo.id}/ajustes`, {})).status).toBe(404);

    await entrar('rui@exemplo.com');
    expect(await nomes()).toEqual(['Paradas há mais de 30 dias', 'Rejeições do mês']);
    // O que Ana escondeu continua aparecendo para os outros.
    expect((await lista()).visoes[0].mostrarComoAba).toBe(true);

    // Painel Admin: lista as publicadas e exclui (com auditoria).
    await entrar('admin@exemplo.com.br');
    const publicadas = await req<{ visoes: { nome: string; cargo: string | null }[] }>(
      'GET',
      '/api/visoes/publicadas',
    );
    expect(publicadas.corpo.visoes.map((v) => [v.nome, v.cargo])).toEqual([
      ['Paradas há mais de 30 dias', null],
      ['Rejeições do mês', 'Gestão'],
    ]);
    expect((await req('DELETE', `/api/visoes/${gestao.corpo.id}`)).status).toBe(200);
    const auditoria = await amb.db
      .prepare(`select acao from auditoria where entidade = 'visao' order by id`)
      .all<{ acao: string }>();
    expect(auditoria.results.map((r) => r.acao)).toEqual([
      'visao.publicada',
      'visao.publicada',
      'visao.excluida',
    ]);

    await entrar('ana@exemplo.com');
    expect((await req('GET', '/api/visoes/publicadas')).status).toBe(403);
  });

  it('contador das abas: quantas notas cada visão mostra, só as que são aba', async () => {
    // Duas notas de exemplo (falta e avaria), lançadas pelo administrador.
    await req('POST', '/api/leitura/chave', {
      chave: '42260979379491002399550010030000011100000014',
    });
    await req('POST', '/api/leitura/chave', {
      chave: '42260979379491002399550010030000021100000020',
    });
    const lancadas = await req('POST', '/api/lancamentos', {
      notas: [
        { chave: '42260979379491002399550010030000011100000014' },
        { chave: '42260979379491002399550010030000021100000020' },
      ],
    });
    expect(lancadas.status).toBe(201);

    await entrar('ana@exemplo.com');
    const avarias = await req<{ id: number }>('POST', '/api/visoes', {
      nome: 'Avarias',
      filtros: { tipo: 'avaria' },
    });
    const todas = await req<{ id: number }>('POST', '/api/visoes', {
      nome: 'Todas',
      filtros: { aba: 'todas', busca: 'teste' },
    });
    const escondida = await req<{ id: number }>('POST', '/api/visoes', {
      nome: 'Escondida',
      filtros: { aba: 'arquivadas' },
      mostrarComoAba: false,
    });
    const { corpo } = await req<{ contadores: Record<string, number> }>(
      'GET',
      '/api/visoes/contadores',
    );
    expect(corpo.contadores).toEqual({
      [avarias.corpo.id]: 1,
      [todas.corpo.id]: 2,
    });
    expect(corpo.contadores[escondida.corpo.id]).toBeUndefined();
  });

  it('"Salvar alterações" troca filtros e modo; só quem criou, com auditoria se publicada', async () => {
    const { corpo: criada } = await req<{ id: number }>('POST', '/api/visoes', {
      nome: 'Paradas',
      filtros: { aba: 'paradas' },
      alcance: 'todos',
    });
    const r = await req('PUT', `/api/visoes/${criada.id}/filtros`, {
      filtros: { aba: 'paradas', tipo: 'falta', colunas: ['tipo'], pagina: 4 },
      layout: 'quadro',
    });
    expect(r.status).toBe(200);
    const visao = (await lista()).visoes.find((v) => v.id === criada.id)!;
    expect(visao.filtros).toMatchObject({ aba: 'paradas', tipo: 'falta', colunas: ['tipo'] });
    expect(visao.filtros).not.toHaveProperty('pagina');
    expect((visao as Visao & { layout: string }).layout).toBe('quadro');

    const auditoria = await amb.db
      .prepare("select count(*) as total from auditoria where acao = 'visao.alterada'")
      .first<{ total: number }>();
    expect(auditoria?.total).toBe(1);

    // Quem só vê a publicada não muda o que ela mostra.
    await entrar('ana@exemplo.com');
    const negado = await req('PUT', `/api/visoes/${criada.id}/filtros`, {
      filtros: { aba: 'todas' },
      layout: 'tabela',
    });
    expect(negado.status).toBe(403);
    expect(negado.corpo.erro).toMatch(/Só quem criou/);
    expect(
      (await req('PUT', '/api/visoes/9999/filtros', { filtros: {}, layout: 'tabela' })).status,
    ).toBe(404);
  });
});
