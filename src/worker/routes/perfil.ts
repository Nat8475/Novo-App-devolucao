import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { validator } from 'hono/validator';
import { conferirAssinatura, EXTENSOES } from '@/shared/arquivos';
import { alteracaoPreferenciasSchema, resolverPreferencias } from '@/shared/preferencias';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb } from '../db/cliente';
import { usuarios } from '../db/schema';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Dados e preferências do próprio usuário logado (requisitos §16) e a assinatura (§6.5). */
export const perfil = new Hono<AppEnv>()
  .patch('/preferencias', validarJson(alteracaoPreferenciasSchema), async (c) => {
    const usuario = c.get('usuario')!;
    const preferencias = resolverPreferencias({
      ...usuario.preferencias,
      ...c.req.valid('json'),
    });
    await criarDb(c.env.DB)
      .update(usuarios)
      .set({ preferencias, atualizadoEm: new Date() })
      .where(eq(usuarios.id, usuario.id));
    return c.json({ preferencias });
  })

  /** Envia ou troca a imagem da assinatura dos e-mails (PNG ou JPG até 300 KB). */
  .put(
    '/assinatura',
    // Conferido abaixo; aqui só fica tipado para o cliente.
    validator('form', (valor) => valor as { arquivo: File }),
    async (c) => {
      const { arquivo } = c.req.valid('form');
      if (!(arquivo instanceof File))
        return c.json({ erro: 'Escolha a imagem da assinatura.' }, 400);
      const problema = conferirAssinatura(arquivo);
      if (problema) return c.json({ erro: problema }, 422);

      const usuario = c.get('usuario')!;
      const db = criarDb(c.env.DB);
      const anterior = await db
        .select({ assinaturaArquivo: usuarios.assinaturaArquivo })
        .from(usuarios)
        .where(eq(usuarios.id, usuario.id))
        .get();
      const chaveR2 = `assinatura/${usuario.id}-${crypto.randomUUID()}.${EXTENSOES[arquivo.type]}`;
      await c.env.ARQUIVOS.put(chaveR2, await arquivo.arrayBuffer(), {
        httpMetadata: { contentType: arquivo.type },
      });
      await db.batch([
        db
          .update(usuarios)
          .set({ assinaturaArquivo: chaveR2, atualizadoEm: new Date() })
          .where(eq(usuarios.id, usuario.id)),
        registrarAuditoria(db, {
          usuarioId: usuario.id,
          usuarioEmail: usuario.email,
          usuarioNome: usuario.nome,
          acao: 'perfil.assinatura-alterada',
          entidade: 'usuario',
          entidadeId: String(usuario.id),
        }),
      ]);
      if (anterior?.assinaturaArquivo) await c.env.ARQUIVOS.delete(anterior.assinaturaArquivo);
      return c.json({ ok: true });
    },
  )

  .delete('/assinatura', async (c) => {
    const usuario = c.get('usuario')!;
    const db = criarDb(c.env.DB);
    const anterior = await db
      .select({ assinaturaArquivo: usuarios.assinaturaArquivo })
      .from(usuarios)
      .where(eq(usuarios.id, usuario.id))
      .get();
    if (!anterior?.assinaturaArquivo) return c.json({ erro: 'Não há assinatura.' }, 404);
    await db
      .update(usuarios)
      .set({ assinaturaArquivo: null, atualizadoEm: new Date() })
      .where(eq(usuarios.id, usuario.id));
    await c.env.ARQUIVOS.delete(anterior.assinaturaArquivo);
    return c.json({ ok: true });
  })

  /**
   * Imagem da assinatura de um usuário (aparece nos e-mails, que todos podem consultar).
   * Usuário desativado não tem mais assinatura (requisitos §19.4).
   */
  .get('/assinatura/:id', async (c) => {
    const id = Number(c.req.param('id'));
    const registro = Number.isInteger(id)
      ? await criarDb(c.env.DB)
          .select({ assinaturaArquivo: usuarios.assinaturaArquivo })
          .from(usuarios)
          .where(eq(usuarios.id, id))
          .get()
      : undefined;
    const objeto = registro?.assinaturaArquivo
      ? await c.env.ARQUIVOS.get(registro.assinaturaArquivo)
      : null;
    if (!objeto) return c.json({ erro: 'Assinatura não encontrada.' }, 404);
    return new Response(objeto.body, {
      headers: {
        'content-type': objeto.httpMetadata?.contentType ?? 'image/png',
        // Sem guardar: a imagem nova aparece logo depois de trocar.
        'cache-control': 'private, no-cache',
        'x-content-type-options': 'nosniff',
      },
    });
  });
