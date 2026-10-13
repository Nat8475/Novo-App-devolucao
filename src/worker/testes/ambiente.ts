import { readdirSync, readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import { app } from '../app';
import type { AppEnv } from '../tipos';

type Bindings = AppEnv['Bindings'];

const pastaMigracoes = new URL('../../../migrations/', import.meta.url);

/**
 * Ambiente para testar a API com um D1 de verdade (em memória, via wrangler),
 * com todas as migrações aplicadas.
 */
export async function criarAmbienteTeste(variaveis: Partial<Bindings> = {}) {
  const proxy = await getPlatformProxy<Env>({ configPath: 'wrangler.jsonc', persist: false });
  await aplicarMigracoes(proxy.env.DB);

  const env: Bindings = {
    ...proxy.env,
    AMBIENTE: 'producao',
    LOGIN_MODO: 'simulado',
    GOOGLE_CLIENT_ID: '',
    ADMIN_INICIAL_EMAIL: 'admin@exemplo.com.br',
    // Chave de criptografia só dos testes (32 bytes em base64).
    CHAVE_CRIPTOGRAFIA: btoa('chave-de-teste-com-32-caracteres'),
    ...variaveis,
  };

  /** Faz uma requisição à API (endereço local por padrão), guardando os cookies. */
  const cookies = new Map<string, string>();
  async function requisitar(caminho: string, init: RequestInit & { json?: unknown } = {}) {
    const { json, ...resto } = init;
    const headers = new Headers(resto.headers);
    if (json !== undefined) headers.set('content-type', 'application/json');
    if (cookies.size) {
      headers.set('cookie', [...cookies].map(([k, v]) => `${k}=${v}`).join('; '));
    }
    const url = caminho.startsWith('http') ? caminho : `http://localhost${caminho}`;
    // O navegador manda a origem em todo POST; a proteção contra CSRF confere.
    if (!headers.has('origin')) headers.set('origin', new URL(url).origin);
    const resposta = await app.request(
      url,
      { ...resto, headers, body: json !== undefined ? JSON.stringify(json) : resto.body },
      env,
    );
    for (const linha of resposta.headers.getSetCookie()) {
      const [par, ...atributos] = linha.split(';');
      const [nome, ...valor] = par.split('=');
      const apagado = atributos.some((a) => /max-age=0/i.test(a.trim()));
      if (apagado) cookies.delete(nome.trim());
      else cookies.set(nome.trim(), valor.join('='));
    }
    return resposta;
  }

  return {
    env,
    db: proxy.env.DB,
    cookies,
    requisitar,
    encerrar: () => proxy.dispose(),
  };
}

async function aplicarMigracoes(db: D1Database) {
  const arquivos = readdirSync(pastaMigracoes)
    .filter((nome) => nome.endsWith('.sql'))
    .sort();
  for (const arquivo of arquivos) {
    const sql = readFileSync(new URL(arquivo, pastaMigracoes), 'utf8');
    const comandos = sql
      .split('--> statement-breakpoint')
      .map((comando) => comando.trim())
      .filter(Boolean);
    await db.batch(comandos.map((comando) => db.prepare(comando)));
  }
}
