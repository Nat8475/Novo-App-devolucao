import { describe, expect, it } from 'vitest';
import {
  type CacheTokensGmail,
  clienteGmailReal,
  clienteGmailSimulado,
  ErroAutorizacaoGmail,
  ESCOPO_GMAIL,
  juntarFluxos,
  trocarCodigoGmail,
} from './gmail';

const jwt = (claims: Record<string, unknown>) =>
  `x.${btoa(JSON.stringify(claims)).replace(/=+$/, '')}.y`;

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });

const credencial = { refreshToken: 'rt', email: 'envio@transben.com.br' };

describe('Gmail', () => {
  it('troca o código pelo token de atualização e o e-mail da conta', async () => {
    const fetcher = (async () =>
      json({
        refresh_token: 'rt-1',
        scope: `openid ${ESCOPO_GMAIL} email`,
        id_token: jwt({
          iss: 'https://accounts.google.com',
          aud: 'cliente',
          exp: Date.now() / 1000 + 60,
          email: 'Envio@Transben.com.br',
          email_verified: true,
        }),
      })) as unknown as typeof fetch;
    const dados = {
      clientId: 'cliente',
      clientSecret: 's',
      code: 'c',
      codeVerifier: 'v',
      redirectUri: 'r',
    };
    await expect(trocarCodigoGmail(dados, fetcher)).resolves.toEqual({
      refreshToken: 'rt-1',
      email: 'envio@transben.com.br',
    });
  });

  it('recusa a autorização sem a permissão de enviar', async () => {
    const fetcher = (async () =>
      json({
        refresh_token: 'rt',
        scope: 'openid email',
        id_token: 'a.b.c',
      })) as unknown as typeof fetch;
    await expect(
      trocarCodigoGmail(
        { clientId: 'c', clientSecret: 's', code: 'c', codeVerifier: 'v', redirectUri: 'r' },
        fetcher,
      ),
    ).rejects.toThrow(ErroAutorizacaoGmail);
  });

  it('envia a mensagem na conversa da parte 1', async () => {
    const chamadas: { url: string; corpo: string; headers: Headers }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      const corpo =
        init.body instanceof ReadableStream
          ? await new Response(init.body).text()
          : String(init.body);
      chamadas.push({ url, corpo, headers: new Headers(init.headers) });
      return url.includes('/token')
        ? json({ access_token: 'at' })
        : json({ id: 'm1', threadId: 't1' });
    }) as unknown as typeof fetch;
    const cliente = clienteGmailReal({ clientId: 'c', clientSecret: 's', credencial }, fetcher);
    const mime = new TextEncoder().encode('Subject: oi\r\n\r\ncorpo');
    const resultado = await cliente.enviar({ corpo: mime, tamanho: mime.length, threadId: 't0' });
    expect(resultado).toEqual({ ok: true, id: 'm1', threadId: 't1' });
    const envio = chamadas[1];
    expect(envio.headers.get('authorization')).toBe('Bearer at');
    expect(envio.corpo).toContain('{"threadId":"t0"}');
    expect(envio.corpo).toContain('Content-Type: message/rfc822\r\n\r\nSubject: oi');
    expect(Number(envio.headers.get('content-length'))).toBe(
      new TextEncoder().encode(envio.corpo).length,
    );
  });

  it('com o cache, pede o token de acesso uma vez só e o pede de novo se o Gmail o recusar', async () => {
    let tokens = 0;
    let recusar = false;
    const fetcher = (async (url: string) => {
      if (url.includes('/token')) {
        tokens++;
        return json({ access_token: `at${tokens}`, expires_in: 3600 });
      }
      return recusar ? json({}, 401) : json({ id: 'm', threadId: 't' });
    }) as unknown as typeof fetch;
    const cache: CacheTokensGmail = new Map();
    const dados = { clientId: 'c', clientSecret: 's', credencial };
    const mensagem = () => ({ corpo: new Uint8Array(1), tamanho: 1 });
    await clienteGmailReal(dados, fetcher, cache).enviar(mensagem());
    await clienteGmailReal(dados, fetcher, cache).enviar(mensagem());
    expect(tokens).toBe(1);
    // Sem cache (como antes): um token por envio.
    await clienteGmailReal(dados, fetcher).enviar(mensagem());
    expect(tokens).toBe(2);
    // O Gmail recusou o token guardado: sai do cache e o próximo envio pede outro.
    recusar = true;
    expect((await clienteGmailReal(dados, fetcher, cache).enviar(mensagem())).ok).toBe(false);
    recusar = false;
    await clienteGmailReal(dados, fetcher, cache).enviar(mensagem());
    expect(tokens).toBe(3);
  });

  it('avisa quando a conta perdeu a autorização', async () => {
    const fetcher = (async () => json({ error: 'invalid_grant' }, 400)) as unknown as typeof fetch;
    const cliente = clienteGmailReal({ clientId: 'c', clientSecret: 's', credencial }, fetcher);
    await expect(cliente.enviar({ corpo: new Uint8Array(1), tamanho: 1 })).resolves.toEqual({
      ok: false,
      falha: 'autorizacao',
    });
  });

  it('reconhece o limite de envios', async () => {
    const fetcher = (async (url: string) =>
      url.includes('/token')
        ? json({ access_token: 'at' })
        : json(
            { error: { errors: [{ reason: 'dailyLimitExceeded' }] } },
            403,
          )) as unknown as typeof fetch;
    const cliente = clienteGmailReal({ clientId: 'c', clientSecret: 's', credencial }, fetcher);
    await expect(cliente.enviar({ corpo: new Uint8Array(1), tamanho: 1 })).resolves.toEqual({
      ok: false,
      falha: 'limite',
    });
  });

  it('no modo simulado registra sem enviar', async () => {
    const resultado = await clienteGmailSimulado().enviar({ corpo: new Uint8Array(1), tamanho: 1 });
    expect(resultado.ok).toBe(true);
  });

  it('junta textos e fluxos na ordem', async () => {
    const fluxo = new Response('meio').body!;
    const enc = new TextEncoder();
    const junto = juntarFluxos([enc.encode('início-'), fluxo, enc.encode('-fim')], 0);
    expect(await new Response(junto).text()).toBe('início-meio-fim');
  });
});
