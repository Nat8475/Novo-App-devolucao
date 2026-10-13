import { and, asc, count, desc, eq, ne, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { cargoSchema } from '@/shared/cargos';
import { podeConceder, TODAS_PERMISSOES } from '@/shared/permissoes';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { cargos, usuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

const ERRO_PROTEGIDO = 'O cargo Administrador não pode ser alterado nem excluído.';
const ERRO_NOME_REPETIDO = 'Já existe um cargo com este nome.';
const ERRO_SEM_PERMISSAO =
  'Você só pode dar permissões que o seu cargo tem. Peça a um administrador.';

/** Cargos e permissões (requisitos §5.2; rodada 3c). Exige "Usuários e cargos". */
export const rotasCargos = new Hono<AppEnv>()
  .use(exigirPermissao('gerenciarUsuarios'))

  .get('/', async (c) => {
    const linhas = await criarDb(c.env.DB)
      .select({
        id: cargos.id,
        nome: cargos.nome,
        permissoes: cargos.permissoes,
        protegido: cargos.protegido,
        usuarios: count(usuarios.id),
      })
      .from(cargos)
      .leftJoin(usuarios, eq(usuarios.cargoId, cargos.id))
      .groupBy(cargos.id)
      .orderBy(desc(cargos.protegido), asc(cargos.nome));
    return c.json({
      cargos: linhas.map((cargo) => ({
        ...cargo,
        // O protegido tem todas, inclusive as criadas depois da instalação.
        permissoes: cargo.protegido ? TODAS_PERMISSOES : cargo.permissoes,
      })),
    });
  })

  .post('/', validarJson(cargoSchema), async (c) => {
    const dados = c.req.valid('json');
    if (!podeConceder(c.get('usuario')!.permissoes, dados.permissoes)) {
      return c.json({ erro: ERRO_SEM_PERMISSAO }, 403);
    }
    const db = criarDb(c.env.DB);
    if (await nomeEmUso(db, dados.nome)) return c.json({ erro: ERRO_NOME_REPETIDO }, 409);

    const criado = await db.insert(cargos).values(dados).returning({ id: cargos.id }).get();
    await auditar(c, db, 'cargo.criado', criado.id, null, dados);
    return c.json({ id: criado.id }, 201);
  })

  .patch('/:id', validarJson(cargoSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id ? await buscar(db, id) : undefined;
    if (!id || !atual) return c.json({ erro: 'Cargo não encontrado.' }, 404);
    if (atual.protegido) return c.json({ erro: ERRO_PROTEGIDO }, 409);

    const dados = c.req.valid('json');
    const minhas = c.get('usuario')!.permissoes;
    if (!podeConceder(minhas, atual.permissoes) || !podeConceder(minhas, dados.permissoes)) {
      return c.json({ erro: ERRO_SEM_PERMISSAO }, 403);
    }
    if (await nomeEmUso(db, dados.nome, id)) return c.json({ erro: ERRO_NOME_REPETIDO }, 409);

    await db.batch([
      db
        .update(cargos)
        .set({ ...dados, atualizadoEm: new Date() })
        .where(eq(cargos.id, id)),
      auditar(c, db, 'cargo.alterado', id, atual, dados),
    ]);
    return c.json({ ok: true });
  })

  .delete('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id ? await buscar(db, id) : undefined;
    if (!id || !atual) return c.json({ erro: 'Cargo não encontrado.' }, 404);
    if (atual.protegido) return c.json({ erro: ERRO_PROTEGIDO }, 409);
    if (!podeConceder(c.get('usuario')!.permissoes, atual.permissoes)) {
      return c.json({ erro: ERRO_SEM_PERMISSAO }, 403);
    }

    const emUso = await db
      .select({ total: count() })
      .from(usuarios)
      .where(eq(usuarios.cargoId, id))
      .get();
    if (emUso && emUso.total > 0) {
      const quantos = emUso.total === 1 ? '1 usuário' : `${emUso.total} usuários`;
      return c.json(
        { erro: `Há ${quantos} com este cargo. Troque o cargo deles antes de excluir.` },
        409,
      );
    }

    await db.batch([
      db.delete(cargos).where(eq(cargos.id, id)),
      auditar(c, db, 'cargo.excluido', id, atual, null),
    ]);
    return c.json({ ok: true });
  });

function buscar(db: Db, id: number) {
  return db
    .select({
      nome: cargos.nome,
      permissoes: cargos.permissoes,
      protegido: cargos.protegido,
    })
    .from(cargos)
    .where(eq(cargos.id, id))
    .get();
}

async function nomeEmUso(db: Db, nome: string, excetoId?: number) {
  const repetido = await db
    .select({ id: cargos.id })
    .from(cargos)
    .where(
      and(
        eq(sql`lower(${cargos.nome})`, nome.toLowerCase()),
        excetoId ? ne(cargos.id, excetoId) : undefined,
      ),
    )
    .get();
  return Boolean(repetido);
}

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: { nome: string; permissoes: string[] } | null,
  depois: { nome: string; permissoes: string[] } | null,
) {
  const quem = c.get('usuario')!;
  return registrarAuditoria(db, {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    acao,
    entidade: 'cargo',
    entidadeId: String(id),
    antes: antes && { nome: antes.nome, permissoes: antes.permissoes },
    depois: depois && { nome: depois.nome, permissoes: depois.permissoes },
    ip: c.req.header('cf-connecting-ip') ?? null,
  });
}
