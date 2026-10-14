import { Hono } from 'hono';
import { excluirItemSchema, excluirNotasSchema, restaurarSchema } from '@/shared/lixeira';
import { criarDb } from '../db/cliente';
import { exigirPermissao } from '../middleware/sessao';
import {
  apagarDaLixeira,
  contarNaLixeira,
  excluirArquivo,
  excluirNotas,
  excluirTransferencia,
  listarLixeira,
  restaurarItens,
} from '../services/lixeira';
import { LOTE_LIXEIRA } from '../services/tarefas-lixeira';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Rodadas de apagar por pedido de "Esvaziar lixeira" (o resto sai num novo pedido). */
const RODADAS_ESVAZIAR = 5;

/**
 * Lixeira (requisitos §14; rodada 4): excluir com motivo, listar, restaurar e esvaziar.
 * Tudo exige a permissão "Excluir e restaurar da lixeira". O comentário o próprio autor
 * exclui em `/api/comentarios`.
 */
export const rotasLixeira = new Hono<AppEnv>()
  .use(exigirPermissao('lixeira'))

  .get('/', async (c) => c.json(await listarLixeira(criarDb(c.env.DB))))

  /** Excluir notas (uma no detalhe ou várias na lista), com motivo. */
  .post('/notas', validarJson(excluirNotasSchema), async (c) => {
    const { ids, motivo } = c.req.valid('json');
    const resultado = await excluirNotas(
      criarDb(c.env.DB),
      ids,
      motivo,
      c.get('usuario')!,
      c.req.header('cf-connecting-ip') ?? null,
    );
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ excluidas: resultado.excluidas });
  })

  /** Excluir uma transferência ou um arquivo (foto, comunicado), com motivo. */
  .post('/excluir', validarJson(excluirItemSchema), async (c) => {
    const { tipo, id, motivo } = c.req.valid('json');
    const excluir = tipo === 'transferencia' ? excluirTransferencia : excluirArquivo;
    const resultado = await excluir(
      criarDb(c.env.DB),
      id,
      motivo,
      c.get('usuario')!,
      c.req.header('cf-connecting-ip') ?? null,
    );
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ ok: true });
  })

  .post('/restaurar', validarJson(restaurarSchema), async (c) => {
    const resultado = await restaurarItens(
      criarDb(c.env.DB),
      c.req.valid('json').itens,
      c.get('usuario')!,
      c.req.header('cf-connecting-ip') ?? null,
    );
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ restaurados: resultado.restaurados });
  })

  /** Esvaziar: apaga de vez tudo o que está na lixeira (em lotes; diz quanto falta). */
  .post('/esvaziar', async (c) => {
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    let apagados = 0;
    for (let i = 0; i < RODADAS_ESVAZIAR; i++) {
      const n = await apagarDaLixeira(db, c.env.ARQUIVOS, {
        limite: LOTE_LIXEIRA,
        autor: usuario,
        ip: c.req.header('cf-connecting-ip') ?? null,
        origem: 'esvaziada',
      });
      apagados += n;
      if (!n) break;
    }
    return c.json({ apagados, restantes: await contarNaLixeira(db) });
  });
