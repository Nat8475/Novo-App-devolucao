import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await amb.requisitar('/api/auth/simulado', {
    method: 'POST',
    json: { email: 'admin@exemplo.com.br', nome: 'Admin' },
  });
});

afterEach(() => amb.encerrar());

const matriz = {
  codigo: 'Matriz',
  nome: 'Matriz – Barra Velha',
  cnpj: '12.140.895/0001-49',
  endereco: 'BR-101, km 83',
  cidade: 'Barra Velha',
  uf: 'SC',
  emails: ['operacao@transben.com.br'],
  matriz: true,
};

const brusque = {
  codigo: 'F3',
  nome: 'Filial 3 – Brusque',
  cnpj: '12.140.895/0004-91',
  cidade: 'Brusque',
  uf: 'SC',
  emails: ['Expedicao.F3@transben.com.br', 'gerencia.f3@transben.com.br'],
};

async function criar(dados: object) {
  const resposta = await amb.requisitar('/api/filiais', { method: 'POST', json: dados });
  return {
    status: resposta.status,
    corpo: (await resposta.json()) as { id?: number; erro?: string },
  };
}

async function listar() {
  const resposta = await amb.requisitar('/api/filiais');
  return (
    (await resposta.json()) as {
      filiais: {
        id: number;
        codigo: string;
        cnpj: string;
        emails: string[];
        matriz: boolean;
        ativa: boolean;
      }[];
    }
  ).filiais;
}

const alterar = (id: number, dados: object) =>
  amb.requisitar(`/api/filiais/${id}`, { method: 'PATCH', json: dados });

describe('filiais', () => {
  it('cadastra e lista a Matriz primeiro, com CNPJ em dígitos e e-mails em minúsculas', async () => {
    expect((await criar(brusque)).status).toBe(201);
    expect((await criar(matriz)).status).toBe(201);

    const [primeira, segunda] = await listar();
    expect(primeira).toMatchObject({ codigo: 'Matriz', matriz: true, cnpj: '12140895000149' });
    expect(segunda).toMatchObject({
      codigo: 'F3',
      emails: ['expedicao.f3@transben.com.br', 'gerencia.f3@transben.com.br'],
      ativa: true,
    });
  });

  it('só uma Matriz: marcar outra desmarca a anterior', async () => {
    const { corpo: m } = await criar(matriz);
    const { corpo: f3 } = await criar(brusque);
    expect((await alterar(f3.id!, { ...brusque, matriz: true })).status).toBe(200);

    const lista = await listar();
    expect(lista.find((f) => f.id === f3.id)?.matriz).toBe(true);
    expect(lista.find((f) => f.id === m.id)?.matriz).toBe(false);
  });

  it('não deixa desmarcar a Matriz sem escolher outra', async () => {
    const { corpo } = await criar(matriz);
    const resposta = await alterar(corpo.id!, { ...matriz, matriz: false });
    expect(resposta.status).toBe(409);
  });

  it('não repete código nem CNPJ', async () => {
    await criar(brusque);
    expect((await criar({ ...brusque, cnpj: '12.140.895/0001-49' })).corpo.erro).toBe(
      'Já existe uma filial com este código.',
    );
    expect((await criar({ ...brusque, codigo: 'F9' })).corpo.erro).toBe(
      'Já existe uma filial com este CNPJ.',
    );
  });

  it('recusa CNPJ inválido', async () => {
    const { status, corpo } = await criar({ ...brusque, cnpj: '12.140.895/0004-90' });
    expect(status).toBe(400);
    expect(corpo.erro).toMatch(/CNPJ inválido/);
  });

  it('inativa (não exclui) e registra na auditoria', async () => {
    const { corpo } = await criar(brusque);
    expect((await alterar(corpo.id!, { ...brusque, ativa: false })).status).toBe(200);
    expect((await listar())[0].ativa).toBe(false);
    const { results } = await amb.db
      .prepare("select acao from auditoria where entidade = 'filial' order by id")
      .all<{ acao: string }>();
    expect(results.map((r) => r.acao)).toEqual(['filial.criada', 'filial.alterada']);
  });

  it('sem a permissão de cadastro não altera', async () => {
    await amb.requisitar('/api/cargos', {
      method: 'POST',
      json: { nome: 'Consulta', permissoes: ['consultar'] },
    });
    await amb.requisitar('/api/usuarios', {
      method: 'POST',
      json: { email: 'leitor@exemplo.com', cargoId: 2 },
    });
    amb.cookies.clear();
    await amb.requisitar('/api/auth/simulado', {
      method: 'POST',
      json: { email: 'leitor@exemplo.com' },
    });
    expect((await amb.requisitar('/api/filiais')).status).toBe(200);
    expect((await criar(brusque)).status).toBe(403);
  });
});

describe('comerciais', () => {
  const criarComercial = async (dados: object) => {
    const resposta = await amb.requisitar('/api/comerciais', { method: 'POST', json: dados });
    return {
      status: resposta.status,
      corpo: (await resposta.json()) as { id?: number; erro?: string },
    };
  };

  it('cadastra, lista ativos primeiro e não repete e-mail', async () => {
    await criarComercial({ nome: 'Carlos Mendes', email: 'carlos@transben.com.br', ativo: false });
    expect(
      (await criarComercial({ nome: 'João Lima', email: 'Joao.Lima@transben.com.br' })).status,
    ).toBe(201);
    expect(
      (await criarComercial({ nome: 'Outro João', email: 'joao.lima@transben.com.br' })).status,
    ).toBe(409);

    const resposta = await amb.requisitar('/api/comerciais');
    const { comerciais } = (await resposta.json()) as {
      comerciais: { nome: string; email: string; ativo: boolean }[];
    };
    expect(comerciais.map((c) => c.nome)).toEqual(['João Lima', 'Carlos Mendes']);
    expect(comerciais[0].email).toBe('joao.lima@transben.com.br');
  });

  it('edita e inativa', async () => {
    const { corpo } = await criarComercial({ nome: 'João Lima', email: 'joao@transben.com.br' });
    const resposta = await amb.requisitar(`/api/comerciais/${corpo.id}`, {
      method: 'PATCH',
      json: { nome: 'João P. Lima', email: 'joao@transben.com.br', ativo: false },
    });
    expect(resposta.status).toBe(200);
  });
});
