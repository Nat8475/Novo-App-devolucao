import { getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { valoresDoAdmin } from '@/shared/padroes-usuarios';
import type { Permissao } from '@/shared/permissoes';
import { nomeCookie } from '../auth/cookies';
import { validarSessao } from '../auth/sessoes';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import type { AppEnv } from '../tipos';

export const COOKIE_SESSAO = 'rms_sessao';

/**
 * Endereços da API abertos sem login. Todo o resto exige sessão. A página da filial
 * (`/api/filial/`) se protege pelo token do link (requisitos §9.4).
 */
export const PUBLICOS = [
  '/api/saude',
  '/api/auth/',
  '/api/filial/',
  '/api/tv/',
  '/api/sistema/publico',
];

/** Lê o cookie da sessão e deixa o usuário em `c.var.usuario` (quando houver). */
export const carregarSessao = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, nomeCookie(c, COOKIE_SESSAO));
  if (token) {
    const db = criarDb(c.env.DB);
    const [config, padroes] = await Promise.all([
      lerConfiguracao(db, 'sessao'),
      lerConfiguracao(db, 'padroesUsuarios'),
    ]);
    const usuario = await validarSessao(db, token, config, Date.now(), {
      valores: valoresDoAdmin(padroes),
      travadas: padroes.travadas,
    });
    c.set('usuario', usuario ?? undefined);
  }
  await next();
});

/** Bloqueia com 401 quem não está logado, exceto nos endereços públicos. */
export const exigirLogin = createMiddleware<AppEnv>(async (c, next) => {
  if (PUBLICOS.some((p) => c.req.path === p || c.req.path.startsWith(p))) return next();
  if (!c.get('usuario')) {
    return c.json({ erro: 'Sua sessão terminou. Entre de novo para continuar.' }, 401);
  }
  await next();
});

/**
 * Bloqueia com 403 quem não tem a permissão (use nas rotas de cada área).
 * Com várias, basta ter uma delas.
 */
export function exigirPermissao(...permissoes: [Permissao, ...Permissao[]]) {
  // `permissoes` fica no middleware para a lista de rotas da documentação (docs/api-rotas.md).
  const middleware = createMiddleware<AppEnv>(async (c, next) => {
    const doUsuario = c.get('usuario')?.permissoes ?? [];
    if (!permissoes.some((p) => doUsuario.includes(p))) {
      return c.json(
        { erro: 'Você não tem permissão para esta ação. Fale com o administrador.' },
        403,
      );
    }
    await next();
  });
  return Object.assign(middleware, { permissoes });
}
