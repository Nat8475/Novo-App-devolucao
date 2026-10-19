import { and, asc, eq } from 'drizzle-orm';
import { formatarData } from '@/shared/formatacao';
import { Hono, type Context } from 'hono';
import { gerarCsv } from '@/shared/csv';
import {
  alteracaoProdutoSchema,
  filtrarProdutos,
  filtrosCatalogoSchema,
  novoProdutoSchema,
} from '@/shared/produtos';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import {
  conferenciasLeituras,
  fornecedores,
  produtos,
  produtosGtins,
  usuarios,
} from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { gtinEmOutroProduto, nfdsPorCodigo } from '../services/produtos';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

/** Produtos (de um fornecedor ou de todos), com os GTINs, o último vínculo e as NFDs. */
async function listarProdutos(db: Db, fornecedorId: number | null) {
  const [lista, gtins] = await Promise.all([
    db
      .select({
        id: produtos.id,
        fornecedorId: produtos.fornecedorId,
        codigo: produtos.codigo,
        descricao: produtos.descricao,
        pecasPorEmbalagem: produtos.pecasPorEmbalagem,
        categoria: produtos.categoria,
        atualizadoEm: produtos.atualizadoEm,
      })
      .from(produtos)
      .where(fornecedorId ? eq(produtos.fornecedorId, fornecedorId) : undefined)
      .orderBy(asc(produtos.codigo)),
    db
      .select({
        produtoId: produtosGtins.produtoId,
        gtin: produtosGtins.gtin,
        criadoEm: produtosGtins.criadoEm,
        criadoPor: usuarios.nome,
      })
      .from(produtosGtins)
      .innerJoin(produtos, eq(produtos.id, produtosGtins.produtoId))
      .leftJoin(usuarios, eq(usuarios.id, produtosGtins.criadoPor))
      .where(fornecedorId ? eq(produtos.fornecedorId, fornecedorId) : undefined)
      .orderBy(asc(produtosGtins.criadoEm), asc(produtosGtins.gtin)),
  ]);
  const nfds = await nfdsPorCodigo(db, [...new Set(lista.map((p) => p.fornecedorId))]);
  return lista.map((p) => {
    const doProduto = gtins.filter((g) => g.produtoId === p.id);
    const ultimo = doProduto.at(-1);
    return {
      ...p,
      atualizadoEm: p.atualizadoEm.getTime(),
      gtins: doProduto.map((g) => g.gtin),
      /** Último GTIN ligado: quem e quando (na conferência ou aqui). */
      ultimoVinculo: ultimo
        ? { em: ultimo.criadoEm.getTime(), por: ultimo.criadoPor ?? null }
        : null,
      nfds: nfds.get(`${p.fornecedorId}|${p.codigo}`) ?? 0,
    };
  });
}

/**
 * Catálogo de produtos (requisitos §6.6; rodada 4, apoio 1). Consulta com "Consultar" ou
 * "Catálogo de produtos"; cadastro e edição só com esta última.
 */
