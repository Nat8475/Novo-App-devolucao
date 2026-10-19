import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarDb } from '../db/cliente';
import {
  conferencias,
  fornecedores,
  lancamentos,
  notas,
  transferencias,
  transferenciasNotas,
  usuarios,
  vendas,
} from '../db/schema';
import { apagarTimbradosSemUso } from '../services/tarefas-timbrado';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;
let ids: { notas: number[]; transferencias: number[]; venda: number };

async function popular() {
  const db = criarDb(amb.db);
  const admin = await db
    .select()
    .from(usuarios)
    .where(eq(usuarios.email, 'admin@exemplo.com.br'))
    .get();
  const usuarioId = admin!.id;
  const [gallo, fiacao] = await db
    .insert(fornecedores)
    .values([
      { cnpj: '11222333000181', raizCnpj: '11222333', razaoSocial: 'Gallo Ltda', origem: 'manual' },
      {
        cnpj: '44555666000181',
        raizCnpj: '44555666',
        razaoSocial: 'Fiação Itajaí S.A.',
        origem: 'manual',
      },
    ])
    .returning({ id: fornecedores.id });
  const lanc = await db.insert(lancamentos).values({ usuarioId }).returning().get();
  const base = {
    lancamentoId: lanc.id,
    documento: 'nfd' as const,
    tipo: 'avaria' as const,
    status: 'pendente' as const,
    serie: 1,
    emissao: new Date(),
    cnpjEmitente: '79379491002399',
    valorCentavos: 198540,
    volumes: 3,
    pallets: 1,
    criadoPor: usuarioId,
  };
  const criadas = await db
    .insert(notas)
    .values([
      { ...base, numero: 24305, fornecedorId: gallo.id, chave: '4'.repeat(44) },
      {
        ...base,
        numero: 3191402,
        fornecedorId: fiacao.id,
        nfOrigem: { chave: null, numero: 66810, serie: 1, cnpjEmitente: '44555666000181' },
      },
      { ...base, numero: 999, fornecedorId: fiacao.id, excluidoEm: new Date() },
    ])
    .returning({ id: notas.id });
  const comum = {
    tipoFrete: 'Cortesia',
    agendadaPara: new Date(Date.UTC(2026, 9, 10, 12)),
    motorista: 'Carlos Eduardo',
    frota: ['2856', '1365'],
    criadoPor: usuarioId,
  };
  const trs = await db
    .insert(transferencias)
    .values([
      { ...comum, fornecedorId: gallo.id },
      { ...comum, fornecedorId: fiacao.id },
    ])
    .returning({ id: transferencias.id });
  await db.insert(transferenciasNotas).values([
    { transferenciaId: trs[0].id, notaId: criadas[0].id },
    { transferenciaId: trs[1].id, notaId: criadas[1].id },
    { transferenciaId: trs[1].id, notaId: criadas[2].id },
  ]);
  await db.insert(conferencias).values({
    transferenciaId: trs[1].id,
    status: 'concluida',
    divergente: true,
    iniciadaPor: usuarioId,
  });
  const venda = await db
    .insert(vendas)
    .values({
      motivo: 'Não compensa devolver',
      valorCentavos: 1450000,
      data: new Date(),
      numeroDocumento: '58112',
      criadoPor: usuarioId,
    })
    .returning()
    .get();
  await db
    .update(notas)
    .set({ vendaId: venda.id, status: 'venda' })
    .where(eq(notas.id, criadas[0].id));
  ids = { notas: criadas.map((n) => n.id), transferencias: trs.map((t) => t.id), venda: venda.id };
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await amb.requisitar('/api/auth/simulado', {
    method: 'POST',
    json: { email: 'admin@exemplo.com.br', nome: 'Admin' },
  });
  await popular();
});

afterEach(() => amb.encerrar());

async function obter<T = Record<string, unknown>>(caminho: string) {
  const resposta = await amb.requisitar(caminho);
  return { status: resposta.status, corpo: (await resposta.json()) as T & { erro?: string } };
}

