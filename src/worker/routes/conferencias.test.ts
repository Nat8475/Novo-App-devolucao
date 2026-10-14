import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarDb } from '../db/cliente';
import {
  auditoria,
  lancamentos,
  notas,
  produtos,
  produtosGtins,
  transferencias,
  transferenciasNotas,
} from '../db/schema';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;
let fornecedorId: number;
let transferenciaId: number;

// QR do exemplo dos requisitos (GTIN 17896459704572, série 2942) e outras caixas do mesmo GTIN.
const QR_2942 = '305B03234784464000000B7E';
const QR_2943 = '305B03234784464000000B7F';
const GTIN = '17896459704572';

async function req(caminho: string, method = 'GET', json?: object) {
  const r = await amb.requisitar(caminho, { method, json });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- respostas lidas só nos testes
  return { status: r.status, corpo: (await r.json()) as Record<string, any> };
}

/** Transferência com uma NFD de 2 itens, inserida direto no banco (a API é de outra área). */
async function criarTransferencia() {
  const db = criarDb(amb.db);
  const lancamento = await db.insert(lancamentos).values({ usuarioId: 1 }).returning().get();
  const nota = await db
    .insert(notas)
    .values({
      lancamentoId: lancamento.id,
      chave: null,
      documento: 'nfd',
      tipo: 'falta',
      status: 'em-transferencia',
      numero: 3202880,
      serie: 1,
      emissao: new Date(),
      cnpjEmitente: '79379491000850',
      fornecedorId,
      valorCentavos: 10000,
      criadoPor: 1,
      volumes: 3,
      itens: [
        {
          codigo: '445612-1',
          descricao: 'Escorredor louças 41cm',
          variacao: '',
          quantidade: 12,
          unidade: 'PC',
          valor: 1,
        },
        {
          codigo: '445613-1',
          descricao: 'Porta-talheres inox',
          variacao: '',
          quantidade: 4,
          unidade: 'PC',
          valor: 1,
        },
      ],
    })
    .returning()
    .get();
  const t = await db
    .insert(transferencias)
    .values({ fornecedorId, tipoFrete: 'Frota própria', agendadaPara: new Date(), criadoPor: 1 })
    .returning()
    .get();
  await db.insert(transferenciasNotas).values({ transferenciaId: t.id, notaId: nota.id });
  return t.id;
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
  transferenciaId = await criarTransferencia();
});

afterEach(() => amb.encerrar());

const leitura = (idCliente: string, codigo: string) => ({ idCliente, codigo, lidaEm: Date.now() });

describe('conferência por bipagem', () => {
  it('lista, inicia e retoma a conferência, com a linha do tempo', async () => {
    const lista = await req('/api/conferencias');
    expect(lista.corpo.transferencias).toMatchObject([
      { id: transferenciaId, codigo: 'TR-000001', nfds: 1, caixas: 3, conferencia: null },
    ]);

    const inicio = await req('/api/conferencias', 'POST', { transferenciaId });
    expect(inicio.status).toBe(201);
    const retomada = await req('/api/conferencias', 'POST', { transferenciaId });
    expect(retomada.corpo).toEqual({ id: inicio.corpo.id, retomada: true });

    const eventos = await criarDb(amb.db)
      .select()
      .from(auditoria)
      .where(
        and(eq(auditoria.entidade, 'transferencia'), eq(auditoria.acao, 'conferencia.iniciada')),
      );
    expect(eventos).toHaveLength(1);
    expect(eventos[0].depois).toMatchObject({ detalhe: 'por Admin' });
  });

  it('GTIN novo: liga ao item, conta as caixas, avisa repetida e é idempotente', async () => {
    const { id } = (await req('/api/conferencias', 'POST', { transferenciaId })).corpo;

    const primeira = await req(`/api/conferencias/${id}/leituras`, 'POST', {
      leituras: [leitura('aparelho-0001', QR_2942)],
    });
    expect(primeira.corpo.situacoes).toEqual({ 'aparelho-0001': 'desconhecida' });
    expect(primeira.corpo.resumo.gtinsDesconhecidos).toEqual([GTIN]);

    const ligada = await req(`/api/conferencias/${id}/vincular`, 'POST', {
      gtin: GTIN,
      codigoItem: '445612-1',
      pecasPorCaixa: 6,
    });
    expect(ligada.status).toBe(200);
    expect(ligada.corpo.resumo.gtinsDesconhecidos).toEqual([]);

    // Produto criado no catálogo do fornecedor, com o GTIN.
    const db = criarDb(amb.db);
    const produto = await db.select().from(produtos).get();
    expect(produto).toMatchObject({ fornecedorId, codigo: '445612-1', pecasPorEmbalagem: 6 });
    expect(await db.select().from(produtosGtins)).toMatchObject([{ gtin: GTIN }]);

    // Reenvio (fila sem internet) não grava de novo; mesma caixa é repetida; outra caixa conta.
    const segunda = await req(`/api/conferencias/${id}/leituras`, 'POST', {
      leituras: [
        leitura('aparelho-0001', QR_2942),
        leitura('aparelho-0002', QR_2942),
        leitura('aparelho-0003', QR_2943),
        leitura('aparelho-0004', 'nada a ver'),
      ],
    });
    expect(segunda.corpo.situacoes).toEqual({
      'aparelho-0001': 'contada',
      'aparelho-0002': 'repetida',
      'aparelho-0003': 'contada',
      'aparelho-0004': 'invalida',
    });
    const escorredor = segunda.corpo.resumo.linhas.find(
      (l: { codigo: string }) => l.codigo === '445612-1',
    );
    expect(escorredor).toMatchObject({ caixas: 2, conferido: 12, esperado: 12, diferenca: 0 });
    expect(segunda.corpo.resumo.repetidas).toBe(1);
  });

  it('peças manuais e conclusão com divergência na linha do tempo', async () => {
    const { id } = (await req('/api/conferencias', 'POST', { transferenciaId })).corpo;
    const manual = await req(`/api/conferencias/${id}/leituras`, 'POST', {
      leituras: [
        {
          idCliente: 'manual-00001',
          lidaEm: Date.now(),
          manual: true,
          codigoItem: '445613-1',
          pecas: 3,
          motivo: 'Peças soltas no pallet',
        },
      ],
    });
    expect(manual.corpo.situacoes).toEqual({ 'manual-00001': 'manual' });

    const fim = await req(`/api/conferencias/${id}/concluir`, 'POST', { observacao: '' });
    expect(fim.corpo).toMatchObject({ ok: true, divergente: true });
    expect(fim.corpo.detalhe).toBe('Faltam 13 peças em 2 itens (0 de 3 caixas)');

    const evento = await criarDb(amb.db)
      .select()
      .from(auditoria)
      .where(eq(auditoria.acao, 'conferencia.divergente'))
      .get();
    expect(evento).toMatchObject({
      entidade: 'transferencia',
      entidadeId: String(transferenciaId),
    });

    const depois = await req(`/api/conferencias/${id}/leituras`, 'POST', {
      leituras: [leitura('aparelho-0009', QR_2942)],
    });
    expect(depois.status).toBe(409);

    // A lista mostra a última conferência como concluída com divergência.
    const lista = await req('/api/conferencias');
    expect(lista.corpo.transferencias[0].conferencia).toMatchObject({
      status: 'concluida',
      divergente: true,
    });
  });
});
