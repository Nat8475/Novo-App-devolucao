import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Relatórios em PDF e exportação com escolha dos campos (requisitos §12). Provisória: as rotas entram aqui. */
export const rotasRelatorios = new Hono<AppEnv>();
