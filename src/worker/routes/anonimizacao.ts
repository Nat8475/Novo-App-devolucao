import { eq, inArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { ANONIMIZADO, anonimizarJson, anonimizarSchema, normalizarNome } from '@/shared/anonimizar';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { auditoria, confirmacoesFilial, transferencias } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Cada nome como está gravado (com as variações de maiúsculas e espaços) e quantas vezes. */
async function nomesGravados(db: Db) {
  return db.all<{ nome: string; n: number }>(sql`
    select motorista as nome, count(*) as n from transferencias where motorista <> '' group by motorista
    union all
    select recebedor, count(*) from transferencias where recebedor <> '' group by recebedor
    union all
    select recebedor, count(*) from confirmacoes_filial where recebedor <> '' group by recebedor
  `);
}

/**
 * Painel Admin › Retenção, pedido de exclusão (requisitos §19.4): lista os motoristas e
 * recebedores e anonimiza um deles nas transferências, confirmações da filial e na auditoria
 * (linha do tempo) dessas transferências e das notas delas.
 */
export const rotasAnonimizacao = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))

  .get('/', async (c) => {
    const pessoas = new Map<string, { nome: string; registros: number }>();
    for (const { nome, n } of await nomesGravados(criarDb(c.env.DB))) {
      const chave = normalizarNome(nome);
      if (chave === normalizarNome(ANONIMIZADO)) continue;
      const pessoa = pessoas.get(chave) ?? { nome: nome.trim(), registros: 0 };
      pessoa.registros += n;
      pessoas.set(chave, pessoa);
    }
    const nomes = [...pessoas.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return c.json({ nomes });
  })

  .post('/', validarJson(anonimizarSchema), async (c) => {
    const { nome } = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const alvo = normalizarNome(nome);
    const achados = (await nomesGravados(db)).filter((g) => normalizarNome(g.nome) === alvo);
    if (!achados.length) return c.json({ erro: 'Esse nome não está em nenhum registro.' }, 404);
    const variantes = [...new Set(achados.map((g) => g.nome))];
    const registros = achados.reduce((soma, g) => soma + g.n, 0);

    // Linha do tempo das transferências com o nome e das notas delas (ex.: "recebido por …").
    const variantesSql = sql.join(
      variantes.map((v) => sql`${v}`),
      sql`, `,
    );
    const linhas = await db.all<{ id: number; antes: string | null; depois: string | null }>(sql`
      with alvos(id) as (
        select id from transferencias
        where motorista in (${variantesSql}) or recebedor in (${variantesSql})
        union
        select transferencia_id from confirmacoes_filial where recebedor in (${variantesSql})
      )
      select id, antes, depois from auditoria
      where (entidade = 'transferencia' and entidade_id in (select cast(id as text) from alvos))
        or (entidade = 'nota' and json_extract(depois, '$.transferenciaId') in (select id from alvos))
    `);
    const trocas = linhas.flatMap((linha) => {
      const antes = linha.antes === null ? null : anonimizarJson(JSON.parse(linha.antes), nome);
      const depois = linha.depois === null ? null : anonimizarJson(JSON.parse(linha.depois), nome);
      const mudou =
        (linha.antes !== null && JSON.stringify(antes) !== linha.antes) ||
        (linha.depois !== null && JSON.stringify(depois) !== linha.depois);
      return mudou
        ? [db.update(auditoria).set({ antes, depois }).where(eq(auditoria.id, linha.id))]
        : [];
    });

    const usuario = c.get('usuario')!;
    await db.batch([
      db
        .update(transferencias)
        .set({ motorista: ANONIMIZADO })
        .where(inArray(transferencias.motorista, variantes)),
      db
        .update(transferencias)
        .set({ recebedor: ANONIMIZADO })
        .where(inArray(transferencias.recebedor, variantes)),
      db
        .update(confirmacoesFilial)
        .set({ recebedor: ANONIMIZADO })
        .where(inArray(confirmacoesFilial.recebedor, variantes)),
      ...trocas,
      // Sem o nome original: a auditoria não pode desfazer a anonimização.
      registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        ip: c.req.header('cf-connecting-ip') ?? null,
        acao: 'pessoa.anonimizada',
        depois: { registros, linhaDoTempo: trocas.length },
      }),
    ]);
    return c.json({ registros });
  });
