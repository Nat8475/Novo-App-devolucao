import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { nomeCookie, opcoesCookie } from '../auth/cookies';
import { concluirLogin, type ResultadoLogin } from '../auth/concluir-login';
import { ErroLoginGoogle, montarUrlAutorizacao, trocarCodigoPorPerfil } from '../auth/google';
import { ehVisitante, exigeChaveSimulado, modoLogin, podeEntrarSimulado } from '../auth/modo';
import { encerrarSessao } from '../auth/sessoes';
import { desafioPkce, gerarToken } from '../auth/token';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { COOKIE_SESSAO } from '../middleware/sessao';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Guarda state, verificador PKCE e nonce entre a ida ao Google e a volta. */
const COOKIE_LOGIN = 'rms_login';
/** Guarda quem tentou entrar sem acesso, para a tela "Acesso não autorizado". */
const COOKIE_TENTATIVA = 'rms_tentativa';

const DEZ_MINUTOS = 10 * 60;

const tentativaSchema = z.object({
  email: z.string(),
  nome: z.string(),
  motivo: z.enum(['nao-cadastrado', 'desativado']),
  quando: z.number(),
});

const loginSimuladoSchema = z.object({
  email: z.email({ error: 'Informe um e-mail válido.' }),
  nome: z.string().trim().max(120).default(''),
  manterConectado: z.boolean().default(false),
  /** Só no ambiente de testes publicado (ver exigeChaveSimulado). */
  chave: z.string().max(200).optional(),
});

export const auth = new Hono<AppEnv>()
  /** Como o login funciona aqui e se "manter conectado" está disponível. */
  .get('/config', async (c) => {
    const config = await lerConfiguracao(criarDb(c.env.DB), 'sessao');
    const modo = modoLogin(c.env, c.req.url);
    return c.json({
      modo,
      permitirManterConectado: config.permitirManterConectado,
      pedirChaveSimulado: modo === 'simulado' && exigeChaveSimulado(c.req.url),
    });
  })

  /** Início do login: leva ao Google (ou à tela do login simulado). */
  .get('/entrar', async (c) => {
    const manter = c.req.query('manter') === '1';
    const modo = modoLogin(c.env, c.req.url);

    if (modo === 'simulado') return c.redirect(`/entrar/simulado${manter ? '?manter=1' : ''}`);
    if (modo === 'indisponivel') return c.redirect('/entrar?erro=indisponivel');

    const state = gerarToken();
    const nonce = gerarToken();
    const verificador = gerarToken();
    setCookie(
      c,
      nomeCookie(c, COOKIE_LOGIN),
      JSON.stringify({ state, nonce, verificador, manter }),
      {
        ...opcoesCookie(c),
        maxAge: DEZ_MINUTOS,
      },
    );
    return c.redirect(
      montarUrlAutorizacao({
        clientId: c.env.GOOGLE_CLIENT_ID,
        redirectUri: urlRetorno(c),
        state,
        nonce,
        codeChallenge: await desafioPkce(verificador),
      }),
    );
  })

  /** Volta do Google. */
  .get('/retorno', async (c) => {
    const salvo = lerJson(getCookie(c, nomeCookie(c, COOKIE_LOGIN)));
    deleteCookie(c, nomeCookie(c, COOKIE_LOGIN), opcoesCookie(c));

    if (c.req.query('error')) return c.redirect('/entrar?erro=cancelado');
    const code = c.req.query('code');
    if (
      modoLogin(c.env, c.req.url) !== 'google' ||
      !code ||
      !salvo ||
      salvo.state !== c.req.query('state')
    ) {
      return c.redirect('/entrar?erro=falhou');
    }

    try {
      const perfil = await trocarCodigoPorPerfil({
        clientId: c.env.GOOGLE_CLIENT_ID,
        clientSecret: c.env.GOOGLE_CLIENT_SECRET!,
        code,
        codeVerifier: String(salvo.verificador),
        redirectUri: urlRetorno(c),
        nonce: String(salvo.nonce),
      });
      const resultado = await entrar(c, perfil, salvo.manter === true);
      return c.redirect(resultado.destino);
    } catch (erro) {
      if (erro instanceof ErroLoginGoogle) {
        console.warn('Login com Google recusado:', erro.message);
        return c.redirect('/entrar?erro=falhou');
      }
      throw erro;
    }
  })

  /** Login simulado (sem Google): só no ambiente de testes ou no computador local. */
  .post('/simulado', validarJson(loginSimuladoSchema), async (c) => {
    if (modoLogin(c.env, c.req.url) !== 'simulado') {
      return c.json({ erro: 'O login simulado não está disponível neste ambiente.' }, 403);
    }
    const dados = c.req.valid('json');
    if (
      exigeChaveSimulado(c.req.url) &&
      !(await podeEntrarSimulado(c.env, dados.email, dados.chave ?? ''))
    ) {
      console.warn('Login simulado recusado: chave incorreta.');
      return c.json({ erro: 'Chave do ambiente de testes incorreta.' }, 403);
    }
    const resultado = await entrar(
      c,
      {
        email: dados.email,
        // Conta compartilhada: quem entra não troca o nome que os outros veem.
        nome: ehVisitante(dados.email) ? 'Visitante' : dados.nome || dados.email,
        fotoUrl: null,
      },
      dados.manterConectado,
    );
    return c.json({ destino: resultado.destino });
  })

  /**
   * Quem está logado (ou 401). Leva também os nomes e as cores dos status (Painel Admin ›
   * Listas editáveis), que todas as telas usam e não dependem de permissão.
   */
  .get('/sessao', async (c) => {
    const usuario = c.get('usuario');
    if (!usuario) return c.json({ erro: 'Não há sessão aberta.' }, 401);
    const status = await lerConfiguracao(criarDb(c.env.DB), 'status');
    return c.json({ usuario, status });
  })

  /** Dados da última tentativa negada, para a tela "Acesso não autorizado". */
  .get('/tentativa', (c) => {
    const tentativa = tentativaSchema.safeParse(
      lerJson(getCookie(c, nomeCookie(c, COOKIE_TENTATIVA))),
    );
    if (!tentativa.success) return c.json({ erro: 'Nenhuma tentativa recente.' }, 404);
    return c.json({ tentativa: tentativa.data });
  })

  .post('/sair', async (c) => {
    const token = getCookie(c, nomeCookie(c, COOKIE_SESSAO));
    const usuario = c.get('usuario');
    const db = criarDb(c.env.DB);
    if (token) await encerrarSessao(db, token);
    if (usuario) {
      await registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        acao: 'acesso.saida',
        ip: c.req.header('cf-connecting-ip') ?? null,
      });
    }
    deleteCookie(c, nomeCookie(c, COOKIE_SESSAO), opcoesCookie(c));
    return c.json({ ok: true });
  });

