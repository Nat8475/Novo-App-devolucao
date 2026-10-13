import { describe, expect, it } from 'vitest';
import { app } from '../app';

function criarEnv(bancoFunciona: boolean) {
  const DB = {
    prepare: () => ({
      first: async () => {
        if (!bancoFunciona) throw new Error('banco fora do ar');
        return { 1: 1 };
      },
    }),
  };
  return { AMBIENTE: 'testes', DB } as unknown as Env;
}

describe('GET /api/saude', () => {
  it('responde ok com o ambiente quando o banco responde', async () => {
    const resposta = await app.request('/api/saude', {}, criarEnv(true));
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true, ambiente: 'testes', banco: 'ok' });
  });

  it('responde 503 quando o banco não responde', async () => {
    const resposta = await app.request('/api/saude', {}, criarEnv(false));
    expect(resposta.status).toBe(503);
    expect(await resposta.json()).toMatchObject({ ok: false, banco: 'erro' });
  });

  it('outros endereços exigem login e respondem em JSON', async () => {
    const resposta = await app.request('/api/nao-existe', {}, criarEnv(true));
    expect(resposta.status).toBe(401);
    expect(await resposta.json()).toHaveProperty('erro');
  });

  it('responde com os cabeçalhos de segurança e sem cache', async () => {
    const resposta = await app.request('/api/saude', {}, criarEnv(true));
    expect(resposta.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(resposta.headers.get('x-frame-options')).toBe('DENY');
    expect(resposta.headers.get('x-content-type-options')).toBe('nosniff');
    expect(resposta.headers.get('strict-transport-security')).toContain('max-age=31536000');
    expect(resposta.headers.get('cache-control')).toBe('no-store');
  });
});
