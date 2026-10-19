import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Campos personalizados (requisitos §17). Provisória: as rotas entram aqui. */
export const rotasCamposPersonalizados = new Hono<AppEnv>();
