import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Lixeira (requisitos §14). Encaixe da Fase 2: Lixeira. */
export const rotasLixeira = new Hono<AppEnv>();
