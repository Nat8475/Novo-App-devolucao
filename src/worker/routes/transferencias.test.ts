import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeEmBrasilia, msParaDia, diaParaMs } from '@/shared/transferencias';
import { criarDb } from '../db/cliente';
import {
  apagarComprovantesVencidos,
  contarComprovantesVencidos,
} from '../services/tarefas-retencao-comprovantes';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

type Corpo = Record<string, unknown> & { erro?: string };

async function enviar(caminho: string, json: object, method = 'POST') {
  const r = await amb.requisitar(caminho, { method, json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function get<T = Corpo>(caminho: string) {
  const r = await amb.requisitar(caminho);
  return { status: r.status, corpo: (await r.json()) as T };
}

const hoje = () => hojeEmBrasilia();
const depoisDe = (dias: number) => msParaDia(diaParaMs(hoje()) + dias * 86_400_000);

/** Lança as duas notas de exemplo e devolve os ids (falta, avaria). */
async function lancarNotas(): Promise<[number, number]> {
  await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
  await enviar('/api/leitura/chave', { chave: CHAVE_AVARIA });
  await enviar('/api/lancamentos', {
    notas: [{ chave: CHAVE_FALTA }, { chave: CHAVE_AVARIA, pallets: 2 }],
  });
  const { results } = await amb.db
    .prepare('select id from notas order by numero')
    .all<{ id: number }>();
  // As notas de exemplo são de fornecedores diferentes: junta no da falta.
  await amb.db
    .prepare(
      'update notas set fornecedor_id = (select fornecedor_id from notas where id = ?) where id = ?',
    )
    .bind(results[0].id, results[1].id)
    .run();
  return [results[0].id, results[1].id];
}

async function statusDaNota(id: number) {
  return (await amb.db.prepare('select status from notas where id = ?').bind(id).first<{
    status: string;
  }>())!.status;
}

async function criar(notas: number[], extra: object = {}) {
  return enviar('/api/transferencias', {
    notas,
    tipoFrete: 'Tabela',
    agendadaPara: hoje(),
    motorista: 'Carlos Eduardo',
    frota: ['2856', '1365'],
    pallets: 2,
    ...extra,
  });
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await enviar('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('transferências', () => {
  it('prepara, cria, lista e mostra o detalhe com a linha do tempo', async () => {
    const [falta, avaria] = await lancarNotas();

    const preparo = await get<{
      fornecedor: { id: number; filialId: number | null } | null;
      pendentes: { id: number }[];
      selecionadas: number[];
      tiposFrete: { nome: string }[];
    }>(`/api/transferencias/preparar?notas=${avaria}`);
    expect(preparo.corpo.fornecedor).not.toBeNull();
    expect(preparo.corpo.pendentes.map((n) => n.id)).toEqual([falta, avaria]);
    expect(preparo.corpo.selecionadas).toEqual([avaria]);
    expect(preparo.corpo.tiposFrete.map((t) => t.nome)).toContain('Cortesia');

    // Tipo de frete que exige valor, sem valor.
    const semValor = await criar([falta], { tipoFrete: 'Valor' });
    expect(semValor).toMatchObject({
      status: 400,
      corpo: { erro: expect.stringMatching(/valor/) },
    });
    const passado = await criar([falta], { agendadaPara: depoisDe(-1) });
    expect(passado.status).toBe(400);

    const criada = await criar([falta, avaria], { tipoFrete: 'Valor', freteCentavos: 124000 });
    expect(criada.status).toBe(201);
    const id = criada.corpo.id as number;
    expect(await statusDaNota(falta)).toBe('em-transferencia');

    // A mesma nota não entra em outra transferência.
    expect((await criar([falta])).status).toBe(409);

    const lista = await get<{
      transferencias: { id: number; codigo: string; notas: number; frota: string[] }[];
      contadores: Record<string, number>;
      agenda: { dia: string; quantidade: number }[];
    }>('/api/transferencias');
    expect(lista.corpo.transferencias).toMatchObject([
      { id, codigo: `TR-${String(id).padStart(6, '0')}`, notas: 2, frota: ['2856', '1365'] },
    ]);
    expect(lista.corpo.contadores).toMatchObject({ emTransferencia: 1, paraHoje: 1, vencidas: 0 });
    expect(lista.corpo.agenda[0]).toEqual({ dia: hoje(), quantidade: 1 });
    const busca = await get<{ transferencias: unknown[] }>('/api/transferencias?busca=2856%2F1365');
    expect(busca.corpo.transferencias).toHaveLength(1);

    const detalhe = await get<{
      notas: unknown[];
      linhaDoTempo: { acao: string; titulo: string; detalhe: string }[];
      freteCentavos: number;
    }>(`/api/transferencias/${id}`);
    expect(detalhe.corpo.notas).toHaveLength(2);
    expect(detalhe.corpo.freteCentavos).toBe(124000);
    expect(detalhe.corpo.linhaDoTempo[0]).toMatchObject({
      acao: 'transferencia.criada',
      titulo: 'Transferência criada',
    });

    // Histórico da nota.
    const nota = await get<{ eventos: { acao: string }[] }>(`/api/notas/${falta}`);
    expect(nota.corpo.eventos.map((e) => e.acao)).toContain('nota.em-transferencia');

    // Onde está.
    const onde = await get<{ transferencia: { id: number; status: string } }>(
      `/api/transferencias/da-nota/${falta}`,
    );
    expect(onde.corpo.transferencia).toMatchObject({ id, status: 'em-transferencia' });
  });

  it('notas de fornecedores diferentes não vão juntas', async () => {
    const [falta, avaria] = await lancarNotas();
    await amb.db
      .prepare('update notas set fornecedor_id = (select max(id) from fornecedores) where id = ?')
      .bind(avaria)
      .run();
    const r = await criar([falta, avaria]);
    expect(r).toMatchObject({ status: 400, corpo: { erro: expect.stringMatching(/um só/) } });
  });

  it('reagenda, cancela e as notas voltam a Pendente', async () => {
    const [falta] = await lancarNotas();
    const id = (await criar([falta])).corpo.id as number;

    const igual = await enviar(`/api/transferencias/${id}/reagendar`, {
      agendadaPara: hoje(),
      motivo: 'sem mudança',
    });
    expect(igual.status).toBe(400);
    const reagendada = await enviar(`/api/transferencias/${id}/reagendar`, {
      agendadaPara: depoisDe(2),
      motivo: 'veículo em manutenção',
    });
    expect(reagendada.status).toBe(200);
    const lista = await get<{ transferencias: { reagendada: boolean; agendadaPara: string }[] }>(
      '/api/transferencias',
    );
    expect(lista.corpo.transferencias[0]).toMatchObject({
      reagendada: true,
      agendadaPara: depoisDe(2),
    });

    const cancelada = await enviar(`/api/transferencias/${id}/cancelar`, { motivo: 'desistiu' });
    expect(cancelada).toMatchObject({ status: 200, corpo: { notas: 1 } });
    expect(await statusDaNota(falta)).toBe('pendente');
    expect((await enviar(`/api/transferencias/${id}/cancelar`, { motivo: 'de novo' })).status).toBe(
      409,
    );

    const detalhe = await get<{
      status: string;
      linhaDoTempo: { acao: string; detalhe: string }[];
    }>(`/api/transferencias/${id}`);
    expect(detalhe.corpo.status).toBe('cancelada');
    expect(detalhe.corpo.linhaDoTempo.map((e) => e.acao)).toEqual([
      'transferencia.cancelada',
      'transferencia.reagendada',
      'transferencia.criada',
    ]);
    expect(detalhe.corpo.linhaDoTempo[1].detalhe).toMatch(/motivo: veículo em manutenção/);
    const canceladas = await get<{ transferencias: unknown[] }>(
      '/api/transferencias?aba=canceladas',
    );
    expect(canceladas.corpo.transferencias).toHaveLength(1);
  });

  it('registra a entrega com comprovante, gera protocolo e apaga comprovante vencido', async () => {
    const [falta, avaria] = await lancarNotas();
    const id = (await criar([falta, avaria])).corpo.id as number;

    // Conferência concluída com divergência aparece na lista.
    await amb.db
      .prepare(
        "insert into conferencias (transferencia_id, status, divergente, iniciada_por) values (?, 'concluida', 1, 1)",
      )
      .bind(id)
      .run();
    const lista = await get<{ transferencias: { conferencia: string }[] }>('/api/transferencias');
    expect(lista.corpo.transferencias[0].conferencia).toBe('divergente');

    const form = new FormData();
    form.set('entregueEm', hoje());
    form.set('recebedor', 'Juliana Pires');
    form.append(
      'canhoto',
      new File([new Uint8Array([0xff, 0xd8, 0xff, 1])], 'canhoto.jpg', { type: 'image/jpeg' }),
    );
    const entrega = await amb.requisitar(`/api/transferencias/${id}/entrega`, {
      method: 'POST',
      body: form,
    });
    expect(entrega.status).toBe(200);
    expect(await entrega.json()).toEqual({ notas: 2, comprovantes: 1 });
    expect(await statusDaNota(falta)).toBe('devolvido');
    const saida = await amb.db
      .prepare('select saida_em from notas where id = ?')
      .bind(falta)
      .first<{ saida_em: number }>();
    expect(saida?.saida_em).toBe(diaParaMs(hoje()));

    const detalhe = await get<{
      status: string;
      recebedor: string;
      comprovantes: { id: number; tipo: string }[];
      linhaDoTempo: { acao: string; detalhe: string }[];
    }>(`/api/transferencias/${id}`);
    expect(detalhe.corpo).toMatchObject({ status: 'concluida', recebedor: 'Juliana Pires' });
    expect(detalhe.corpo.comprovantes).toMatchObject([{ tipo: 'canhoto' }]);
    expect(detalhe.corpo.linhaDoTempo[0].detalhe).toMatch(/recebido por Juliana Pires/);

    const arquivo = await amb.requisitar(
      `/api/transferencias/${id}/comprovantes/${detalhe.corpo.comprovantes[0].id}`,
    );
    expect(arquivo.status).toBe(200);
    expect(arquivo.headers.get('content-type')).toBe('image/jpeg');

    // Entrega de novo: já foi entregue.
    const outra = new FormData();
    outra.set('entregueEm', hoje());
    outra.set('recebedor', 'Fulano');
    const repetida = await amb.requisitar(`/api/transferencias/${id}/entrega`, {
      method: 'POST',
      body: outra,
    });
    expect(repetida.status).toBe(409);

    const protocolo = await enviar('/api/transferencias/protocolo', { transferencias: [id] });
    expect(protocolo).toMatchObject({ status: 200, corpo: { transferencias: [id] } });
    const depois = await get<{ linhaDoTempo: { acao: string }[] }>(`/api/transferencias/${id}`);
    expect(depois.corpo.linhaDoTempo[0].acao).toBe('transferencia.protocolo');
    expect(
      (await enviar('/api/transferencias/protocolo', { transferencias: [id, 999] })).status,
    ).toBe(404);

    // Retenção: entregue há 6 anos passa do prazo padrão de 5.
    const db = criarDb(amb.db);
    expect(await contarComprovantesVencidos(db, Date.now())).toBe(0);
    await amb.db
      .prepare('update transferencias set entregue_em = ? where id = ?')
      .bind(Date.now() - 6 * 366 * 86_400_000, id)
      .run();
    expect(await contarComprovantesVencidos(db, Date.now())).toBe(1);
    expect(await apagarComprovantesVencidos(db, amb.env, Date.now())).toEqual({ apagados: 1 });
    expect(await contarComprovantesVencidos(db, Date.now())).toBe(0);
    const apagado = await amb.requisitar(
      `/api/transferencias/${id}/comprovantes/${detalhe.corpo.comprovantes[0].id}`,
    );
    expect(apagado.status).toBe(404);
  });

  it('exige a permissão de cada ação', async () => {
    const [falta] = await lancarNotas();
    // Cargo só com "consultar".
    await amb.db
      .prepare(`insert into cargos (nome, permissoes) values ('Consulta', '["consultar"]')`)
      .run();
    await amb.db
      .prepare(
        `insert into usuarios (email, nome, cargo_id) values ('consulta@exemplo.com.br', 'Consulta', (select max(id) from cargos))`,
      )
      .run();
    amb.cookies.clear();
    await enviar('/api/auth/simulado', { email: 'consulta@exemplo.com.br', nome: 'Consulta' });
    expect((await get('/api/transferencias')).status).toBe(200);
    expect((await criar([falta])).status).toBe(403);
  });
});
