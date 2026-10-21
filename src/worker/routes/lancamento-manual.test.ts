import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';

type Corpo = Record<string, unknown> & { erro?: string };

async function post(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

let fornecedorId: number;

const manual = (extra: object = {}) =>
  post('/api/lancamentos/manual', {
    numero: 3210455,
    serie: 1,
    emissao: '2026-10-10',
    tipo: 'avaria',
    fornecedorId,
    nfOrigem: 7902,
    volumes: 8,
    pesoBruto: 42.5,
    valorTotal: 3480,
    motivo: 'Embalagem danificada',
    pallets: 1,
    observacoes: 'Meu DANFE sem resposta da SEFAZ desde as 9h.',
    ...extra,
  });

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await post('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
  fornecedorId = (
    await post('/api/fornecedores', {
      cnpj: '22.333.444/0001-81',
      razaoSocial: 'Metalúrgica Serra Leste',
    })
  ).corpo.id as number;
});

afterEach(() => amb.encerrar());

describe('lançamento manual', () => {
  it('lança a nota digitada, marcada como manual', async () => {
    const { status, corpo } = await manual({
      itens: [{ descricao: 'Escorredor de louças', quantidade: 12, valor: 3480 }],
    });
    expect(status).toBe(201);
    expect(corpo).toMatchObject({
      codigo: 'LAN-000001',
      notas: [
        {
          chave: null,
          numero: 3210455,
          tipo: 'avaria',
          status: 'pendente',
          valorCentavos: 348000,
          fornecedor: { id: fornecedorId, novo: false, incompleto: true },
        },
      ],
    });
    const nota = await amb.db
      .prepare('select manual, documento, cnpj_emitente, nf_origem, itens, peso_bruto from notas')
      .first<Record<string, string | number>>();
    // Sem a chave, o emitente da NFD é o CNPJ emissor da Havan (configuração).
    expect(nota).toMatchObject({
      manual: 1,
      documento: 'nfd',
      cnpj_emitente: '79379491002399',
      peso_bruto: 42.5,
    });
    expect(JSON.parse(String(nota!.nf_origem))).toMatchObject({ numero: 7902, serie: null });
    expect(JSON.parse(String(nota!.itens))).toHaveLength(1);
  });

  it('bloqueia a mesma NFD sem chave (nº + série) e com a chave', async () => {
    expect((await manual()).status).toBe(201);
    const repetida = await manual();
    expect(repetida.status).toBe(409);
    expect(repetida.corpo.erro).toMatch(/já foi lançada em .* por Ana Souza/);

    // Lida e lançada pela chave; depois, a mesma nota no manual (com ou sem chave) é bloqueada.
    await post('/api/leitura/chave', { chave: CHAVE_FALTA });
    await post('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
    expect((await manual({ chave: CHAVE_FALTA, numero: 3000001 })).status).toBe(409);
    expect((await manual({ numero: 3000001 })).status).toBe(409);
  });

  it('rejeição: emitente é o fornecedor; motivo obrigatório', async () => {
    expect((await manual({ tipo: 'rejeicao', motivo: '' })).status).toBe(400);
    const { status } = await manual({ tipo: 'rejeicao', motivo: 'MERCADORIA EM DESACORDO' });
    expect(status).toBe(201);
    const nota = await amb.db
      .prepare('select documento, cnpj_emitente from notas')
      .first<Record<string, string>>();
    expect(nota).toEqual({ documento: 'nf-venda', cnpj_emitente: '22333444000181' });
    // A mesma NF de venda do mesmo fornecedor é repetição.
    expect((await manual({ tipo: 'rejeicao', motivo: 'X' })).status).toBe(409);
  });

  it('confere a chave com o tipo e o fornecedor', async () => {
    // Chave de NFD da Havan como rejeição: o CNPJ não é o do fornecedor.
    const r = await manual({ chave: CHAVE_FALTA, numero: 3000001, tipo: 'rejeicao', motivo: 'X' });
    expect(r.status).toBe(422);
    expect(r.corpo.erro).toMatch(/CNPJ dela tem de ser o do fornecedor/);
  });

  it('fornecedor inativo ou inexistente não lança', async () => {
    expect((await manual({ fornecedorId: 999 })).status).toBe(422);
  });

  it('busca fornecedores ativos por nome ou CNPJ', async () => {
    const porNome = await amb.requisitar('/api/lancamentos/fornecedores?busca=serra');
    expect(((await porNome.json()) as Corpo).fornecedores).toMatchObject([
      { id: fornecedorId, razaoSocial: 'Metalúrgica Serra Leste', incompleto: true },
    ]);
    const porCnpj = await amb.requisitar('/api/lancamentos/fornecedores?busca=22.333.444');
    expect(((await porCnpj.json()) as Corpo).fornecedores).toHaveLength(1);
  });

  it('exige "Lançamento manual"', async () => {
    await post('/api/cargos', { nome: 'Operação', permissoes: ['lancarNfd'] });
    await post('/api/usuarios', { email: 'op@exemplo.com', cargoId: 2 });
    amb.cookies.clear();
    await post('/api/auth/simulado', { email: 'op@exemplo.com' });
    expect((await manual()).status).toBe(403);
  });

  it('grava os campos personalizados da nota e cobra o obrigatório', async () => {
    const doca = (
      await post('/api/campos-personalizados', {
        entidade: 'nota',
        nome: 'Doca',
        tipo: 'numero',
        obrigatorio: true,
      })
    ).corpo.id as number;
    const sem = await manual();
    expect(sem.status).toBe(422);
    expect(sem.corpo.erro).toBe('Preencha o campo "Doca".');
    expect(await amb.db.prepare('select count(*) n from lancamentos').first('n')).toBe(0);

    const errado = await manual({ camposPersonalizados: { [doca]: 'abc' } });
    expect(errado.status).toBe(422);

    expect((await manual({ camposPersonalizados: { [doca]: 4, 999: 'ignorado' } })).status).toBe(
      201,
    );
    const nota = await amb.db
      .prepare('select campos_personalizados v from notas')
      .first<string>('v');
    expect(JSON.parse(nota!)).toEqual({ [doca]: 4 });
  });
});
