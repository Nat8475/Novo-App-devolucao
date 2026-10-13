import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Transferências (requisitos §9). Encaixe da Fase 2: Transferências. */
export const rotasTransferencias = new Hono<AppEnv>();
