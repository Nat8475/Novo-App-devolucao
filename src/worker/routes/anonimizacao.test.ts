import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeEmBrasilia } from '@/shared/transferencias';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE = '42260979379491002399550010030000011100000014';

async function enviar(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

async function entrarComo(email: string, permissoes: string[]) {
  const cargo = await enviar('/api/cargos', { nome: `Cargo ${email}`, permissoes });
  await enviar('/api/usuarios', { email, cargoId: cargo.corpo.id });
  amb.cookies.clear();
  await enviar('/api/auth/simulado', { email });
}

/** Transferência com motorista, reagendada (outro motorista) e entregue a Juliana. */
async function prepararTransferencia() {
  await enviar('/api/leitura/chave', { chave: CHAVE });
  await enviar('/api/lancamentos', { notas: [{ chave: CHAVE }] });
  const nota = await amb.db.prepare('select id from notas').first<{ id: number }>();
  const id = (
    await enviar('/api/transferencias', {
      notas: [nota!.id],
      tipoFrete: 'Tabela',
      agendadaPara: hojeEmBrasilia(),
      motorista: 'Carlos Eduardo',
      frota: ['2856'],
    })
  ).corpo.id as number;
  await enviar(`/api/transferencias/${id}/reagendar`, {
    agendadaPara: hojeEmBrasilia(),
    motivo: 'troca de veículo',
    motorista: 'Pedro Lima',
  });
  const form = new FormData();
  form.set('entregueEm', hojeEmBrasilia());
  form.set('recebedor', ' JULIANA pires ');
  await amb.requisitar(`/api/transferencias/${id}/entrega`, { method: 'POST', body: form });
  await amb.db.batch([
    amb.db
      .prepare(
        "insert into links_filial (transferencia_id, token_hash, expira_em, criado_em) values (?, 'x', 0, 0)",
      )
      .bind(id),
    amb.db
      .prepare(
        "insert into confirmacoes_filial (transferencia_id, link_id, entregue_em, recebedor, situacao, criado_em) values (?, 1, 0, 'Juliana Pires', 'recusada', 0)",
      )
      .bind(id),
  ]);
  return id;
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await enviar('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('anonimização', () => {
  it('lista os nomes e anonimiza o recebedor em todos os registros, sem mexer nos outros', async () => {
    const id = await prepararTransferencia();

    const lista = await amb.requisitar('/api/anonimizacao');
    expect(await lista.json()).toEqual({
      nomes: [
        { nome: 'JULIANA pires', registros: 2 },
        { nome: 'Pedro Lima', registros: 1 },
      ],
    });

    const r = await enviar('/api/anonimizacao', { nome: 'juliana PIRES' });
    expect(r).toEqual({ status: 200, corpo: { registros: 2 } });

    const tr = await amb.db
      .prepare('select motorista, recebedor from transferencias where id = ?')
      .bind(id)
      .first();
    expect(tr).toEqual({ motorista: 'Pedro Lima', recebedor: 'Anonimizado' });
    const conf = await amb.db.prepare('select recebedor from confirmacoes_filial').first();
    expect(conf).toEqual({ recebedor: 'Anonimizado' });

    const { results } = await amb.db
      .prepare('select acao, antes, depois from auditoria')
      .all<{ acao: string; antes: string | null; depois: string | null }>();
    const tudo = JSON.stringify(results);
    expect(tudo).not.toMatch(/juliana/i);
    expect(tudo).toContain('recebido por Anonimizado');
    // O motorista antigo (Carlos) e o atual não foram anonimizados.
    expect(tudo).toContain('Carlos Eduardo');
    expect(tudo).toContain('Pedro Lima');
    expect(results.find((l) => l.acao === 'pessoa.anonimizada')).toBeTruthy();

    // Anonimizar o motorista antigo, que só está na auditoria, não acha registro.
    expect((await enviar('/api/anonimizacao', { nome: 'Carlos Eduardo' })).status).toBe(404);
    expect((await enviar('/api/anonimizacao', { nome: 'Pedro Lima' })).status).toBe(200);
    const depois = JSON.stringify(
      (await amb.db.prepare('select antes, depois from auditoria').all()).results,
    );
    expect(depois).not.toContain('Pedro Lima');
  });

  it('exige o Painel Admin', async () => {
    await entrarComo('consulta@exemplo.com.br', ['consultar']);
    expect((await amb.requisitar('/api/anonimizacao')).status).toBe(403);
    expect((await enviar('/api/anonimizacao', { nome: 'Fulano' })).status).toBe(403);
  });
});
