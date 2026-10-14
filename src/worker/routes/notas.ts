import { and, eq, inArray, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { validator } from 'hono/validator';
import { filtrosNotasSchema } from '@/shared/lista-notas';
import { adicionarFotosSchema } from '@/shared/notas';
import { criarDb } from '../db/cliente';
import { registrarAuditoria } from '../db/auditoria';
import { arquivos, notas, xmlsNotas } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { compararComXml, completarComXml, completarSchema } from '../services/completar-xml';
import { prepararMeuDanfe } from '../services/meu-danfe';
import { detalharNota, listarNotas } from '../services/notas';
import { MENSAGEM_XML_APAGADO, xmlPassouDoPrazo } from '../services/tarefas-retencao-xmls';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

function lerId(valor: string) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Notas de retorno: lista, detalhe e "Completar com o XML" (rodada 3a). */
export const rotasNotas = new Hono<AppEnv>()
  .use(exigirPermissao('consultar', 'lancarNfd', 'lancamentoManual'))

  .get(
    '/',
    // Filtros da URL: valor inválido volta ao padrão, sem erro.
    validator('query', (valor) => filtrosNotasSchema.parse(valor)),
    async (c) => c.json(await listarNotas(criarDb(c.env.DB), c.req.valid('query'))),
  )

  // Nota na lixeira: XML, DANFE, fotos e "Completar" respondem como se ela não existisse.
  .use('/:id/*', async (c, next) => {
    const id = lerId(c.req.param('id'));
    const nota = id
      ? await criarDb(c.env.DB)
          .select({ id: notas.id })
          .from(notas)
          .where(and(eq(notas.id, id), isNull(notas.excluidoEm)))
          .get()
      : undefined;
    if (!nota) return c.json({ erro: 'Nota não encontrada.' }, 404);
    await next();
  })

  .get('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const nota = id ? await detalharNota(criarDb(c.env.DB), id) : null;
    if (!nota) return c.json({ erro: 'Nota não encontrada.' }, 404);
    return c.json(nota);
  })

  /** XML da nota, para baixar. */
  .get('/:id/xml', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const registro = id
      ? await db
          .select({ numero: notas.numero, xml: xmlsNotas.xml })
          .from(notas)
          .innerJoin(xmlsNotas, eq(xmlsNotas.chave, notas.chave))
          .where(eq(notas.id, id))
          .get()
      : undefined;
    if (!registro) {
      const apagado = id ? await xmlPassouDoPrazo(db, id) : false;
      return c.json(
        { erro: apagado ? MENSAGEM_XML_APAGADO : 'Esta nota não tem XML guardado.' },
        404,
      );
    }
    return new Response(registro.xml, {
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'content-disposition': `attachment; filename="nota-${registro.numero}.xml"`,
        'x-content-type-options': 'nosniff',
      },
    });
  })

  /**
   * PDF do DANFE (em base64), pedido ao Meu DANFE na hora: não é guardado (requisitos §4).
   * Usado ao montar os anexos do e-mail de NFD.
   */
  .get('/:id/danfe', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const nota = id
      ? await db.select({ chave: notas.chave }).from(notas).where(eq(notas.id, id)).get()
      : undefined;
    if (!nota?.chave) return c.json({ erro: 'Esta nota não tem chave de acesso.' }, 404);
    const { cliente } = await prepararMeuDanfe(db, c.env, c.req.url);
    if (!cliente.obterDanfe) {
      return c.json({ erro: 'O DANFE não está disponível sem o Meu DANFE de verdade.' }, 404);
    }
    const resposta = await cliente.obterDanfe(nota.chave);
    if (resposta.tipo === 'pdf') return c.json({ base64: resposta.base64 });
    if (resposta.tipo === 'nao-esta-na-conta') {
      return c.json({ erro: 'O DANFE desta nota não está no Meu DANFE.' }, 404);
    }
    return c.json({ erro: 'O Meu DANFE não entregou o DANFE agora.' }, 502);
  })

  /** Busca o XML da nota manual e mostra as diferenças (rodada 3a, tela 6). */
  .get('/:id/xml-encontrado', exigirPermissao('lancarNfd', 'lancamentoManual'), async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json({ erro: 'Nota não encontrada.' }, 404);
    const db = criarDb(c.env.DB);
    const { cliente } = await prepararMeuDanfe(db, c.env, c.req.url);
    const resultado = await compararComXml(db, cliente, id, c.get('usuario')!.id);
    if (resultado.situacao === 'nao-encontrada-nota') {
      return c.json({ erro: 'Nota não encontrada.' }, 404);
    }
    if (resultado.situacao === 'erro') return c.json({ erro: resultado.mensagem }, 502);
    return c.json(resultado);
  })

  /**
   * Fotos tiradas depois do lançamento (decisão do usuário): liga à nota as fotos enviadas por
   * esta pessoa e ainda sem nota, com registro na auditoria (aparece no histórico da nota).
   */
  .post(
    '/:id/fotos',
    exigirPermissao('lancarNfd', 'lancamentoManual'),
    validarJson(adicionarFotosSchema),
    async (c) => {
      const id = lerId(c.req.param('id'));
      const db = criarDb(c.env.DB);
      const nota = id
        ? await db.select({ id: notas.id }).from(notas).where(eq(notas.id, id)).get()
        : undefined;
      if (!nota) return c.json({ erro: 'Nota não encontrada.' }, 404);
      const usuario = c.get('usuario')!;
      const ids = [...new Set(c.req.valid('json').fotos)];
      const livres = and(
        inArray(arquivos.id, ids),
        eq(arquivos.enviadoPor, usuario.id),
        eq(arquivos.categoria, 'foto'),
        isNull(arquivos.notaId),
      );
      const encontradas = await db.select({ id: arquivos.id }).from(arquivos).where(livres);
      if (encontradas.length !== ids.length) {
        return c.json(
          { erro: 'Alguma foto não foi enviada ou já está numa nota. Envie de novo.' },
          400,
        );
      }
      await db.batch([
        db.update(arquivos).set({ notaId: nota.id }).where(livres),
        registrarAuditoria(db, {
          usuarioId: usuario.id,
          usuarioEmail: usuario.email,
          usuarioNome: usuario.nome,
          acao: 'nota.fotos-adicionadas',
          entidade: 'nota',
          entidadeId: String(nota.id),
          depois: { fotos: ids.length },
          ip: c.req.header('cf-connecting-ip') ?? null,
        }),
      ]);
      return c.json({ adicionadas: ids.length });
    },
  )

  .post(
    '/:id/completar',
    exigirPermissao('lancarNfd', 'lancamentoManual'),
    validarJson(completarSchema),
    async (c) => {
      const id = lerId(c.req.param('id'));
      if (!id) return c.json({ erro: 'Nota não encontrada.' }, 404);
      const resultado = await completarComXml(
        criarDb(c.env.DB),
        id,
        c.req.valid('json').campos,
        c.get('usuario')!,
      );
      if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
      return c.json({ atualizados: resultado.atualizados });
    },
  );
