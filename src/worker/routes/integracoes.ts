import { and, eq, gte, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { fimDaMensagem, gerarSeparador, inicioDaMensagem } from '@/shared/emails/mime';
import { chaveIntegracaoSchema, ultimos4 } from '@/shared/integracoes';
import { nomeCookie, opcoesCookie } from '../auth/cookies';
import { desafioPkce, gerarToken } from '../auth/token';
import { cifrar, decifrar, ErroCriptografia } from '../cripto';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { consultasMeuDanfe, integracoes, usuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { emailsEnviadosHoje } from '../services/emails-nfd';
import {
  enderecoLocal,
  ErroAutorizacaoGmail,
  lerCredencialGmail,
  MENSAGENS_FALHA_GMAIL,
  montarUrlAutorizacaoGmail,
  prepararGmail,
  SERVICO_GMAIL,
  trocarCodigoGmail,
} from '../services/gmail';
import { inicioDoMes } from '../services/lancamento';
import { prepararMeuDanfe, testarChaveMeuDanfe } from '../services/meu-danfe';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Guarda state e verificador PKCE entre a ida ao Google e a volta (autorizar o Gmail). */
const COOKIE_GMAIL = 'rms_gmail';

const urlRetornoGmail = (c: Context<AppEnv>) =>
  `${new URL(c.req.url).origin}/api/integracoes/gmail/retorno`;

const TELA_INTEGRACOES = '/painel-admin/integracoes';

/** Estado da conta do Gmail para o cartão "Conta Gmail de envio" (rodada 3c). */
async function estadoGmail(c: Context<AppEnv>) {
  const db = criarDb(c.env.DB);
  const local = enderecoLocal(c.req.url);
  const [cliente, credencial, registro, enviadosHoje, config] = await Promise.all([
    prepararGmail(db, c.env, local),
    lerCredencialGmail(db, c.env.CHAVE_CRIPTOGRAFIA),
    db
      .select({
        atualizadoEm: integracoes.atualizadoEm,
        por: sql<string | null>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
      })
      .from(integracoes)
      .leftJoin(usuarios, eq(usuarios.id, integracoes.atualizadoPor))
      .where(eq(integracoes.servico, SERVICO_GMAIL))
      .get(),
    emailsEnviadosHoje(db),
    lerConfiguracao(db, 'gmail'),
  ]);
  return {
    modo: cliente.modo,
    conta: credencial && credencial !== 'ilegivel' ? credencial.email : null,
    ilegivel: credencial === 'ilegivel',
    autorizadaEm: registro?.atualizadoEm.getTime() ?? null,
    por: registro?.por ?? null,
    /** Autorizar usa o mesmo app OAuth do login com Google. */
    podeAutorizar: Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET),
    enviadosHoje,
    limiteDiario: config.limiteDiario,
    /** Ambiente de testes (ou computador local): os e-mails vão só para estes endereços. */
    ambienteTestes:
      c.env.AMBIENTE === 'testes' || local ? { destinos: config.destinosAmbienteTestes } : null,
  };
}

/**
 * Painel Admin › Integrações (requisitos §2 e §17; rodada 3c): chaves dos serviços externos,
 * guardadas criptografadas e mostradas só com os 4 últimos caracteres. O Meu DANFE e a conta do
 * Gmail que envia os e-mails.
 */
export const rotasIntegracoes = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))

  .get('/', async (c) => {
    const db = criarDb(c.env.DB);
    const [{ modo, origem }, chave, [consumo], { custoConsultaCentavos }] = await Promise.all([
      prepararMeuDanfe(db, c.env, c.req.url),
      db
        .select({
          ultimos4: integracoes.ultimos4,
          atualizadoEm: integracoes.atualizadoEm,
          por: sql<string | null>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
        })
        .from(integracoes)
        .leftJoin(usuarios, eq(usuarios.id, integracoes.atualizadoPor))
        .where(eq(integracoes.servico, 'meu-danfe'))
        .get(),
      db
        .select({ consultasPagas: sql<number>`count(*)` })
        .from(consultasMeuDanfe)
        .where(
          and(
            eq(consultasMeuDanfe.cobrada, true),
            gte(consultasMeuDanfe.realizadaEm, new Date(inicioDoMes())),
          ),
        ),
      lerConfiguracao(db, 'meuDanfe'),
    ]);
    return c.json({
      gmail: await estadoGmail(c),
      meuDanfe: {
        modo,
        origem,
        chave: chave
          ? { ultimos4: chave.ultimos4, atualizadoEm: chave.atualizadoEm.getTime(), por: chave.por }
          : origem === 'servidor'
            ? { ultimos4: ultimos4(c.env.MEUDANFE_API_KEY ?? ''), atualizadoEm: null, por: null }
            : null,
        consumoMes: {
          consultasPagas: consumo.consultasPagas,
          valorCentavos: consumo.consultasPagas * custoConsultaCentavos,
        },
      },
    });
  })

  /** Cadastra ou troca a chave da API (criptografada; a auditoria guarda só os 4 últimos). */
  .put('/meu-danfe', validarJson(chaveIntegracaoSchema), async (c) => {
    const { apiKey } = c.req.valid('json');
    const db = criarDb(c.env.DB);
    let valorCifrado: string;
    try {
      valorCifrado = await cifrar(apiKey, c.env.CHAVE_CRIPTOGRAFIA);
    } catch (erro) {
      if (erro instanceof ErroCriptografia) return c.json({ erro: erro.message }, 503);
      throw erro;
    }
    const usuario = c.get('usuario')!;
    const anterior = await db
      .select({ ultimos4: integracoes.ultimos4 })
      .from(integracoes)
      .where(eq(integracoes.servico, 'meu-danfe'))
      .get();
    const valores = {
      valorCifrado,
      ultimos4: ultimos4(apiKey),
      atualizadoEm: new Date(),
      atualizadoPor: usuario.id,
    };
    await db.batch([
      db
        .insert(integracoes)
        .values({ servico: 'meu-danfe', ...valores })
        .onConflictDoUpdate({ target: integracoes.servico, set: valores }),
      registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        acao: 'integracao.alterada',
        entidade: 'integracao',
        entidadeId: 'meu-danfe',
        antes: anterior ? { chave: `…${anterior.ultimos4}` } : null,
        depois: { chave: `…${valores.ultimos4}` },
      }),
    ]);
    return c.json({ ultimos4: valores.ultimos4 });
  })

  /** Tira a chave cadastrada (volta ao segredo do servidor ou ao modo sem Meu DANFE). */
  .delete('/meu-danfe', async (c) => {
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const anterior = await db
      .select({ ultimos4: integracoes.ultimos4 })
      .from(integracoes)
      .where(eq(integracoes.servico, 'meu-danfe'))
      .get();
    if (!anterior) return c.json({ erro: 'Não há chave cadastrada.' }, 404);
    await db.batch([
      db.delete(integracoes).where(eq(integracoes.servico, 'meu-danfe')),
      registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        acao: 'integracao.removida',
        entidade: 'integracao',
        entidadeId: 'meu-danfe',
        antes: { chave: `…${anterior.ultimos4}` },
      }),
    ]);
    return c.json({ ok: true });
  })

  /**
   * Testa a conexão com uma consulta grátis: a chave digitada (antes de salvar) ou a que está
   * em uso.
   */
  .post(
    '/meu-danfe/testar',
    validarJson(z.object({ apiKey: z.string().trim().max(300).optional() })),
    async (c) => {
      const db = criarDb(c.env.DB);
      let apiKey = c.req.valid('json').apiKey;
      if (!apiKey) {
        const guardada = await db
          .select({ valorCifrado: integracoes.valorCifrado })
          .from(integracoes)
          .where(eq(integracoes.servico, 'meu-danfe'))
          .get();
        try {
          apiKey = guardada
            ? await decifrar(guardada.valorCifrado, c.env.CHAVE_CRIPTOGRAFIA)
            : c.env.MEUDANFE_API_KEY;
        } catch (erro) {
          if (erro instanceof ErroCriptografia)
            return c.json({ ok: false, mensagem: erro.message });
          throw erro;
        }
      }
      if (!apiKey) {
        return c.json({ ok: false, mensagem: 'Não há chave cadastrada. Cadastre a chave da API.' });
      }
      return c.json(await testarChaveMeuDanfe(apiKey));
    },
  )

  /**
   * Autoriza a conta do Gmail que envia os e-mails (requisitos §10.1): leva ao Google com o
   * escopo `gmail.send`. Quem autoriza escolhe a conta (ex.: devolucao@transben.com.br).
   */
  .get('/gmail/autorizar', async (c) => {
    if (!c.env.GOOGLE_CLIENT_ID || !c.env.GOOGLE_CLIENT_SECRET) {
      return c.redirect(`${TELA_INTEGRACOES}?gmail=sem-google`);
    }
    const state = gerarToken();
    const verificador = gerarToken();
    setCookie(c, nomeCookie(c, COOKIE_GMAIL), JSON.stringify({ state, verificador }), {
      ...opcoesCookie(c),
      maxAge: 10 * 60,
    });
    return c.redirect(
      montarUrlAutorizacaoGmail({
        clientId: c.env.GOOGLE_CLIENT_ID,
        redirectUri: urlRetornoGmail(c),
        state,
        codeChallenge: await desafioPkce(verificador),
      }),
    );
  })

  /** Volta do Google: guarda o token de atualização (criptografado) e o e-mail da conta. */
  .get('/gmail/retorno', async (c) => {
    let salvo: { state?: string; verificador?: string } | null;
    try {
      salvo = JSON.parse(getCookie(c, nomeCookie(c, COOKIE_GMAIL)) ?? 'null');
    } catch {
      salvo = null;
    }
    deleteCookie(c, nomeCookie(c, COOKIE_GMAIL), opcoesCookie(c));
    if (c.req.query('error')) return c.redirect(`${TELA_INTEGRACOES}?gmail=cancelado`);
    const code = c.req.query('code');
    if (!code || !salvo?.state || salvo.state !== c.req.query('state')) {
      return c.redirect(`${TELA_INTEGRACOES}?gmail=falhou`);
    }
    let credencial;
    try {
      credencial = await trocarCodigoGmail({
        clientId: c.env.GOOGLE_CLIENT_ID,
        clientSecret: c.env.GOOGLE_CLIENT_SECRET!,
        code,
        codeVerifier: String(salvo.verificador),
        redirectUri: urlRetornoGmail(c),
      });
    } catch (erro) {
      if (erro instanceof ErroAutorizacaoGmail) {
        console.warn('Autorização do Gmail recusada:', erro.message);
        return c.redirect(
          `${TELA_INTEGRACOES}?gmail=${erro.message === 'sem-permissao-envio' ? 'sem-permissao' : 'falhou'}`,
        );
      }
      throw erro;
    }
    let valorCifrado: string;
    try {
      valorCifrado = await cifrar(JSON.stringify(credencial), c.env.CHAVE_CRIPTOGRAFIA);
    } catch (erro) {
      if (erro instanceof ErroCriptografia)
        return c.redirect(`${TELA_INTEGRACOES}?gmail=sem-chave`);
      throw erro;
    }
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const anterior = await lerCredencialGmail(db, c.env.CHAVE_CRIPTOGRAFIA);
    const valores = {
      valorCifrado,
      ultimos4: ultimos4(credencial.refreshToken),
      atualizadoEm: new Date(),
      atualizadoPor: usuario.id,
    };
    await db.batch([
      db
        .insert(integracoes)
        .values({ servico: SERVICO_GMAIL, ...valores })
        .onConflictDoUpdate({ target: integracoes.servico, set: valores }),
      registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        acao: 'integracao.alterada',
        entidade: 'integracao',
        entidadeId: SERVICO_GMAIL,
        antes: anterior && anterior !== 'ilegivel' ? { conta: anterior.email } : null,
        depois: { conta: credencial.email },
      }),
    ]);
    return c.redirect(`${TELA_INTEGRACOES}?gmail=autorizado`);
  })

  /** Desconecta a conta (os e-mails deixam de sair até autorizar outra). */
  .delete('/gmail', async (c) => {
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const anterior = await lerCredencialGmail(db, c.env.CHAVE_CRIPTOGRAFIA);
    if (!anterior) return c.json({ erro: 'Não há conta autorizada.' }, 404);
    await db.batch([
      db.delete(integracoes).where(eq(integracoes.servico, SERVICO_GMAIL)),
      registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        acao: 'integracao.removida',
        entidade: 'integracao',
        entidadeId: SERVICO_GMAIL,
        antes: anterior !== 'ilegivel' ? { conta: anterior.email } : null,
      }),
    ]);
    return c.json({ ok: true });
  })

  /** "Enviar teste": uma mensagem curta para quem está testando. */
  .post('/gmail/testar', async (c) => {
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const [cliente, config] = await Promise.all([
      prepararGmail(db, c.env, enderecoLocal(c.req.url)),
      lerConfiguracao(db, 'gmail'),
    ]);
    if (cliente.modo === 'nao-configurado') {
      return c.json({ ok: false, mensagem: MENSAGENS_FALHA_GMAIL['nao-configurado'] });
    }
    const separador = gerarSeparador();
    const texto = `Teste de envio do RMS Transben, pedido por ${usuario.nome || usuario.email}. Se chegou, a conta está funcionando.`;
    const mensagem = new TextEncoder().encode(
      inicioDaMensagem(
        {
          de: { nome: config.nomeRemetente, email: cliente.conta ?? 'envio@rms-transben.invalid' },
          para: [usuario.email],
          copia: [],
          assunto: 'Teste de envio · RMS Transben',
          messageId: `<rms.teste.${crypto.randomUUID()}@${(cliente.conta ?? 'a@rms-transben.invalid').split('@')[1]}>`,
        },
        { texto, html: `<p>${texto}</p>`, imagens: [] },
        separador,
      ) + fimDaMensagem(separador),
    );
    const resultado = await cliente.enviar({ corpo: mensagem, tamanho: mensagem.length });
    if (!resultado.ok)
      return c.json({ ok: false, mensagem: MENSAGENS_FALHA_GMAIL[resultado.falha] });
    return c.json({
      ok: true,
      mensagem:
        cliente.modo === 'simulado'
          ? 'Modo simulado: o teste foi registrado, mas nada saiu.'
          : `Teste enviado para ${usuario.email}. Confira a caixa de entrada.`,
    });
  });
