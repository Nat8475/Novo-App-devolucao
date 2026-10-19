import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Identidade, aviso geral, manutenção e organização do menu para as telas (requisitos §17). Provisória: as rotas entram aqui. */
export const rotasSistema = new Hono<AppEnv>();