export const rotasProdutos = new Hono<AppEnv>()
  .get('/', exigirPermissao('consultar', 'catalogoProdutos'), async (c) => {
    const db = criarDb(c.env.DB);
    const fornecedorId = lerId(c.req.query('fornecedorId') ?? '');
    const [lista, todosFornecedores] = await Promise.all([
      listarProdutos(db, fornecedorId),
      db
        .select({ id: fornecedores.id, razaoSocial: fornecedores.razaoSocial })
        .from(fornecedores)
        .where(eq(fornecedores.ativo, true))
        .orderBy(asc(fornecedores.razaoSocial)),
    ]);
    return c.json({ fornecedores: todosFornecedores, produtos: lista });
  })

  /**
   * Exportar (rodada 4, apoio 1): o catálogo com os filtros da tela, em CSV para o Excel.
   * Exige "Exportar dados" e fica na auditoria (requisitos §19.4, "Rastro").
   */
  .get(
    '/exportar',
    exigirPermissao('exportar'),
    exigirPermissao('consultar', 'catalogoProdutos'),
    async (c) => {
      const db = criarDb(c.env.DB);
      const filtros = filtrosCatalogoSchema.parse(c.req.query());
      const [lista, nomes] = await Promise.all([
        listarProdutos(db, filtros.fornecedorId),
        db
          .select({ id: fornecedores.id, razaoSocial: fornecedores.razaoSocial })
          .from(fornecedores),
      ]);
      const nome = new Map(nomes.map((f) => [f.id, f.razaoSocial]));
      const escolhidos = filtrarProdutos(lista, filtros);
      const csv = gerarCsv(
        [
          'Fornecedor',
          'Código Havan',
          'Descrição',
          'Categoria',
          'GTINs da caixa',
          'Peças por caixa',
          'NFDs',
          'Último vínculo',
        ],
        escolhidos.map((p) => [
          nome.get(p.fornecedorId) ?? '',
          p.codigo,
          p.descricao,
          p.categoria,
          p.gtins.join(' | '),
          p.pecasPorEmbalagem,
          p.nfds,
          p.ultimoVinculo
            ? `${p.ultimoVinculo.por ?? '—'} · ${formatarData(p.ultimoVinculo.em, { timeZone: 'America/Sao_Paulo' })}`
            : '',
        ]),
      );
      const quem = c.get('usuario')!;
      await registrarAuditoria(db, {
        usuarioId: quem.id,
        usuarioEmail: quem.email,
        usuarioNome: quem.nome,
        acao: 'dados.exportou',
        entidade: 'produtos',
        entidadeId: null,
        depois: { formato: 'csv', produtos: escolhidos.length, filtros },
        ip: c.req.header('cf-connecting-ip') ?? null,
      });
      return c.body(csv, 200, {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="catalogo-de-produtos-${new Date().toISOString().slice(0, 10)}.csv"`,
        'cache-control': 'no-store',
      });
    },
  )

  .post('/', exigirPermissao('catalogoProdutos'), validarJson(novoProdutoSchema), async (c) => {
    const dados = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const fornecedor = await db
      .select({ id: fornecedores.id })
      .from(fornecedores)
      .where(eq(fornecedores.id, dados.fornecedorId))
      .get();
    if (!fornecedor) return c.json({ erro: 'Fornecedor não encontrado.' }, 404);

    const existente = await db
      .select({ id: produtos.id })
      .from(produtos)
      .where(and(eq(produtos.fornecedorId, dados.fornecedorId), eq(produtos.codigo, dados.codigo)))
      .get();
    if (existente) {
      return c.json(
        { erro: 'Este fornecedor já tem um produto com este código.', id: existente.id },
        409,
      );
    }
    const conflito = await gtinEmOutroProduto(db, dados.fornecedorId, dados.gtins, null);
    if (conflito) return c.json({ erro: mensagemConflito(conflito) }, 409);

    const { gtins, ...campos } = dados;
    const criado = await db.insert(produtos).values(campos).returning({ id: produtos.id }).get();
    const quem = c.get('usuario')!;
    await db.batch([
      auditar(c, db, 'produto.criado', criado.id, null, dados),
      ...gtins.map((gtin) =>
        db.insert(produtosGtins).values({ produtoId: criado.id, gtin, criadoPor: quem.id }),
      ),
    ]);
    return c.json({ id: criado.id }, 201);
  })

  .patch(
    '/:id',
    exigirPermissao('catalogoProdutos'),
    validarJson(alteracaoProdutoSchema),
    async (c) => {
      const id = lerId(c.req.param('id'));
      const db = criarDb(c.env.DB);
      const atual = id ? await lerProduto(db, id) : undefined;
      if (!id || !atual) return c.json({ erro: 'Produto não encontrado.' }, 404);

      const dados = c.req.valid('json');
      const conflito = await gtinEmOutroProduto(db, atual.fornecedorId, dados.gtins, id);
      if (conflito) return c.json({ erro: mensagemConflito(conflito) }, 409);

      const { gtins, ...campos } = dados;
      const quem = c.get('usuario')!;
      const novos = gtins.filter((g) => !atual.gtins.includes(g));
      const removidos = atual.gtins.filter((g) => !gtins.includes(g));
      await db.batch([
        db
          .update(produtos)
          .set({ ...campos, atualizadoEm: new Date() })
          .where(eq(produtos.id, id)),
        ...removidos.map((gtin) =>
          db
            .delete(produtosGtins)
            .where(and(eq(produtosGtins.produtoId, id), eq(produtosGtins.gtin, gtin))),
        ),
        ...novos.map((gtin) =>
          db.insert(produtosGtins).values({ produtoId: id, gtin, criadoPor: quem.id }),
        ),
        auditar(c, db, 'produto.alterado', id, atual, { ...atual, ...dados }),
      ]);
      return c.json({ ok: true });
    },
  )

  .delete('/:id', exigirPermissao('catalogoProdutos'), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id ? await lerProduto(db, id) : undefined;
    if (!id || !atual) return c.json({ erro: 'Produto não encontrado.' }, 404);

    const usado = await db
      .select({ id: conferenciasLeituras.id })
      .from(conferenciasLeituras)
      .where(eq(conferenciasLeituras.produtoId, id))
      .get();
    if (usado) {
      return c.json(
        {
          erro: 'Este produto já foi contado numa conferência e não pode ser excluído. Corrija o GTIN ou as peças por caixa.',
        },
        409,
      );
    }
    await db.batch([
      db.delete(produtos).where(eq(produtos.id, id)),
      auditar(c, db, 'produto.excluido', id, atual, null),
    ]);
    return c.json({ ok: true });
  });

async function lerProduto(db: Db, id: number) {
  const produto = await db.select().from(produtos).where(eq(produtos.id, id)).get();
  if (!produto) return undefined;
  const gtins = await db
    .select({ gtin: produtosGtins.gtin })
    .from(produtosGtins)
    .where(eq(produtosGtins.produtoId, id));
  return { ...produto, gtins: gtins.map((g) => g.gtin) };
}

function mensagemConflito(conflito: { gtin: string; codigo: string }) {
  return `O GTIN ${conflito.gtin} já está ligado ao produto ${conflito.codigo} deste fornecedor. Tire de lá antes de ligar aqui.`;
}

/** Auditoria do catálogo (também usada pela conferência ao ligar um GTIN). */
export function auditarProduto(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: Record<string, unknown> | null,
  depois: Record<string, unknown> | null,
) {
  return auditar(c, db, acao, id, antes, depois);
}

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: Record<string, unknown> | null,
  depois: Record<string, unknown> | null,
) {
  const quem = c.get('usuario')!;
  const campos = (p: Record<string, unknown>) => ({
    fornecedorId: p.fornecedorId,
    codigo: p.codigo,
    descricao: p.descricao,
    pecasPorEmbalagem: p.pecasPorEmbalagem,
    categoria: p.categoria,
    gtins: p.gtins,
  });
  return registrarAuditoria(db, {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    acao,
    entidade: 'produto',
    entidadeId: String(id),
    antes: antes && campos(antes),
    depois: depois && campos(depois),
    ip: c.req.header('cf-connecting-ip') ?? null,
  });
}