describe('/api/documentos', () => {
  it('comunicado: fornecedor e NFDs da transferência (sem as da lixeira), texto e empresas', async () => {
    const { status, corpo } = await obter<{
      transferencia: { fornecedor: string; nfds: number[]; codigo: string };
      comunicado: { textoAntes: string; timbrado: string | null };
      empresas: { carimbo: unknown };
    }>(`/api/documentos/comunicado?transferencia=${ids.transferencias[1]}`);
    expect(status).toBe(200);
    expect(corpo.transferencia).toMatchObject({
      fornecedor: 'Fiação Itajaí S.A.',
      nfds: [3191402],
    });
    expect(corpo.comunicado.textoAntes).toMatch(/Venho por meio/);
    expect(corpo.comunicado.timbrado).toBeNull();
    expect(corpo).toHaveProperty('empresas.carimbo');
  });

  it('documento de carga da transferência: notas e conferência', async () => {
    const { corpo } = await obter<{
      transferencia: { notas: { numero: number; nfOrigem: number | null }[]; frota: string[] };
      conferencia: { divergente: boolean };
    }>(`/api/documentos/carga-transferencia?transferencia=${ids.transferencias[1]}`);
    expect(corpo.transferencia.notas).toEqual([
      expect.objectContaining({ numero: 3191402, nfOrigem: 66810 }),
    ]);
    expect(corpo.conferencia.divergente).toBe(true);
  });

  it('carga da venda, protocolo, Ficha 002, relação e etiquetas', async () => {
    const venda = await obter<{ venda: { notas: { numero: number }[] } }>(
      `/api/documentos/carga-venda?venda=${ids.venda}`,
    );
    expect(venda.corpo.venda.notas.map((n) => n.numero)).toEqual([24305]);

    const protocolo = await obter<{ transferencias: { fornecedor: string; nfds: number[] }[] }>(
      `/api/documentos/protocolo?transferencias=${ids.transferencias.join(',')}`,
    );
    expect(protocolo.corpo.transferencias.map((t) => t.nfds)).toEqual([[24305], [3191402]]);

    const ficha = await obter<{ notas: { numero: number; status: string }[] }>(
      `/api/documentos/ficha-002?notas=${ids.notas.join(',')}`,
    );
    expect(ficha.corpo.notas.map((n) => n.numero)).toEqual([24305, 3191402]);

    const relacao = await obter<{ notas: unknown[] }>(
      `/api/documentos/relacao-notas?notas=${ids.notas[1]}`,
    );
    expect(relacao.corpo.notas).toHaveLength(1);

    const etiquetas = await obter<{ modelo: string; etiquetas: { formato: string } }>(
      `/api/documentos/etiquetas?notas=${ids.notas[0]}&modelo=nf`,
    );
    expect(etiquetas.corpo).toMatchObject({ modelo: 'nf', etiquetas: { formato: 'zebra' } });
  });

  it('pedido incompleto e item inexistente', async () => {
    expect((await obter('/api/documentos/etiquetas?notas=1')).status).toBe(400);
    expect((await obter('/api/documentos/ficha-002?notas=999999')).status).toBe(404);
    expect((await obter(`/api/documentos/ficha-002?notas=${ids.notas[2]}`)).status).toBe(404);
  });

  it('exige login', async () => {
    amb.cookies.clear();
    expect((await obter(`/api/documentos/ficha-002?notas=${ids.notas[0]}`)).status).toBe(401);
  });

  it('papel timbrado: envia, grava na configuração e serve a imagem', async () => {
    expect((await amb.requisitar('/api/documentos/timbrado')).status).toBe(404);
    const form = new FormData();
    form.append(
      'arquivo',
      new File([new Uint8Array([137, 80, 78, 71])], 'timbrado.png', { type: 'image/png' }),
    );
    const envio = await amb.requisitar('/api/documentos/timbrado', { method: 'POST', body: form });
    expect(envio.status).toBe(201);
    const { chave } = (await envio.json()) as { chave: string };
    expect(chave).toMatch(/^documentos\/timbrado\/.+\.png$/);

    const salvar = await amb.requisitar('/api/configuracoes/documentos', {
      method: 'PUT',
      json: { comunicado: { timbrado: chave } },
    });
    expect(salvar.status).toBe(200);
    const imagem = await amb.requisitar('/api/documentos/timbrado');
    expect(imagem.status).toBe(200);
    expect(imagem.headers.get('content-type')).toBe('image/png');

    const errado = new FormData();
    errado.append('arquivo', new File(['x'], 'a.txt', { type: 'text/plain' }));
    expect(
      (await amb.requisitar('/api/documentos/timbrado', { method: 'POST', body: errado })).status,
    ).toBe(422);
  });

  it('papel timbrado: apaga a imagem trocada e as enviadas sem salvar', async () => {
    const enviar = async () => {
      const form = new FormData();
      form.append('arquivo', new File([new Uint8Array([1])], 't.png', { type: 'image/png' }));
      const r = await amb.requisitar('/api/documentos/timbrado', { method: 'POST', body: form });
      return ((await r.json()) as { chave: string }).chave;
    };
    const salvar = (timbrado: string | null) =>
      amb.requisitar('/api/configuracoes/documentos', {
        method: 'PUT',
        json: { comunicado: { timbrado } },
      });
    const existe = async (chave: string) => (await amb.env.ARQUIVOS.head(chave)) != null;

    const primeira = await enviar();
    await salvar(primeira);
    const segunda = await enviar();
    await salvar(segunda);
    expect(await existe(primeira)).toBe(false);
    expect(await existe(segunda)).toBe(true);

    // Enviada e não salva: fica um dia (o Admin pode estar no meio da troca) e depois sai.
    const esquecida = await enviar();
    const db = criarDb(amb.db);
    expect(await apagarTimbradosSemUso(db, amb.env)).toEqual({ apagados: 0 });
    expect(await apagarTimbradosSemUso(db, amb.env, Date.now() + 2 * 86_400_000)).toEqual({
      apagados: 1,
    });
    expect(await existe(esquecida)).toBe(false);
    expect(await existe(segunda)).toBe(true);
  });
});
