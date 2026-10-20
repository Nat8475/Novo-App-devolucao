import { and, eq, gte } from 'drizzle-orm';
import { Hono } from 'hono';
import { INTERVALO_MENSAGEM_ADMIN_MS, mensagemAdminSchema } from '@/shared/ajuda/mensagem-admin';
import { resolverPreferencias } from '@/shared/preferencias';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb } from '../db/cliente';
import { auditoria, usuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { gravarNotificacoes, usuariosComPermissao } from '../services/notificacoes';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

/**
 * Ajuda dentro do sistema (requisitos §19.7): o Admin vê quando um usuário concluiu o tour e o
 * reapresenta no próximo acesso (o estado fica na preferência `tour` do usuário); qualquer pessoa
 * logada fala com o administrador.
 */
export const rotasAjuda = new Hono<AppEnv>()
  /**
   * "Falar com o administrador": vira aviso (sininho e, conforme a preferência, e-mail) para
   * quem gerencia usuários. Quem envia não vê quem recebe. Uma mensagem por minuto por pessoa.
   */
  .post('/mensagem-admin', validarJson(mensagemAdminSchema), async (c) => {
    const { texto } = c.req.valid('json');
    const quem = c.get('usuario')!;
    const db = criarDb(c.env.DB);
    const recente = await db
      .select({ id: auditoria.id })
      .from(auditoria)
      .where(
        and(
          eq(auditoria.acao, 'ajuda.mensagem-admin'),
          eq(auditoria.usuarioId, quem.id),
          gte(auditoria.ocorridoEm, new Date(Date.now() - INTERVALO_MENSAGEM_ADMIN_MS)),
        ),
      )
      .get();
    if (recente) {
      return c.json({ erro: 'Mensagem já enviada. Aguarde um minuto para mandar outra.' }, 429);
    }
    const destino = (await usuariosComPermissao(db, ['gerenciarUsuarios'])).filter(
      (id) => id !== quem.id,
    );
    if (!destino.length) {
      return c.json({ erro: 'Não há outro administrador para receber a mensagem.' }, 422);
    }
    await gravarNotificacoes(db, destino, {
      tipo: 'mensagem-admin',
      texto: `${quem.nome || quem.email} (${quem.email}) escreveu pela ajuda: “${texto}”`,
      autorId: quem.id,
    });
    await registrarAuditoria(db, {
      usuarioId: quem.id,
      usuarioEmail: quem.email,
      usuarioNome: quem.nome,
      acao: 'ajuda.mensagem-admin',
      entidade: 'usuario',
      entidadeId: String(quem.id),
      depois: { texto, destinatarios: destino.length },
      ip: c.req.header('cf-connecting-ip') ?? null,
    });
    return c.json({ ok: true });
  })

  .get('/tour/:id', exigirPermissao('gerenciarUsuarios'), async (c) => {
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
  .post('/tour/:id/reapresentar', exigirPermissao('gerenciarUsuarios'), async (c) => {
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
