import { Hono } from 'hono';
import { z } from 'zod';
import { criarDb } from '../db/cliente';
import { exigirPermissao } from '../middleware/sessao';
import { prepararMeuDanfe } from '../services/meu-danfe';
import { lerNotaPorChave, lerNotaPorXml } from '../services/leitura-notas';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

const porChaveSchema = z.object({ chave: z.string().max(80) });
const porXmlSchema = z.object({
  xml: z
    .string()
    .min(1, 'Envie o arquivo XML da nota.')
    // Uma NF-e com mil itens fica perto de 2 MB.
    .max(5_000_000, 'O arquivo é grande demais para ser uma NF-e.'),
});

/**
 * Leitura de notas para o lançamento (requisitos §4 e §7): pela chave de acesso (banco →
 * Meu DANFE) ou pelo XML enviado. Exige "Lançar NFDs" ou "Lançamento manual".
 */
export const rotasLeitura = new Hono<AppEnv>()
  .use(exigirPermissao('lancarNfd', 'lancamentoManual'))

  .post('/chave', validarJson(porChaveSchema), async (c) => {
    const db = criarDb(c.env.DB);
    const { cliente } = await prepararMeuDanfe(db, c.env, c.req.url);
    const resultado = await lerNotaPorChave(
      db,
      cliente,
      c.req.valid('json').chave,
      c.get('usuario')!.id,
    );
    if (resultado.situacao === 'erro') {
      return c.json({ erro: resultado.mensagem }, resultado.status);
    }
    return c.json(resultado);
  })

  .post('/xml', validarJson(porXmlSchema), async (c) => {
    const resultado = await lerNotaPorXml(
      criarDb(c.env.DB),
      c.req.valid('json').xml,
      c.get('usuario')!.id,
    );
    if (resultado.situacao === 'erro') {
      return c.json({ erro: resultado.mensagem }, resultado.status);
    }
    return c.json(resultado);
  });
