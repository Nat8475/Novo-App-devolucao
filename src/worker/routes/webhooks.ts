import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Webhooks de saída (requisitos §17.1). Provisória: as rotas entram aqui. */
export const rotasWebhooks = new Hono<AppEnv>();
