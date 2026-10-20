import { Hono } from 'hono';
import { validator } from 'hono/validator';
import { z } from 'zod';
import {
  criarComentarioSchema,
  editarComentarioSchema,
  ENTIDADES_COMENTARIO,
} from '@/shared/comentarios';
import { criarDb } from '../db/cliente';
import { exigirPermissao } from '../middleware/sessao';
import {
  comentarioDoAutor,
  criarComentario,
  editarComentario,
  excluirComentario,
  listarComentarios,
  podeComentar,
  registroExiste,
  sugerirUsuarios,
} from '../services/comentarios';
import { notificarMencao } from '../services/notificacoes';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

const consultaSchema = z.object({
  entidade: z.enum(ENTIDADES_COMENTARIO),
  id: z.coerce.number().int().positive(),
});

const SEM_PERMISSAO = { erro: 'Você não tem permissão para esta ação. Fale com o administrador.' };

/**
 * Comentários com menção (requisitos §14): listar, criar, editar e excluir o próprio. Quem vê a
 * nota (ou a transferência) comenta nela.
 */
export const rotasComentarios = new Hono<AppEnv>()
  .use(
    exigirPermissao(
      'consultar',
      'lancarNfd',
      'lancamentoManual',
      'gerenciarTransferencias',
      'registrarEntrega',
      'conferencia',
    ),
  )

  .get(
    '/',
    validator('query', (valor, c) => {
      const lido = consultaSchema.safeParse(valor);
      return lido.success ? lido.data : c.json({ erro: 'Registro não encontrado.' }, 404);
    }),
    async (c) => {
      const { entidade, id } = c.req.valid('query');
      const usuario = c.get('usuario')!;
      if (!podeComentar(usuario.permissoes, entidade)) return c.json(SEM_PERMISSAO, 403);
      const db = criarDb(c.env.DB);
      if (!(await registroExiste(db, entidade, id))) {
        return c.json({ erro: 'Registro não encontrado.' }, 404);
      }
      return c.json({ comentarios: await listarComentarios(db, entidade, id, usuario.id) });
    },
  )

  /** Sugestão de pessoas para o @ (usuários ativos). */
  .get('/usuarios', async (c) => {
    const lista = await sugerirUsuarios(
      criarDb(c.env.DB),
      (c.req.query('busca') ?? '').slice(0, 60),
    );
    return c.json({ usuarios: lista });
  })

  .post('/', validarJson(criarComentarioSchema), async (c) => {
    const dados = c.req.valid('json');
    const usuario = c.get('usuario')!;
    if (!podeComentar(usuario.permissoes, dados.entidade)) return c.json(SEM_PERMISSAO, 403);
    const db = criarDb(c.env.DB);
    if (!(await registroExiste(db, dados.entidade, dados.id))) {
      return c.json({ erro: 'Registro não encontrado.' }, 404);
    }
    const criado = await criarComentario(
      db,
      dados,
      usuario,
      c.req.header('cf-connecting-ip') ?? null,
    );
    await notificarMencao(c.env, { ...dados, mencoes: criado.mencoes, autor: usuario });
    return c.json(criado, 201);
  })

  .put('/:id', validarJson(editarComentarioSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const comentario = id ? await comentarioDoAutor(db, id, usuario.id) : undefined;
    if (!comentario) return c.json({ erro: 'Só quem escreveu o comentário pode editá-lo.' }, 404);
    return c.json(await editarComentario(db, comentario.id, c.req.valid('json')));
  })

  /** O autor manda o próprio comentário para a lixeira. */
  .delete('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const comentario = id ? await comentarioDoAutor(db, id, usuario.id) : undefined;
    if (!comentario) return c.json({ erro: 'Só quem escreveu o comentário pode excluí-lo.' }, 404);
    await excluirComentario(db, comentario.id, usuario, c.req.header('cf-connecting-ip') ?? null);
    return c.json({ ok: true });
  });