/** Aplica o resultado do login: cookie de sessão ou registro da tentativa negada. */
async function entrar(
  c: Context<AppEnv>,
  perfil: { email: string; nome: string; fotoUrl: string | null },
  manterConectado: boolean,
): Promise<{ destino: string }> {
  const resultado: ResultadoLogin = await concluirLogin(criarDb(c.env.DB), perfil, {
    adminInicialEmail: c.env.ADMIN_INICIAL_EMAIL,
    manterConectado,
    userAgent: c.req.header('user-agent'),
    ip: c.req.header('cf-connecting-ip'),
  });

  if (resultado.tipo === 'negado') {
    setCookie(
      c,
      nomeCookie(c, COOKIE_TENTATIVA),
      JSON.stringify({
        email: perfil.email.trim().toLowerCase(),
        nome: perfil.nome,
        motivo: resultado.motivo,
        quando: Date.now(),
      }),
      { ...opcoesCookie(c), maxAge: DEZ_MINUTOS },
    );
    return { destino: '/acesso-negado' };
  }

  deleteCookie(c, nomeCookie(c, COOKIE_TENTATIVA), opcoesCookie(c));
  // Quem entra de novo no mesmo navegador não deixa a sessão anterior aberta no banco.
  const anterior = getCookie(c, nomeCookie(c, COOKIE_SESSAO));
  if (anterior) await encerrarSessao(criarDb(c.env.DB), anterior);
  setCookie(c, nomeCookie(c, COOKIE_SESSAO), resultado.token, {
    ...opcoesCookie(c),
    // Sem "manter conectado" o cookie some ao fechar o navegador.
    ...(resultado.manterConectado ? { expires: new Date(resultado.expiraEm) } : {}),
  });
  return { destino: '/' };
}

function urlRetorno(c: Context<AppEnv>) {
  return `${new URL(c.req.url).origin}/api/auth/retorno`;
}

function lerJson(valor: string | undefined): Record<string, unknown> | null {
  if (!valor) return null;
  try {
    return JSON.parse(valor) as Record<string, unknown>;
  } catch {
    return null;
  }
}
