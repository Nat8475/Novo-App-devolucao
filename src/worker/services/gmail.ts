import { eq } from 'drizzle-orm';
import type { ModoGmail } from '@/shared/emails/envio';
import { EMISSORES, lerPayloadJwt } from '../auth/google';
import { decifrar } from '../cripto';
import type { Db } from '../db/cliente';
import { integracoes } from '../db/schema';

/**
 * Adaptador do Gmail (requisitos §10.1): a conta que envia é autorizada uma vez pelo Admin no
 * Painel Admin › Integrações (OAuth com o escopo `gmail.send`, separado do login dos usuários).
 * O token de atualização fica criptografado em `integracoes` (serviço `gmail`).
 *
 * Tem modo simulado para os testes e o ambiente de testes: registra o envio sem mandar nada.
 */

export const SERVICO_GMAIL = 'gmail';

const URL_AUTORIZACAO = 'https://accounts.google.com/o/oauth2/v2/auth';
const URL_TOKEN = 'https://oauth2.googleapis.com/token';
const URL_ENVIO =
  'https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=multipart';
export const ESCOPO_GMAIL = 'https://www.googleapis.com/auth/gmail.send';

/** O que fica guardado (criptografado) da conta autorizada. */
export type CredencialGmail = { refreshToken: string; email: string };

export type FalhaGmail = 'autorizacao' | 'limite' | 'recusado' | 'indisponivel' | 'nao-configurado';

export const MENSAGENS_FALHA_GMAIL: Record<FalhaGmail, string> = {
  autorizacao:
    'A conta do Gmail foi desconectada ou perdeu a autorização. Peça ao administrador para autorizar de novo em Painel Admin › Integrações.',
  limite: 'O Gmail recusou por limite de envios. Tente de novo mais tarde.',
  recusado: 'O Gmail recusou a mensagem. Avise o administrador.',
  indisponivel: 'O Gmail não respondeu. Tente de novo em instantes.',
  'nao-configurado':
    'A conta do Gmail que envia os e-mails não está autorizada. Peça ao administrador para autorizar em Painel Admin › Integrações.',
};

export type ResultadoEnvioGmail =
  { ok: true; id: string; threadId: string } | { ok: false; falha: FalhaGmail };

export type MensagemGmail = {
  /** Mensagem MIME completa. */
  corpo: ReadableStream<Uint8Array> | Uint8Array;
  tamanho: number;
  /** Conversa da parte 1 (partes seguintes). */
  threadId?: string | null;
};

export interface ClienteGmail {
  modo: ModoGmail;
  /** E-mail da conta que envia (null sem conta). */
  conta: string | null;
  enviar(mensagem: MensagemGmail): Promise<ResultadoEnvioGmail>;
}

// --- Autorização da conta (Painel Admin) ---

export function montarUrlAutorizacaoGmail(dados: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL(URL_AUTORIZACAO);
  url.search = new URLSearchParams({
    client_id: dados.clientId,
    redirect_uri: dados.redirectUri,
    response_type: 'code',
    scope: `openid email ${ESCOPO_GMAIL}`,
    state: dados.state,
    code_challenge: dados.codeChallenge,
    code_challenge_method: 'S256',
    // offline + consent: o Google devolve o token de atualização, que não expira com o uso.
    access_type: 'offline',
    prompt: 'consent select_account',
  }).toString();
  return url.toString();
}

export class ErroAutorizacaoGmail extends Error {}

