import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Dashboard, ficha do fornecedor, metas e produtividade (requisitos §13). Provisória: as rotas entram aqui. */
export const rotasDashboard = new Hono<AppEnv>();
