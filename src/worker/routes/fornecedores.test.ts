import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

type Resposta = { id?: number; erro?: string };

async function post(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Resposta };
}

async function patch(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'PATCH', json });
  return { status: r.status, corpo: (await r.json()) as Resposta };
}

let filialF3: number;
let joao: number;
let marina: number;

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await post('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Admin' });
  filialF3 = (
    await post('/api/filiais', {
      codigo: 'F3',
      nome: 'Filial 3 – Brusque',
      cnpj: '12.140.895/0004-91',
      cidade: 'Brusque',
      uf: 'SC',
    })
  ).corpo.id!;
  joao = (await post('/api/comerciais', { nome: 'João Lima', email: 'joao@transben.com.br' })).corpo
    .id!;
  marina = (
    await post('/api/comerciais', { nome: 'Marina Costa', email: 'marina@transben.com.br' })
  ).corpo.id!;
});

afterEach(() => amb.encerrar());

const valeAzul = { cnpj: '11.222.333/0001-81', razaoSocial: 'Têxtil Vale Azul Ltda' };
const valeAzulCuritiba = { cnpj: '11.222.333/0002-62', razaoSocial: 'Têxtil Vale Azul Ltda' };
const alertaPadrao = { desligado: false, prazoDias: null, prazoPorTipo: null, frequencia: null };

function atendimento(extra: object = {}) {
  return {
    filialId: filialF3,
    comercialIds: [joao],
    emails: ['logistica@valeazul.com.br'],
    copiaContatos: false,
    freetimeDias: null,
    alerta: alertaPadrao,
    ativo: true,
    ...extra,
  };
}

type Lista = {
  padroes: { freetimeDias: number; alertaPrazoDias: number };
  fornecedores: {
    id: number;
    incompleto: boolean;
    copiaContatos: boolean;
    filial: { codigo: string } | null;
    comerciais: { nome: string }[];
  }[];
};

async function listar() {
  return (await (await amb.requisitar('/api/fornecedores')).json()) as Lista;
}

describe('fornecedores', () => {
  it('cadastro manual nasce incompleto, com a cópia desligada e os padrões gerais', async () => {
    const { status, corpo } = await post('/api/fornecedores', valeAzul);
    expect(status).toBe(201);

    const { padroes, fornecedores } = await listar();
    expect(padroes).toMatchObject({ freetimeDias: 15, alertaPrazoDias: 30 });
    expect(fornecedores[0]).toMatchObject({
      id: corpo.id,
      incompleto: true,
      copiaContatos: false,
      filial: null,
    });
  });

  it('não aceita CNPJ repetido e informa qual é o cadastro', async () => {
    const { corpo } = await post('/api/fornecedores', valeAzul);
    const repetido = await post('/api/fornecedores', valeAzul);
    expect(repetido.status).toBe(409);
    expect(repetido.corpo).toEqual({
      erro: 'Já existe um fornecedor com este CNPJ.',
      id: corpo.id,
    });
  });

  it('com filial e e-mails fica completo; comerciais aparecem na lista', async () => {
    const { corpo } = await post('/api/fornecedores', valeAzul);
    expect((await patch(`/api/fornecedores/${corpo.id}`, atendimento())).status).toBe(200);

    const [f] = (await listar()).fornecedores;
    expect(f).toMatchObject({ incompleto: false, filial: { codigo: 'F3' } });
    expect(f.comerciais.map((c) => c.nome)).toEqual(['João Lima']);
  });

  it('mostra as outras unidades da mesma empresa (raiz do CNPJ)', async () => {
    const { corpo } = await post('/api/fornecedores', valeAzul);
    await post('/api/fornecedores', valeAzulCuritiba);
    await post('/api/fornecedores', { cnpj: '22.333.444/0001-81', razaoSocial: 'Outra' });

    const ficha = (await (await amb.requisitar(`/api/fornecedores/${corpo.id}`)).json()) as {
      outrasUnidades: { cnpj: string }[];
    };
    expect(ficha.outrasUnidades.map((u) => u.cnpj)).toEqual(['11222333000262']);
  });

  it('recusa filial inativa e comercial inativo', async () => {
    const { corpo } = await post('/api/fornecedores', valeAzul);
    await patch(`/api/comerciais/${marina}`, {
      nome: 'Marina Costa',
      email: 'marina@transben.com.br',
      ativo: false,
    });
    const comInativo = await patch(
      `/api/fornecedores/${corpo.id}`,
      atendimento({ comercialIds: [marina] }),
    );
    expect(comInativo.corpo.erro).toBe('Escolha apenas comerciais ativos.');
  });

  it('dados da nota: editáveis no cadastro manual, travados depois do XML', async () => {
    const { corpo } = await post('/api/fornecedores', valeAzul);
    const dadosNota = { razaoSocial: 'Têxtil Vale Azul S.A.', cidade: 'Brusque', uf: 'SC' };
    expect((await patch(`/api/fornecedores/${corpo.id}`, atendimento({ dadosNota }))).status).toBe(
      200,
    );

    await amb.db.prepare('update fornecedores set dados_do_xml = 1').run();
    expect((await patch(`/api/fornecedores/${corpo.id}`, atendimento({ dadosNota }))).status).toBe(
      409,
    );
  });

  it('guarda prazos próprios e registra na auditoria', async () => {
    const { corpo } = await post('/api/fornecedores', valeAzul);
    const alerta = {
      desligado: false,
      prazoDias: null,
      prazoPorTipo: { falta: 10, avaria: 20, rejeicao: null },
      frequencia: 'semanal',
    };
    await patch(`/api/fornecedores/${corpo.id}`, atendimento({ freetimeDias: 20, alerta }));
    const ficha = (await (await amb.requisitar(`/api/fornecedores/${corpo.id}`)).json()) as {
      fornecedor: { freetimeDias: number; alerta: typeof alerta };
    };
    expect(ficha.fornecedor).toMatchObject({ freetimeDias: 20, alerta });

    const { results } = await amb.db
      .prepare("select acao from auditoria where entidade = 'fornecedor' order by id")
      .all<{ acao: string }>();
    expect(results.map((r) => r.acao)).toEqual(['fornecedor.criado', 'fornecedor.alterado']);
  });
});

