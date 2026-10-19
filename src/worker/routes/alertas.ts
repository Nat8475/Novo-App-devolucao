import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Alertas por tipo e regras de nota parada por fornecedor (requisitos §11.1 e §11.2). Provisória: as rotas entram aqui. */
export const rotasAlertas = new Hono<AppEnv>();
