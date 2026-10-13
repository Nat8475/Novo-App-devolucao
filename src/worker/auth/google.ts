/**
 * Login com Google (OpenID Connect, fluxo "authorization code" com PKCE).
 * Pede só nome, e-mail e foto (escopos openid, email e profile; requisitos §5.1).
 */

const URL_AUTORIZACAO = 'https://accounts.google.com/o/oauth2/v2/auth';
const URL_TOKEN = 'https://oauth2.googleapis.com/token';
export const EMISSORES = ['https://accounts.google.com', 'accounts.google.com'];

export type PerfilGoogle = { email: string; nome: string; fotoUrl: string | null };

export function montarUrlAutorizacao(dados: {
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  codeChallenge: string;
}): string {
  const url = new URL(URL_AUTORIZACAO);
  url.search = new URLSearchParams({
    client_id: dados.clientId,
    redirect_uri: dados.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state: dados.state,
    nonce: dados.nonce,
    code_challenge: dados.codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return url.toString();
}

export class ErroLoginGoogle extends Error {}

/**
 * Troca o código pelo id_token e devolve o perfil.
 * O id_token vem direto do Google pelo canal autenticado (HTTPS + client_secret),
 * então basta conferir emissor, destinatário, validade, nonce e e-mail verificado.
 */
export async function trocarCodigoPorPerfil(
  dados: {
    clientId: string;
    clientSecret: string;
    code: string;
    codeVerifier: string;
    redirectUri: string;
    nonce: string;
  },
  fetcher: typeof fetch = fetch,
  agora = Date.now(),
): Promise<PerfilGoogle> {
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
  if (!resposta.ok)
    throw new ErroLoginGoogle(`Google respondeu ${resposta.status} na troca do código`);

  const { id_token: idToken } = (await resposta.json()) as { id_token?: string };
  if (!idToken) throw new ErroLoginGoogle('Resposta do Google sem id_token');

  const claims = lerPayloadJwt(idToken);
  if (!EMISSORES.includes(String(claims.iss))) throw new ErroLoginGoogle('Emissor inválido');
  if (claims.aud !== dados.clientId) throw new ErroLoginGoogle('Destinatário inválido');
  if (typeof claims.exp !== 'number' || claims.exp * 1000 <= agora)
    throw new ErroLoginGoogle('Token vencido');
  if (claims.nonce !== dados.nonce) throw new ErroLoginGoogle('Nonce não confere');
  if (claims.email_verified !== true || typeof claims.email !== 'string')
    throw new ErroLoginGoogle('E-mail não verificado no Google');

  return {
    email: claims.email,
    nome: typeof claims.name === 'string' && claims.name ? claims.name : claims.email,
    fotoUrl: typeof claims.picture === 'string' ? claims.picture : null,
  };
}

export function lerPayloadJwt(jwt: string): Record<string, unknown> {
  const partes = jwt.split('.');
  if (partes.length !== 3) throw new ErroLoginGoogle('id_token mal formado');
  const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
  const json = new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
  return JSON.parse(json) as Record<string, unknown>;
}
