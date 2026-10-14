import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import type { GtinCatalogo } from '@/shared/conferencia';
import type { Db } from '../db/cliente';
import { notas, produtos, produtosGtins } from '../db/schema';

/** Catálogo do fornecedor no formato da conferência: GTIN → produto e peças por caixa. */
export async function catalogoDoFornecedor(db: Db, fornecedorId: number): Promise<GtinCatalogo[]> {
  const linhas = await db
    .select({
      gtin: produtosGtins.gtin,
      produtoId: produtos.id,
      codigo: produtos.codigo,
      pecasPorCaixa: produtos.pecasPorEmbalagem,
    })
    .from(produtosGtins)
    .innerJoin(produtos, eq(produtos.id, produtosGtins.produtoId))
    .where(eq(produtos.fornecedorId, fornecedorId));
  return linhas;
}

/**
 * GTINs já ligados a outro produto do mesmo fornecedor (o mesmo GTIN em dois produtos deixaria a
 * conferência sem saber qual contar). Devolve o primeiro conflito com o código do outro produto.
 */
export async function gtinEmOutroProduto(
  db: Db,
  fornecedorId: number,
  gtins: string[],
  produtoId: number | null,
): Promise<{ gtin: string; codigo: string } | null> {
  if (!gtins.length) return null;
  const conflito = await db
    .select({ gtin: produtosGtins.gtin, codigo: produtos.codigo })
    .from(produtosGtins)
    .innerJoin(produtos, eq(produtos.id, produtosGtins.produtoId))
    .where(
      and(
        eq(produtos.fornecedorId, fornecedorId),
        inArray(produtosGtins.gtin, gtins),
        produtoId ? ne(produtos.id, produtoId) : undefined,
      ),
    )
    .get();
  return conflito ?? null;
}

/** Quantas NFDs (fora da lixeira) de cada fornecedor trazem cada código de produto. */
export async function nfdsPorCodigo(db: Db, fornecedorIds: number[]) {
  const contagem = new Map<string, number>();
  if (!fornecedorIds.length) return contagem;
  const lista = await db
    .select({ fornecedorId: notas.fornecedorId, itens: notas.itens })
    .from(notas)
    .where(
      and(
        // O D1 aceita no máximo 100 parâmetros: com muitos fornecedores, lê todas as notas.
        fornecedorIds.length <= 90 ? inArray(notas.fornecedorId, fornecedorIds) : undefined,
        isNull(notas.excluidoEm),
      ),
    );
  for (const nota of lista) {
    for (const codigo of new Set(nota.itens.map((i) => i.codigo))) {
      const chave = `${nota.fornecedorId}|${codigo}`;
      contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
    }
  }
  return contagem;
}
