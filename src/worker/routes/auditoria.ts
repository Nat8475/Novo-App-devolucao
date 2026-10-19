import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Auditoria (requisitos §14 e §19.4; rodada 3c). Provisória: as rotas entram aqui. */
export const rotasAuditoria = new Hono<AppEnv>();
