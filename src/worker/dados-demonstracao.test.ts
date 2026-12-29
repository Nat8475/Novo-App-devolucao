import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { resolverConfiguracao } from '@/shared/configuracoes';
import { lerXmlNota } from '@/shared/nfe/ler-xml';
import { EMAIL_VISITANTE } from './auth/modo';
import { criarAmbienteTeste } from './testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

/** Aplica o SQL de `scripts/dados-demonstracao.mjs` num banco com as migrações e entra. */
beforeAll(async () => {
  amb = await criarAmbienteTeste();
  const sql = execFileSync(process.execPath, ['scripts/dados-demonstracao.mjs'], {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  });
  const comandos = sql.split(/;\n(?=INSERT|$)/).filter((c) => c.trim());
  for (let i = 0; i < comandos.length; i += 500) {
    await amb.db.batch(comandos.slice(i, i + 500).map((c) => amb.db.prepare(c)));
  }
  await amb.requisitar('/api/auth/simulado', { method: 'POST', json: { email: EMAIL_VISITANTE } });
}, 90_000);

afterAll(() => amb.encerrar());

const contar = async (sql: string) =>
  (await amb.db.prepare(`select count(*) n from ${sql}`).first<{ n: number }>())!.n;

it('o visitante abre as telas do dia a dia, mas não a administração', async () => {
  const nota = await amb.db
    .prepare('select max(id) id from notas where excluido_em is null')
    .first();
  const transferencia = await amb.db.prepare('select max(id) id from transferencias').first();
  for (const caminho of [
    '/notas',
    '/notas?aba=todas',
    `/notas/${nota!.id as number}`,
    '/transferencias',
    `/transferencias/${transferencia!.id as number}`,
    '/dashboard?visao=situacao',
    '/dashboard?visao=analise&periodo=mes-anterior',
    '/dashboard/fornecedores/1001',
    '/fornecedores',
    '/notificacoes',
    '/relatorios',
    '/lixeira',
    '/visoes',
  ]) {
    expect([caminho, (await amb.requisitar(`/api${caminho}`)).status]).toEqual([caminho, 200]);
  }
  for (const caminho of ['/usuarios', '/auditoria', '/integracoes', '/configuracoes/sessao']) {
    expect([caminho, (await amb.requisitar(`/api${caminho}`)).status]).toEqual([caminho, 403]);
  }
}, 60_000);

it('há nota em cada situação e as situações combinam com a transferência', async () => {
  for (const status of ['pendente', 'em-transferencia', 'devolvido', 'venda', 'arquivada']) {
    expect([status, await contar(`notas where status = '${status}'`)]).not.toEqual([status, 0]);
  }
  const esperado = { 'em-transferencia': 'em-transferencia', concluida: 'devolvido' };
  for (const [transferencia, nota] of Object.entries(esperado)) {
    expect(
      await contar(`transferencias t join transferencias_notas tn on tn.transferencia_id = t.id
        join notas n on n.id = tn.nota_id where t.status = '${transferencia}'
        and tn.reaberta_em is null and n.status <> '${nota}'`),
    ).toBe(0);
  }
  expect(await contar(`notas where criado_em > ${Date.now()}`)).toBe(0);
  expect(await contar(`auditoria where ocorrido_em > ${Date.now()}`)).toBe(0);
});

it('os XMLs são lidos pelo sistema com os mesmos dados da nota', async () => {
  const regras = resolverConfiguracao('classificacaoNotas', undefined);
  const { results } = await amb.db
    .prepare(
      'select n.chave, n.tipo, n.numero, n.valor_centavos, n.motivo, x.xml from notas n join xmls_notas x on x.chave = n.chave',
    )
    .all<{
      chave: string;
      tipo: string;
      numero: number;
      valor_centavos: number;
      motivo: string;
      xml: string;
    }>();
  for (const n of results) {
    const lida = lerXmlNota(n.xml, regras);
    expect([lida.chave, lida.tipo, lida.numero, Math.round(lida.valorTotal * 100)]).toEqual([
      n.chave,
      n.tipo,
      n.numero,
      n.valor_centavos,
    ]);
    expect(lida.fornecedorConfere).toBe(true);
    if (n.tipo !== 'rejeicao') expect(lida.motivo).toBe(n.motivo);
  }
});
