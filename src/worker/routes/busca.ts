import { Hono } from 'hono';
import { validator } from 'hono/validator';
import { buscaSchema } from '@/shared/busca';
import { criarDb } from '../db/cliente';
import { buscar } from '../services/busca';
import type { AppEnv } from '../tipos';

/**
 * Busca rápida (`Ctrl+K`). Qualquer usuário logado pode buscar; cada grupo de resultados só
 * aparece para quem pode consultá-lo (notas: consultar ou lançar; fornecedores: consultar ou
 * cadastrar fornecedores).
 */
export const rotasBusca = new Hono<AppEnv>().get(
  '/',
  validator('query', (valor) => buscaSchema.parse(valor)),
  async (c) =>
    c.json(await buscar(criarDb(c.env.DB), c.req.valid('query').q, c.get('usuario')!.permissoes)),
);
