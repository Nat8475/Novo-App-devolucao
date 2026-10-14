import { and, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { validator } from 'hono/validator';
import {
  CATEGORIAS_ARQUIVO,
  conferirArquivo,
  EXTENSOES,
  type CategoriaArquivo,
} from '@/shared/arquivos';
import { criarDb } from '../db/cliente';
import { arquivos, notas } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';

function lerId(valor: string) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function ehCategoria(valor: unknown): valor is CategoriaArquivo {
  return CATEGORIAS_ARQUIVO.includes(valor as CategoriaArquivo);
}

/**
 * Fotos e comunicado de retorno no R2 (requisitos §7). São enviados antes do lançamento e
 * ficam sem nota até ele; enquanto isso, só quem enviou vê ou apaga.
 */
export const rotasArquivos = new Hono<AppEnv>()
  .post(
    '/',
    exigirPermissao('lancarNfd', 'lancamentoManual'),
    // Conferido abaixo; aqui só fica tipado para o cliente.
    validator('form', (valor) => valor as { arquivo: File; categoria: string }),
    async (c) => {
      const { arquivo, categoria } = c.req.valid('form');
      if (!ehCategoria(categoria) || !(arquivo instanceof File)) {
        return c.json({ erro: 'Envie o arquivo e diga se é foto ou comunicado.' }, 400);
      }
      const problema = conferirArquivo(categoria, arquivo);
      if (problema) return c.json({ erro: problema }, 422);

      const agora = new Date();
      const mes = `${agora.getUTCFullYear()}-${String(agora.getUTCMonth() + 1).padStart(2, '0')}`;
      const chaveR2 = `${categoria}/${mes}/${crypto.randomUUID()}.${EXTENSOES[arquivo.type]}`;
      const nome = arquivo.name.trim().slice(-120) || `${categoria}.${EXTENSOES[arquivo.type]}`;

      await c.env.ARQUIVOS.put(chaveR2, await arquivo.arrayBuffer(), {
        httpMetadata: { contentType: arquivo.type },
      });
      const usuario = c.get('usuario')!;
      const criado = await criarDb(c.env.DB)
        .insert(arquivos)
        .values({
          chaveR2,
          categoria,
          nome,
          tipo: arquivo.type,
          tamanho: arquivo.size,
          enviadoPor: usuario.id,
        })
        .returning({ id: arquivos.id })
        .get();
      return c.json({ id: criado.id, nome, tamanho: arquivo.size }, 201);
    },
  )

  .get('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const registro = id
      ? await criarDb(c.env.DB)
          .select({
            chaveR2: arquivos.chaveR2,
            nome: arquivos.nome,
            tipo: arquivos.tipo,
            tamanho: arquivos.tamanho,
            notaId: arquivos.notaId,
            enviadoPor: arquivos.enviadoPor,
            excluidoEm: arquivos.excluidoEm,
            notaExcluidaEm: notas.excluidoEm,
          })
          .from(arquivos)
          .leftJoin(notas, eq(notas.id, arquivos.notaId))
          .where(eq(arquivos.id, id))
          .get()
      : undefined;
    const usuario = c.get('usuario')!;
    // Na lixeira (o arquivo ou a nota dele), só quem cuida da lixeira vê, para decidir se restaura.
    const naLixeira = Boolean(registro?.excluidoEm || registro?.notaExcluidaEm);
    const podeVer = naLixeira
      ? usuario.permissoes.includes('lixeira')
      : registro?.notaId
        ? (['consultar', 'lancarNfd', 'lancamentoManual'] as const).some((p) =>
            usuario.permissoes.includes(p),
          )
        : registro?.enviadoPor === usuario.id;
    if (!registro || !podeVer) return c.json({ erro: 'Arquivo não encontrado.' }, 404);

    const objeto = await c.env.ARQUIVOS.get(registro.chaveR2);
    if (!objeto) return c.json({ erro: 'Arquivo não encontrado.' }, 404);
    return new Response(objeto.body, {
      headers: {
        'content-type': registro.tipo,
        'content-length': String(registro.tamanho),
        'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(registro.nome)}`,
        'cache-control': 'private, max-age=3600',
        'x-content-type-options': 'nosniff',
      },
    });
  })

  /** Tira um arquivo enviado e ainda não lançado (ex.: foto errada). */
  .delete('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const usuario = c.get('usuario')!;
    const db = criarDb(c.env.DB);
    const registro = id
      ? await db
          .select({ chaveR2: arquivos.chaveR2 })
          .from(arquivos)
          .where(
            and(eq(arquivos.id, id), eq(arquivos.enviadoPor, usuario.id), isNull(arquivos.notaId)),
          )
          .get()
      : undefined;
    if (!registro) return c.json({ erro: 'Arquivo não encontrado.' }, 404);
    await db.delete(arquivos).where(eq(arquivos.id, id!));
    await c.env.ARQUIVOS.delete(registro.chaveR2);
    return c.json({ ok: true });
  });
