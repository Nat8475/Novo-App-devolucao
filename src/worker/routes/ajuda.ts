import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { resolverPreferencias } from '@/shared/preferencias';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb } from '../db/cliente';
import { usuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';
import { lerId } from '../validacao';

/**
 * Ajuda dentro do sistema (requisitos §19.7): o Admin vê quando um usuário concluiu o tour e o
 * reapresenta no próximo acesso. O estado fica na preferência `tour` do usuário.
 */
export const rotasAjuda = new Hono<AppEnv>()
  .use(exigirPermissao('gerenciarUsuarios'))

  .get('/tour/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const usuario = id
      ? await criarDb(c.env.DB)
          .select({ preferencias: usuarios.preferencias })
          .from(usuarios)
          .where(eq(usuarios.id, id))
          .get()
      : undefined;
    if (!usuario) return c.json({ erro: 'Usuário não encontrado.' }, 404);
    return c.json({ concluidoEm: resolverPreferencias(usuario.preferencias).tour.concluidoEm });
  })

  /** Volta o tour a "não visto": aparece no próximo acesso. Mantém as dicas já fechadas. */
  .post('/tour/:id/reapresentar', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const usuario = id
      ? await db
          .select({ preferencias: usuarios.preferencias, email: usuarios.email })
          .from(usuarios)
          .where(eq(usuarios.id, id))
          .get()
      : undefined;
    if (!id || !usuario) return c.json({ erro: 'Usuário não encontrado.' }, 404);

    // Só o tour muda; o resto fica como está gravado (o que falta segue o padrão).
    const { tour } = resolverPreferencias(usuario.preferencias);
    const quem = c.get('usuario')!;
    await db.batch([
      db
        .update(usuarios)
        .set({
          preferencias: { ...usuario.preferencias, tour: { ...tour, concluidoEm: null } },
          atualizadoEm: new Date(),
        })
        .where(eq(usuarios.id, id)),
      registrarAuditoria(db, {
        usuarioId: quem.id,
        usuarioEmail: quem.email,
        usuarioNome: quem.nome,
        acao: 'usuario.tour-reapresentado',
        entidade: 'usuario',
        entidadeId: String(id),
        antes: { tourConcluidoEm: tour.concluidoEm },
        depois: { tourConcluidoEm: null, email: usuario.email },
        ip: c.req.header('cf-connecting-ip') ?? null,
      }),
    ]);
    return c.json({ ok: true });
  });
