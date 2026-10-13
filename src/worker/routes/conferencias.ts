import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Conferência por bipagem (requisitos §9.5). Encaixe da Fase 2: Conferência. */
export const rotasConferencias = new Hono<AppEnv>();
