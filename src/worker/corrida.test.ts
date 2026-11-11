import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeEmBrasilia } from '@/shared/transferencias';
import { criarDb, garantir, lotePerdeuCorrida } from './db/cliente';
import { notas } from './db/schema';
import { criarAmbienteTeste } from './testes/ambiente';

/** O D1 não tem transação interativa: o lote cancela tudo quando a conferência deixou de valer. */
let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';

async function enviar(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

async function contar(consulta: string) {
  return (await amb.db.prepare(consulta).first<{ n: number }>())!.n;
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await enviar('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
  await enviar('/api/leitura/chave', { chave: CHAVE_FALTA });
  await enviar('/api/lancamentos', { notas: [{ chave: CHAVE_FALTA }] });
});

afterEach(() => amb.encerrar());

const nova = () => ({
  notas: [1],
  tipoFrete: 'Tabela',
  agendadaPara: hojeEmBrasilia(),
  motorista: 'Carlos Eduardo',
  frota: ['2856'],
  pallets: 1,
});

describe('garantir', () => {
  it('condição falsa: nada do lote é gravado, e o erro é reconhecido', async () => {
    const db = criarDb(amb.env.DB);
    let erro: unknown;
    try {
      await db.batch([
        db.update(notas).set({ pallets: 99 }),
        garantir(db, sql`1 = 0`),
        db.update(notas).set({ pallets: 98 }),
      ]);
    } catch (e) {
      erro = e;
    }
    expect(lotePerdeuCorrida(erro)).toBe(true);
    expect(await contar('select pallets n from notas')).not.toBe(99);
    expect(lotePerdeuCorrida(new Error('outro erro'))).toBe(false);
  });

  it('condição verdadeira: o lote segue', async () => {
    const db = criarDb(amb.env.DB);
    await db.batch([garantir(db, sql`1 = 1`), db.update(notas).set({ pallets: 7 })]);
    expect(await contar('select pallets n from notas')).toBe(7);
  });
});

describe('duas pessoas ao mesmo tempo', () => {
  it('a mesma nota não entra em duas transferências', async () => {
    const respostas = await Promise.all([
      enviar('/api/transferencias', nova()),
      enviar('/api/transferencias', nova()),
    ]);
    expect(respostas.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await contar('select count(*) n from transferencias')).toBe(1);
    expect(await contar('select count(*) n from transferencias_notas')).toBe(1);
  });

  it('cancelar e entregar a mesma transferência: só uma vale', async () => {
    const id = (await enviar('/api/transferencias', nova())).corpo.id;
    const form = new FormData();
    form.set('entregueEm', hojeEmBrasilia());
    form.set('recebedor', 'Juliana Pires');
    const [cancelar, entregar] = await Promise.all([
      enviar(`/api/transferencias/${id}/cancelar`, { motivo: 'Sem carga' }),
      amb.requisitar(`/api/transferencias/${id}/entrega`, { method: 'POST', body: form }),
    ]);
    expect([cancelar.status, entregar.status].sort()).toEqual([200, 409]);
    const status = await amb.db
      .prepare('select status s from transferencias')
      .first<{ s: string }>();
    const nota = await amb.db.prepare('select status s from notas').first<{ s: string }>();
    expect([status!.s, nota!.s]).toEqual(
      cancelar.status === 200 ? ['cancelada', 'pendente'] : ['concluida', 'devolvido'],
    );
  });
});
