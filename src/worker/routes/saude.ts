import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Verificação de funcionamento: usada pelo shell, pelo monitoramento e pelos testes. */
export const saude = new Hono<AppEnv>().get('/', async (c) => {
  let banco: 'ok' | 'erro' = 'ok';
  try {
    await c.env.DB.prepare('select 1').first();
  } catch {
    banco = 'erro';
  }
  return c.json(
    { ok: banco === 'ok', ambiente: c.env.AMBIENTE, banco },
    banco === 'ok' ? 200 : 503,
  );
});
