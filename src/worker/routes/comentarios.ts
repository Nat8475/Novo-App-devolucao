import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Comentários com menção (requisitos §14). Encaixe da Fase 2: Comentários. */
export const rotasComentarios = new Hono<AppEnv>();
