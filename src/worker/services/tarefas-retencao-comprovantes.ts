import { and, asc, count, eq, inArray, isNotNull, lte } from 'drizzle-orm';
import { inicioDoPrazo } from '@/shared/retencao';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { comprovantes, transferencias } from '../db/schema';
import type { AppEnv } from '../tipos';
import { AUTOR_TAREFA } from './tarefas-retencao-fotos';

/** Comprovantes apagados por execução (limites do plano grátis; requisitos §18). */
export const LOTE_COMPROVANTES = 100;

/** Entregues antes do limite (o prazo conta da entrega, não do envio do arquivo). */
function condicaoVencidos(limite: Date) {
  return and(isNotNull(transferencias.entregueEm), lte(transferencias.entregueEm, limite));
}

/**
 * Retenção dos comprovantes de entrega (requisitos §19.4; prazo `retencao.comprovantes`, mínimo
 * legal de 5 anos, contado da entrega): apaga do R2 e da tabela, em lotes, e registra na
 * auditoria. Apaga primeiro do R2: se o banco falhar, a próxima execução tenta de novo.
 */
export async function apagarComprovantesVencidos(
  db: Db,
  env: AppEnv['Bindings'],
  agora: number,
): Promise<{ apagados: number }> {
  const { comprovantes: prazo } = await lerConfiguracao(db, 'retencao');
  const vencidos = await db
    .select({
      id: comprovantes.id,
      chaveR2: comprovantes.chaveR2,
      tamanho: comprovantes.tamanho,
      transferenciaId: comprovantes.transferenciaId,
    })
    .from(comprovantes)
    .innerJoin(transferencias, eq(transferencias.id, comprovantes.transferenciaId))
    .where(condicaoVencidos(inicioDoPrazo(agora, prazo)))
    .orderBy(asc(comprovantes.id))
    .limit(LOTE_COMPROVANTES)
    .all();
  if (!vencidos.length) return { apagados: 0 };

  await env.ARQUIVOS.delete(vencidos.map((c) => c.chaveR2));
  const porTransferencia: Record<number, number> = {};
  for (const c of vencidos) {
    porTransferencia[c.transferenciaId] = (porTransferencia[c.transferenciaId] ?? 0) + 1;
  }
  await db.batch([
    db.delete(comprovantes).where(
      inArray(
        comprovantes.id,
        vencidos.map((c) => c.id),
      ),
    ),
    registrarAuditoria(db, {
      ...AUTOR_TAREFA,
      acao: 'retencao.comprovantes-apagados',
      entidade: 'comprovante',
      depois: {
        comprovantes: vencidos.length,
        bytes: vencidos.reduce((s, c) => s + c.tamanho, 0),
        prazo,
        transferencias: porTransferencia,
      },
    }),
  ]);
  return { apagados: vencidos.length };
}

/** Quantos comprovantes a próxima limpeza apagaria (prévia em Painel Admin › Retenção). */
export async function contarComprovantesVencidos(db: Db, agora: number): Promise<number> {
  const { comprovantes: prazo } = await lerConfiguracao(db, 'retencao');
  const linha = await db
    .select({ quantidade: count() })
    .from(comprovantes)
    .innerJoin(transferencias, eq(transferencias.id, comprovantes.transferenciaId))
    .where(condicaoVencidos(inicioDoPrazo(agora, prazo)))
    .get();
  return linha?.quantidade ?? 0;
}
