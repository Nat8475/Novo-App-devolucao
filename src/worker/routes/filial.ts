import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Página da filial, sem login (requisitos §9.4): /api/filial/* é público (middleware/sessao.ts). Encaixe da Fase 2: Link da filial. */
export const rotasFilial = new Hono<AppEnv>();
