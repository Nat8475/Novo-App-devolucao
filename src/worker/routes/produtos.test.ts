import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarDb } from '../db/cliente';
import { auditoria } from '../db/schema';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;
let fornecedorId: number;

async function req(caminho: string, method = 'GET', json?: object) {
  const r = await amb.requisitar(caminho, { method, json });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- respostas lidas só nos testes
  return { status: r.status, corpo: (await r.json()) as Record<string, any> };
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await req('/api/auth/simulado', 'POST', { email: 'admin@exemplo.com.br', nome: 'Admin' });
  fornecedorId = (
    await req('/api/fornecedores', 'POST', {
      cnpj: '11.222.333/0001-81',
      razaoSocial: 'Metalúrgica Serra Leste',
    })
  ).corpo.id;
});

afterEach(() => amb.encerrar());

describe('catálogo de produtos', () => {
  it('cria, lista, altera os GTINs e exclui, com auditoria', async () => {
    const criado = await req('/api/produtos', 'POST', {
      fornecedorId,
      codigo: '445614-1',
      descricao: 'Escorredor louças 50cm',
      pecasPorEmbalagem: 4,
      gtins: ['17896459704596', '7896459704575'],
    });
    expect(criado.status).toBe(201);

    const lista = await req(`/api/produtos?fornecedorId=${fornecedorId}`);
    expect(lista.corpo.produtos).toMatchObject([
      {
        codigo: '445614-1',
        pecasPorEmbalagem: 4,
        gtins: ['07896459704575', '17896459704596'],
        ultimoVinculo: { por: 'Admin' },
        nfds: 0,
      },
    ]);

    const alterado = await req(`/api/produtos/${criado.corpo.id}`, 'PATCH', {
      descricao: 'Escorredor louças 50cm',
      pecasPorEmbalagem: 6,
      gtins: ['17896459704596'],
    });
    expect(alterado.status).toBe(200);
    expect((await req('/api/produtos')).corpo.produtos[0].gtins).toEqual(['17896459704596']);

    expect((await req(`/api/produtos/${criado.corpo.id}`, 'DELETE')).status).toBe(200);
    const acoes = await criarDb(amb.db)
      .select({ acao: auditoria.acao })
      .from(auditoria)
      .where(eq(auditoria.entidade, 'produto'));
    expect(acoes.map((a) => a.acao)).toEqual([
      'produto.criado',
      'produto.alterado',
      'produto.excluido',
    ]);
  });

  it('recusa GTIN inválido, código repetido e GTIN de outro produto', async () => {
    const invalido = await req('/api/produtos', 'POST', {
      fornecedorId,
      codigo: '1-1',
      gtins: ['17896459704573'],
    });
    expect(invalido.status).toBe(400);

    await req('/api/produtos', 'POST', { fornecedorId, codigo: '1-1', gtins: ['17896459704572'] });
    const repetido = await req('/api/produtos', 'POST', { fornecedorId, codigo: '1-1' });
    expect(repetido.status).toBe(409);
    const outro = await req('/api/produtos', 'POST', {
      fornecedorId,
      codigo: '2-1',
      gtins: ['17896459704572'],
    });
    expect(outro.status).toBe(409);
    expect(outro.corpo.erro).toContain('1-1');
  });
});
