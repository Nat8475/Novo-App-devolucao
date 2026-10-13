import { and, desc, eq, gt, sql } from 'drizzle-orm';
import { createMiddleware } from 'hono/factory';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { auditoria } from '../db/schema';
import type { AppEnv } from '../tipos';

/**
 * Rastro de visualização e de download (requisitos §19.4, "Rastro"): quem abriu ou baixou dados
 * e arquivos. Contam como registros de acesso (mesmo prazo de guarda; `ACOES_DE_ACESSO`).
 */
const ACESSOS: { padrao: RegExp; acao: 'acesso.visualizou' | 'acesso.baixou'; entidade: string }[] =
  [
    { padrao: /^\/api\/notas\/(\d+)$/, acao: 'acesso.visualizou', entidade: 'nota' },
    { padrao: /^\/api\/notas\/(\d+)\/xml$/, acao: 'acesso.baixou', entidade: 'nota-xml' },
    { padrao: /^\/api\/notas\/(\d+)\/danfe$/, acao: 'acesso.baixou', entidade: 'nota-danfe' },
    { padrao: /^\/api\/arquivos\/(\d+)/, acao: 'acesso.baixou', entidade: 'arquivo' },
    { padrao: /^\/api\/emails\/(\d+)$/, acao: 'acesso.visualizou', entidade: 'email' },
  ];

/** A mesma pessoa abrindo o mesmo registro conta uma vez a cada 10 minutos. */
const INTERVALO_ACESSO = 10 * 60_000;

/** Pedidos que alteram algo mas já têm registro próprio ou não são alteração de dados. */
const SEM_RASTRO_DE_ALTERACAO = [/^\/api\/auth\//, /^\/api\/erros$/];

const ALTERA = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Toda movimentação ou edição fica na auditoria (decisão do usuário, 13/10/2026). As rotas
 * registram o que mudou (antes e depois); quando uma alteração termina bem sem nenhum registro
 * da pessoa, este middleware grava um genérico com o método e o endereço (nunca o corpo, que
 * pode ter chaves e senhas). Também registra as visualizações e os downloads da lista `ACESSOS`.
 */
export const registrarRastro = createMiddleware<AppEnv>(async (c, next) => {
  const usuario = c.get('usuario');
  const caminho = c.req.path;
  const metodo = c.req.method;
  if (!usuario) return next();

  const db = criarDb(c.env.DB);
  const ip = c.req.header('cf-connecting-ip') ?? null;
  const quem = { usuarioId: usuario.id, usuarioEmail: usuario.email, usuarioNome: usuario.nome };

  if (metodo === 'GET') {
    await next();
    const acesso = ACESSOS.find((a) => a.padrao.test(caminho));
    if (!acesso || c.res.status >= 400) return;
    const id = caminho.match(acesso.padrao)![1];
    await registrarAcesso(db, { ...quem, ip, acao: acesso.acao, entidade: acesso.entidade, id });
    return;
  }

  if (!ALTERA.has(metodo) || SEM_RASTRO_DE_ALTERACAO.some((p) => p.test(caminho))) return next();

  const ultimo = await db
    .select({ id: auditoria.id })
    .from(auditoria)
    .orderBy(desc(auditoria.id))
    .limit(1)
    .get();
  await next();
  if (c.res.status >= 400) return;

  const registrou = await db
    .select({ id: auditoria.id })
    .from(auditoria)
    .where(and(gt(auditoria.id, ultimo?.id ?? 0), eq(auditoria.usuarioId, usuario.id)))
    .limit(1)
    .get();
  if (registrou) return;

  const [, , area = '', id] = caminho.split('/');
  await registrarAuditoria(db, {
    ...quem,
    acao: `requisicao.${metodo.toLowerCase()}`,
    entidade: area,
    entidadeId: id && /^\d+$/.test(id) ? id : null,
    depois: { metodo, caminho },
    ip,
  });
});

/** Grava o acesso, salvo se a mesma pessoa abriu o mesmo registro há menos de 10 minutos. */
function registrarAcesso(
  db: Db,
  r: {
    usuarioId: number;
    usuarioEmail: string;
    usuarioNome: string;
    ip: string | null;
    acao: string;
    entidade: string;
    id: string;
  },
) {
  const desde = Date.now() - INTERVALO_ACESSO;
  return db.run(sql`
    insert into ${auditoria}
      (ocorrido_em, usuario_id, usuario_email, usuario_nome, acao, entidade, entidade_id, ip)
    select ${Date.now()}, ${r.usuarioId}, ${r.usuarioEmail}, ${r.usuarioNome}, ${r.acao},
      ${r.entidade}, ${r.id}, ${r.ip}
    where not exists (
      select 1 from ${auditoria}
      where usuario_id = ${r.usuarioId} and acao = ${r.acao} and entidade = ${r.entidade}
        and entidade_id = ${r.id} and ocorrido_em > ${desde}
    )
  `);
}
