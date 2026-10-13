import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

type Resultado = {
  termo: string;
  notas: { id: number; numero: number; tipo: string; status: string; razaoSocial: string }[];
  fornecedores: { id: number; razaoSocial: string; cnpj: string; notas: number }[];
};

async function post(caminho: string, json: object) {
  return amb.requisitar(caminho, { method: 'POST', json });
}

async function buscar(q: string) {
  const r = await amb.requisitar(`/api/busca?q=${encodeURIComponent(q)}`);
  return { status: r.status, corpo: (await r.json()) as Resultado };
}

function entrar(email: string) {
  return post('/api/auth/simulado', { email, nome: email });
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await entrar('admin@exemplo.com.br');
  await post('/api/leitura/chave', { chave: CHAVE_FALTA });
  await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
  await post('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA }] });
  await post('/api/fornecedores', {
    cnpj: '55.666.777/0001-81',
    razaoSocial: 'Têxtil Vale Azul Ltda',
  });
});

afterEach(() => amb.encerrar());

describe('busca rápida', () => {
  it('acha fornecedor e notas pelo nome, sem diferenciar acentos nem maiúsculas', async () => {
    const { corpo } = await buscar('textil AZUL');
    expect(corpo.termo).toBe('texto');
    expect(corpo.fornecedores).toMatchObject([
      { razaoSocial: 'Têxtil Vale Azul Ltda', cnpj: '55666777000181', notas: 0 },
    ]);
    expect(corpo.notas).toEqual([]);

    const teste = await buscar('teste falta');
    expect(teste.corpo.notas).toMatchObject([
      { numero: 3000001, tipo: 'falta', razaoSocial: 'FORNECEDOR TESTE FALTA LTDA' },
    ]);
    expect(teste.corpo.fornecedores).toMatchObject([{ notas: 1 }]);
  });

  it('número da nota exato vem primeiro', async () => {
    const { corpo } = await buscar('3.000.002');
    expect(corpo.notas[0]).toMatchObject({ numero: 3000002, tipo: 'avaria' });
    const parcial = await buscar('300000');
    expect(parcial.corpo.notas.map((n) => n.numero).sort()).toEqual([3000001, 3000002]);
  });

  it('a chave lida do DANFE acha só a nota dela', async () => {
    const { corpo } = await buscar(CHAVE_AVARIA);
    expect(corpo.termo).toBe('chave');
    expect(corpo.notas).toMatchObject([{ numero: 3000002 }]);
    expect(corpo.fornecedores).toEqual([]);
  });

  it('curingas do LIKE são texto comum', async () => {
    expect((await buscar('%%')).corpo.fornecedores).toEqual([]);
    expect((await buscar('__')).corpo.notas).toEqual([]);
  });

  it('texto curto não consulta nada', async () => {
    expect((await buscar('a')).corpo).toEqual({ termo: 'vazio', notas: [], fornecedores: [] });
  });

  it('cada grupo só aparece para quem pode consultá-lo', async () => {
    const cargo = await post('/api/cargos', { nome: 'Lançador', permissoes: ['lancarNfd'] });
    const { id: cargoId } = (await cargo.json()) as { id: number };
    await post('/api/usuarios', { email: 'lanca@exemplo.com.br', cargoId });
    await entrar('lanca@exemplo.com.br');

    const { status, corpo } = await buscar('teste');
    expect(status).toBe(200);
    expect(corpo.notas).toHaveLength(2);
    expect(corpo.fornecedores).toEqual([]);
  });

  it('exige login', async () => {
    await post('/api/auth/sair', {});
    expect((await buscar('teste')).status).toBe(401);
  });
});