/** Troca o código da volta do Google pelo token de atualização e o e-mail da conta. */
export async function trocarCodigoGmail(
  dados: {
    clientId: string;
    clientSecret: string;
    code: string;
    codeVerifier: string;
    redirectUri: string;
  },
  fetcher: typeof fetch = fetch,
  agora = Date.now(),
): Promise<CredencialGmail> {
  const resposta = await fetcher(URL_TOKEN, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: dados.clientId,
      client_secret: dados.clientSecret,
      code: dados.code,
      code_verifier: dados.codeVerifier,
      redirect_uri: dados.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  if (!resposta.ok) {
    throw new ErroAutorizacaoGmail(`Google respondeu ${resposta.status} na troca do código`);
  }
  const corpo = (await resposta.json()) as {
    refresh_token?: string;
    id_token?: string;
    scope?: string;
  };
  if (!corpo.scope?.split(' ').includes(ESCOPO_GMAIL)) {
    throw new ErroAutorizacaoGmail('sem-permissao-envio');
  }
  if (!corpo.refresh_token || !corpo.id_token) {
    throw new ErroAutorizacaoGmail('Resposta do Google sem refresh_token ou id_token');
  }
  const claims = lerPayloadJwt(corpo.id_token);
  if (!EMISSORES.includes(String(claims.iss))) throw new ErroAutorizacaoGmail('Emissor inválido');
  if (claims.aud !== dados.clientId) throw new ErroAutorizacaoGmail('Destinatário inválido');
  if (typeof claims.exp !== 'number' || claims.exp * 1000 <= agora) {
    throw new ErroAutorizacaoGmail('Token vencido');
  }
  if (claims.email_verified !== true || typeof claims.email !== 'string') {
    throw new ErroAutorizacaoGmail('E-mail não verificado no Google');
  }
  return { refreshToken: corpo.refresh_token, email: claims.email.toLowerCase() };
}

// --- Envio ---

/** Token de acesso (vale 1 hora), a partir do token de atualização. */
/** Tokens de acesso já pedidos nesta execução (por token de atualização), com a hora em que vencem. */
export type CacheTokensGmail = Map<string, { token: string; venceEm: number }>;

async function obterTokenAcesso(
  dados: { clientId: string; clientSecret: string; refreshToken: string },
  fetcher: typeof fetch,
  cache?: CacheTokensGmail,
): Promise<{ ok: true; token: string } | { ok: false; falha: FalhaGmail }> {
  const guardado = cache?.get(dados.refreshToken);
  if (guardado && guardado.venceEm > Date.now()) return { ok: true, token: guardado.token };
  let resposta: Response;
  try {
    resposta = await fetcher(URL_TOKEN, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: dados.clientId,
        client_secret: dados.clientSecret,
        refresh_token: dados.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
  } catch {
    return { ok: false, falha: 'indisponivel' };
  }
  if (resposta.status === 400 || resposta.status === 401)
    return { ok: false, falha: 'autorizacao' };
  if (!resposta.ok) return { ok: false, falha: 'indisponivel' };
  const { access_token: token, expires_in: segundos } = (await resposta.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!token) return { ok: false, falha: 'indisponivel' };
  // Renova 5 minutos antes de vencer.
  cache?.set(dados.refreshToken, {
    token,
    venceEm: Date.now() + ((segundos ?? 3600) - 300) * 1000,
  });
  return { ok: true, token };
}

const codificador = new TextEncoder();

/**
 * Junta pedaços (texto já codificado ou fluxos) num fluxo só, sem ler tudo para a memória: a
 * mensagem passa pelo Worker sem gastar CPU (requisitos §18.3). No Worker o fluxo tem tamanho
 * conhecido (`FixedLengthStream`), como pedem o R2 e o `fetch`; nos testes (Node) não existe e
 * um fluxo comum basta.
 */
export function juntarFluxos(
  pedacos: (Uint8Array | ReadableStream<Uint8Array>)[],
  tamanho: number,
): ReadableStream<Uint8Array> {
  const { readable, writable } =
    typeof FixedLengthStream === 'function'
      ? new FixedLengthStream(tamanho)
      : new TransformStream<Uint8Array, Uint8Array>();
  void (async () => {
    try {
      for (const pedaco of pedacos) {
        if (pedaco instanceof Uint8Array) {
          const escritor = writable.getWriter();
          await escritor.write(pedaco);
          escritor.releaseLock();
        } else {
          await pedaco.pipeTo(writable, { preventClose: true });
        }
      }
      await writable.close();
    } catch (erro) {
      await writable.abort(erro).catch(() => undefined);
    }
  })();
  return readable as ReadableStream<Uint8Array>;
}

/** Cliente real: token de atualização → token de acesso → envio (upload multipart). */
export function clienteGmailReal(
  dados: { clientId: string; clientSecret: string; credencial: CredencialGmail },
  fetcher: typeof fetch = fetch,
  cache?: CacheTokensGmail,
): ClienteGmail {
  return {
    modo: 'real',
    conta: dados.credencial.email,
    async enviar(mensagem) {
      const acesso = await obterTokenAcesso(
        { ...dados, refreshToken: dados.credencial.refreshToken },
        fetcher,
        cache,
      );
      if (!acesso.ok) return acesso;

      const separador = `rms_up_${crypto.randomUUID().replace(/-/g, '')}`;
      const metadados = JSON.stringify(mensagem.threadId ? { threadId: mensagem.threadId } : {});
      const inicio = codificador.encode(
        `--${separador}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadados}\r\n` +
          `--${separador}\r\nContent-Type: message/rfc822\r\n\r\n`,
      );
      const fim = codificador.encode(`\r\n--${separador}--\r\n`);
      const tamanho = inicio.length + mensagem.tamanho + fim.length;

      let resposta: Response;
      try {
        resposta = await fetcher(URL_ENVIO, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${acesso.token}`,
            'content-type': `multipart/related; boundary=${separador}`,
            'content-length': String(tamanho),
          },
          body: juntarFluxos([inicio, mensagem.corpo, fim], tamanho),
          // Node (testes) exige ao mandar um fluxo; o Worker ignora.
          duplex: 'half',
        } as RequestInit);
      } catch {
        return { ok: false, falha: 'indisponivel' };
      }
      if (resposta.ok) {
        const { id, threadId } = (await resposta.json()) as { id: string; threadId: string };
        return { ok: true, id, threadId };
      }
      const texto = await resposta.text().catch(() => '');
      console.warn('Gmail recusou o envio:', resposta.status, texto.slice(0, 300));
      if (resposta.status === 401) {
        cache?.delete(dados.credencial.refreshToken);
        return { ok: false, falha: 'autorizacao' };
      }
      if (resposta.status === 429 || /RateLimitExceeded|LimitExceeded|quota/i.test(texto)) {
        return { ok: false, falha: 'limite' };
      }
      if (resposta.status === 403 && /insufficient|scope|permission/i.test(texto)) {
        return { ok: false, falha: 'autorizacao' };
      }
      if (resposta.status >= 500) return { ok: false, falha: 'indisponivel' };
      return { ok: false, falha: 'recusado' };
    },
  };
}

/** Modo simulado: o e-mail é registrado como enviado, mas não sai. */
export function clienteGmailSimulado(): ClienteGmail {
  return {
    modo: 'simulado',
    conta: null,
    async enviar(mensagem) {
      const conversa = mensagem.threadId ?? `simulado-${crypto.randomUUID()}`;
      // Consome o corpo, como faria o envio de verdade.
      if (!(mensagem.corpo instanceof Uint8Array)) await mensagem.corpo.cancel();
      return { ok: true, id: `simulado-${crypto.randomUUID()}`, threadId: conversa };
    },
  };
}

const naoConfigurado: ClienteGmail = {
  modo: 'nao-configurado',
  conta: null,
  async enviar() {
    return { ok: false, falha: 'nao-configurado' };
  },
};

/** Lê a conta autorizada: null sem conta; `'ilegivel'` se a chave do servidor mudou. */
export async function lerCredencialGmail(
  db: Db,
  chaveCriptografia: string | undefined,
): Promise<CredencialGmail | null | 'ilegivel'> {
  const guardada = await db
    .select({ valorCifrado: integracoes.valorCifrado })
    .from(integracoes)
    .where(eq(integracoes.servico, SERVICO_GMAIL))
    .get();
  if (!guardada) return null;
  try {
    return JSON.parse(await decifrar(guardada.valorCifrado, chaveCriptografia)) as CredencialGmail;
  } catch {
    return 'ilegivel';
  }
}

/**
 * Escolhe o Gmail deste ambiente:
 * - com a conta autorizada e o login com Google configurado (mesmo app OAuth), o de verdade;
 * - sem conta, o simulado, só no ambiente de testes ou no computador local;
 * - na produção publicada sem conta, "não configurado".
 */
export async function prepararGmail(
  db: Db,
  env: {
    AMBIENTE: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    CHAVE_CRIPTOGRAFIA?: string;
  },
  local: boolean,
  fetcher: typeof fetch = fetch,
  cache?: CacheTokensGmail,
): Promise<ClienteGmail> {
  const credencial = await lerCredencialGmail(db, env.CHAVE_CRIPTOGRAFIA);
  if (credencial && credencial !== 'ilegivel' && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    return clienteGmailReal(
      { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, credencial },
      fetcher,
      cache,
    );
  }
  if (credencial) return naoConfigurado;
  return env.AMBIENTE === 'testes' || local ? clienteGmailSimulado() : naoConfigurado;
}

/** O endereço é do computador local (como no login simulado e no Meu DANFE). */
export function enderecoLocal(url: string): boolean {
  const { hostname } = new URL(url);
  return hostname === 'localhost' || hostname === '127.0.0.1';
}