describe('vínculos com filiais e comerciais', () => {
  it('filial com fornecedores não pode ser inativada', async () => {
    const { corpo } = await post('/api/fornecedores', valeAzul);
    await patch(`/api/fornecedores/${corpo.id}`, atendimento());

    const filial = {
      codigo: 'F3',
      nome: 'Filial 3 – Brusque',
      cnpj: '12.140.895/0004-91',
      cidade: 'Brusque',
      uf: 'SC',
      ativa: false,
    };
    const resposta = await patch(`/api/filiais/${filialF3}`, filial);
    expect(resposta.status).toBe(409);
    expect(resposta.corpo.erro).toMatch(/1 fornecedor é atendido por esta filial/);

    const filiais = (await (await amb.requisitar('/api/filiais')).json()) as {
      filiais: { fornecedores: number }[];
    };
    expect(filiais.filiais[0].fornecedores).toBe(1);
  });

  it('ao inativar um comercial, outro assume os fornecedores', async () => {
    const { corpo } = await post('/api/fornecedores', valeAzul);
    await patch(`/api/fornecedores/${corpo.id}`, atendimento());
    const dadosJoao = { nome: 'João Lima', email: 'joao@transben.com.br', ativo: false };

    const semSubstituto = await patch(`/api/comerciais/${joao}`, dadosJoao);
    expect(semSubstituto.status).toBe(409);

    expect(
      (await patch(`/api/comerciais/${joao}`, { ...dadosJoao, substitutoId: marina })).status,
    ).toBe(200);
    const [f] = (await listar()).fornecedores;
    expect(f.comerciais.map((c) => c.nome)).toEqual(['Marina Costa']);
  });

  it('o comercial escolhe os fornecedores que atende', async () => {
    const { corpo } = await post('/api/fornecedores', valeAzul);
    await patch(`/api/comerciais/${marina}`, {
      nome: 'Marina Costa',
      email: 'marina@transben.com.br',
      fornecedorIds: [corpo.id],
    });
    const comerciais = (await (await amb.requisitar('/api/comerciais')).json()) as {
      comerciais: { nome: string; fornecedores: { razaoSocial: string }[] }[];
    };
    const m = comerciais.comerciais.find((c) => c.nome === 'Marina Costa')!;
    expect(m.fornecedores.map((f) => f.razaoSocial)).toEqual(['Têxtil Vale Azul Ltda']);
  });
});
