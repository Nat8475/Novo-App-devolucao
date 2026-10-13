import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { emailFixoSchema, type DadosEmailFixo } from '@/shared/emails-fixos';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { emailsFixos } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

const ERRO_REPETIDO = 'Este e-mail já está na lista.';

/** E-mails fixos (requisitos §6.4; rodada 3b). Permissão "Filiais, comerciais e e-mails fixos". */
export const rotasEmailsFixos = new Hono<AppEnv>()
  .use(exigirPermissao('cadastrarFiliais'))

  .get('/', async (c) => {
    const lista = await criarDb(c.env.DB)
      .select({
        id: emailsFixos.id,
        email: emailsFixos.email,
        descricao: emailsFixos.descricao,
        tipos: emailsFixos.tipos,
        ativo: emailsFixos.ativo,
      })
      .from(emailsFixos)
      .orderBy(desc(emailsFixos.ativo), asc(emailsFixos.email));
    return c.json({ emailsFixos: lista });
  })

  .post('/', validarJson(emailFixoSchema), async (c) => {
    const dados = c.req.valid('json');
    const db = criarDb(c.env.DB);
    if (await emailEmUso(db, dados.email)) return c.json({ erro: ERRO_REPETIDO }, 409);
    const criado = await db
      .insert(emailsFixos)
      .values(dados)
      .returning({ id: emailsFixos.id })
      .get();
    await auditar(c, db, 'email-fixo.criado', criado.id, null, dados);
    return c.json({ id: criado.id }, 201);
  })

  .patch('/:id', validarJson(emailFixoSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id ? await buscar(db, id) : undefined;
    if (!id || !atual) return c.json({ erro: 'E-mail não encontrado.' }, 404);
    const dados = c.req.valid('json');
    if (await emailEmUso(db, dados.email, id)) return c.json({ erro: ERRO_REPETIDO }, 409);
    await db.batch([
      db
        .update(emailsFixos)
        .set({ ...dados, atualizadoEm: new Date() })
        .where(eq(emailsFixos.id, id)),
      auditar(c, db, 'email-fixo.alterado', id, atual, dados),
    ]);
    return c.json({ ok: true });
  })

  .delete('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id ? await buscar(db, id) : undefined;
    if (!id || !atual) return c.json({ erro: 'E-mail não encontrado.' }, 404);
    await db.batch([
      db.delete(emailsFixos).where(eq(emailsFixos.id, id)),
      auditar(c, db, 'email-fixo.excluido', id, atual, null),
    ]);
    return c.json({ ok: true });
  });

function buscar(db: Db, id: number) {
  return db
    .select({
      email: emailsFixos.email,
      descricao: emailsFixos.descricao,
      tipos: emailsFixos.tipos,
      ativo: emailsFixos.ativo,
    })
    .from(emailsFixos)
    .where(eq(emailsFixos.id, id))
    .get();
}

async function emailEmUso(db: Db, email: string, excetoId?: number) {
  const repetido = await db
    .select({ id: emailsFixos.id })
    .from(emailsFixos)
    .where(and(eq(emailsFixos.email, email), excetoId ? ne(emailsFixos.id, excetoId) : undefined))
    .get();
  return Boolean(repetido);
}

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: DadosEmailFixo | null,
  depois: DadosEmailFixo | null,
) {
  const quem = c.get('usuario')!;
  return registrarAuditoria(db, {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    acao,
    entidade: 'email-fixo',
    entidadeId: String(id),
    antes,
    depois,
    ip: c.req.header('cf-connecting-ip') ?? null,
  });
}
