import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Dados dos documentos impressos no navegador (requisitos §12). Encaixe da Fase 2: Documentos. */
export const rotasDocumentos = new Hono<AppEnv>();
