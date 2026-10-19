import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Modo TV: link sem login (requisitos §13.6). Provisória: as rotas entram aqui. */
export const rotasTv = new Hono<AppEnv>();
