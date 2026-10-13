import { describe, expect, it } from 'vitest';
import { ErroLoginGoogle, trocarCodigoPorPerfil } from './google';

const agora = Date.UTC(2026, 9, 9, 12);

function idToken(claims: Record<string, unknown>) {
  const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  return `${b64({ alg: 'RS256' })}.${b64(claims)}.assinatura`;
}

const claimsValidas = {
  iss: 'https://accounts.google.com',
  aud: 'cliente',
  exp: agora / 1000 + 300,
  nonce: 'n1',
  email: 'ana@exemplo.com',
  email_verified: true,
  name: 'Ana Souza',
  picture: 'https://exemplo.com/foto.jpg',
};

function trocar(claims: Record<string, unknown>, status = 200) {
  const fetcher = (async () =>
    new Response(JSON.stringify({ id_token: idToken(claims) }), { status })) as typeof fetch;
  return trocarCodigoPorPerfil(
    {
      clientId: 'cliente',
      clientSecret: 'segredo',
      code: 'c',
      codeVerifier: 'v',
      redirectUri: 'http://localhost/api/auth/retorno',
      nonce: 'n1',
    },
    fetcher,
    agora,
  );
}

describe('login com Google', () => {
  it('devolve nome, e-mail e foto quando o token confere', async () => {
    expect(await trocar(claimsValidas)).toEqual({
      email: 'ana@exemplo.com',
      nome: 'Ana Souza',
      fotoUrl: 'https://exemplo.com/foto.jpg',
    });
  });

  it.each([
    ['destinatário de outro app', { aud: 'outro' }],
    ['token vencido', { exp: agora / 1000 - 1 }],
    ['nonce diferente', { nonce: 'n2' }],
    ['e-mail não verificado', { email_verified: false }],
    ['emissor estranho', { iss: 'https://outro.com' }],
  ])('recusa %s', async (_, alteracao) => {
    await expect(trocar({ ...claimsValidas, ...alteracao })).rejects.toBeInstanceOf(
      ErroLoginGoogle,
    );
  });

  it('recusa quando o Google não aceita o código', async () => {
    await expect(trocar(claimsValidas, 400)).rejects.toBeInstanceOf(ErroLoginGoogle);
  });
});
