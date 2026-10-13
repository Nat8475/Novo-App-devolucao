import { Hono } from 'hono';
import type { AppEnv } from '../tipos';

/** Baixa para venda, reabertura e "Localizada no CD" (requisitos §8.1 a §8.3). Encaixe da Fase 2: Venda. */
export const rotasMovimentacoes = new Hono<AppEnv>();
