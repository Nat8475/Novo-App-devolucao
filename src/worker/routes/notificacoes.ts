import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Central de notificações de cada usuário (requisitos §11.3). Provisória: as rotas entram aqui. */
export const rotasNotificacoes = new Hono<AppEnv>();
