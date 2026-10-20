import { Hono } from 'hono';
import { TOKEN_LINK } from '@/shared/filial';
import { ErroCriptografia } from '../cripto';
import { criarDb } from '../db/cliente';
import { exigirPermissao } from '../middleware/sessao';
import { abrirTv, gerarLinkTv, revogarLinkTv, situacaoLinkTv } from '../services/tv';
import type { AppEnv } from '../tipos';

const LINK_INVALIDO = { erro: 'Link não encontrado. Peça ao administrador o link do Modo TV.' };

/**
 * Modo TV sem login (requisitos §13.6): /api/tv/* é público (middleware/sessao.ts) e se protege
 * pelo token do link (comparado pelo hash). Só devolve os números agregados dos painéis.
 */
export const rotasTv = new Hono<AppEnv>().get('/:token', async (c) => {
  const token = c.req.param('token');
  if (!TOKEN_LINK.test(token)) return c.json(LINK_INVALIDO, 404);
  const dados = await abrirTv(criarDb(c.env.DB), token);
  if (!dados) return c.json(LINK_INVALIDO, 404);
  c.header('Cache-Control', 'no-store');
  c.header('X-Robots-Tag', 'noindex');
  return c.json(dados);
});

function autorDe(c: {
  get: (k: 'usuario') => AppEnv['Variables']['usuario'];
  req: { header: (n: string) => string | undefined };
}) {
  const usuario = c.get('usuario')!;
  return {
    usuarioId: usuario.id,
    usuarioEmail: usuario.email,
    usuarioNome: usuario.nome,
    ip: c.req.header('cf-connecting-ip') ?? null,
  };
}

/** Painel Admin › Modo TV: link da TV (com login e permissão do Painel Admin). */
export const rotasLinksTv = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))

  .get('/', async (c) =>
    c.json(
      await situacaoLinkTv(criarDb(c.env.DB), c.env.CHAVE_CRIPTOGRAFIA, new URL(c.req.url).origin),
    ),
  )

  /** Gera o link novo (revoga o atual). */
  .post('/', async (c) => {
    try {
      const criado = await gerarLinkTv(
        criarDb(c.env.DB),
        autorDe(c),
        c.env.CHAVE_CRIPTOGRAFIA,
        new URL(c.req.url).origin,
      );
      return c.json(criado, 201);
    } catch (e) {
      if (e instanceof ErroCriptografia) return c.json({ erro: e.message }, 500);
      throw e;
    }
  })

  .post('/revogar', async (c) => {
    if (!(await revogarLinkTv(criarDb(c.env.DB), autorDe(c)))) {
      return c.json({ erro: 'Não há link ativo do Modo TV.' }, 404);
    }
    return c.json({ ok: true });
  });
