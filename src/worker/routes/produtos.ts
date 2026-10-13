import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Catálogo de produtos (requisitos §6.6). Encaixe da Fase 2: Conferência. */
export const rotasProdutos = new Hono<AppEnv>();
