import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { validator } from 'hono/validator';
import { conferirAssinatura, EXTENSOES } from '@/shared/arquivos';
import { problemaNosAtalhos } from '@/shared/atalhos';
import { valoresDoAdmin } from '@/shared/padroes-usuarios';
import {
  alteracaoPreferenciasSchema,
  juntarPreferencias,
  resolverPreferencias,
  type ChavePreferencia,
} from '@/shared/preferencias';
import { nomeCookie } from '../auth/cookies';
import { encerrarSessaoDoUsuario, listarSessoes } from '../auth/sessoes';
import { hashToken } from '../auth/token';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { usuarios } from '../db/schema';
import { COOKIE_SESSAO } from '../middleware/sessao';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Dados e preferências do próprio usuário logado (requisitos §16) e a assinatura (§6.5). */
export const perfil = new Hono<AppEnv>()
  /**
   * Padrões do Admin e opções travadas (a tela mostra o cadeado e o "Voltar ao padrão" usa os
   * valores daqui).
   */
  .get('/padroes', async (c) => {
    const padroes = await lerConfiguracao(criarDb(c.env.DB), 'padroesUsuarios');
    return c.json({
      padroes: resolverPreferencias({}, { valores: valoresDoAdmin(padroes), travadas: [] }),
      travadas: padroes.travadas as ChavePreferencia[],
    });
  })

  /**
   * Muda as preferências da pessoa. Grava só o que ela escolheu (o resto segue o padrão do
   * Admin); `null` volta a opção ao padrão. Opção travada pelo Admin não muda.
   */
  .patch('/preferencias', validarJson(alteracaoPreferenciasSchema), async (c) => {
    const usuario = c.get('usuario')!;
    const alteracao = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const [padroes, linha] = await Promise.all([
      lerConfiguracao(db, 'padroesUsuarios'),
      db
        .select({ preferencias: usuarios.preferencias })
        .from(usuarios)
        .where(eq(usuarios.id, usuario.id))
        .get(),
    ]);
    const travadas = padroes.travadas as ChavePreferencia[];
    if (travadas.some((chave) => chave in alteracao)) {
      return c.json(
        { erro: 'Esta opção foi definida pelo administrador e não pode ser mudada.' },
        403,
      );
    }
    const gravar = juntarPreferencias(linha?.preferencias, alteracao);
    const problema = problemaNosAtalhos(gravar.atalhos ?? {});
    if (problema) return c.json({ erro: problema }, 422);

    await db
      .update(usuarios)
      .set({ preferencias: gravar, atualizadoEm: new Date() })
      .where(eq(usuarios.id, usuario.id));
    return c.json({
      preferencias: resolverPreferencias(gravar, {
        valores: valoresDoAdmin(padroes),
        travadas,
      }),
    });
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

  /** Onde a pessoa está conectada (Meu perfil), com a sessão deste aparelho marcada. */
  .get('/sessoes', async (c) => {
    const token = getCookie(c, nomeCookie(c, COOKIE_SESSAO));
    const atual = token ? await hashToken(token) : null;
    const linhas = await listarSessoes(criarDb(c.env.DB), c.get('usuario')!.id);
    return c.json({
      sessoes: linhas.map((s) => ({
        id: s.id,
        userAgent: s.userAgent,
        criadaEm: s.criadaEm.getTime(),
        ultimoUsoEm: s.ultimoUsoEm.getTime(),
        atual: s.id === atual,
      })),
    });
  })

  /** Encerra uma sessão da pessoa em outro aparelho (a deste aparelho sai por "Sair"). */
  .delete('/sessoes/:id', async (c) => {
    const usuario = c.get('usuario')!;
    const db = criarDb(c.env.DB);
    const encerrada = await encerrarSessaoDoUsuario(db, usuario.id, c.req.param('id'));
    if (!encerrada) return c.json({ erro: 'Esta sessão já foi encerrada.' }, 404);
    await registrarAuditoria(db, {
      usuarioId: usuario.id,
      usuarioEmail: usuario.email,
      usuarioNome: usuario.nome,
      acao: 'sessao.encerrada',
      entidade: 'sessao',
      antes: { aparelho: encerrada.userAgent },
      ip: c.req.header('cf-connecting-ip') ?? null,
    });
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
