import { and, asc, count, eq, inArray, lte, sum } from 'drizzle-orm';
import { inicioDoPrazo } from '@/shared/retencao';
import type { StatusNota } from '@/shared/notas';
import { registrarAuditoria } from '../db/auditoria';
import { naLista, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { arquivos, notas } from '../db/schema';

/**
 * Notas que já saíram do depósito: o prazo das fotos conta daí (rodada 7, "contado da
 * devolução"). A venda também é saída. Reaberta, a nota volta a Pendente e as fotos ficam.
 */
export const STATUS_SAIDA: StatusNota[] = ['devolvido', 'venda'];

/** Fotos apagadas por execução (limites do plano grátis; requisitos §18). */
export const LOTE_FOTOS = 100;

/** Quem aparece na auditoria das limpezas. */
export const AUTOR_TAREFA = { usuarioId: null, usuarioEmail: null, usuarioNome: 'Tarefa agendada' };

/**
 * Fotos cujo prazo passou: notas que saíram há mais que `retencao.fotos`. A data da saída é a
 * última alteração da nota (`atualizado_em`), que nunca é anterior a ela: a foto pode ficar um
 * pouco mais, nunca sair antes do prazo.
 */
function condicaoVencidas(limite: Date) {
  return and(
    eq(arquivos.categoria, 'foto'),
    inArray(notas.status, STATUS_SAIDA),
    lte(notas.atualizadoEm, limite),
  );
}

/** Prévia para o Painel Admin › Retenção: quantas fotos a próxima limpeza tira. */
export async function previaRetencaoFotos(db: Db, agora = Date.now()) {
  const { fotos } = await lerConfiguracao(db, 'retencao');
  const limite = inicioDoPrazo(agora, fotos);
  const linha = await db
    .select({ quantidade: count(), bytes: sum(arquivos.tamanho) })
    .from(arquivos)
    .innerJoin(notas, eq(notas.id, arquivos.notaId))
    .where(condicaoVencidas(limite))
    .get();
  return {
    fotos: linha?.quantidade ?? 0,
    bytes: Number(linha?.bytes ?? 0),
    saidasAte: limite.getTime(),
  };
}

/**
 * Retenção das fotos (requisitos §17 e §19.4): apaga do R2 e do banco as fotos das notas que
 * saíram há mais que o prazo, em lotes, e registra a limpeza na auditoria. Apaga primeiro do
 * R2: se o banco falhar, a próxima execução tenta de novo (apagar no R2 é idempotente).
 */
export async function apagarFotosVencidas(db: Db, env: Env, agora = Date.now()) {
  const { fotos } = await lerConfiguracao(db, 'retencao');
  const vencidas = await db
    .select({
      id: arquivos.id,
      chaveR2: arquivos.chaveR2,
      tamanho: arquivos.tamanho,
      notaId: arquivos.notaId,
    })
    .from(arquivos)
    .innerJoin(notas, eq(notas.id, arquivos.notaId))
    .where(condicaoVencidas(inicioDoPrazo(agora, fotos)))
    .orderBy(asc(arquivos.id))
    .limit(LOTE_FOTOS)
    .all();
  if (!vencidas.length) return { apagadas: 0, bytes: 0 };

  await env.ARQUIVOS.delete(vencidas.map((f) => f.chaveR2));
  const bytes = vencidas.reduce((s, f) => s + f.tamanho, 0);
  const porNota = new Map<number, number>();
  for (const f of vencidas) porNota.set(f.notaId!, (porNota.get(f.notaId!) ?? 0) + 1);
  await db.batch([
    db.delete(arquivos).where(
      naLista(
        arquivos.id,
        vencidas.map((f) => f.id),
      ),
    ),
    registrarAuditoria(db, {
      ...AUTOR_TAREFA,
      acao: 'retencao.fotos-apagadas',
      entidade: 'arquivo',
      depois: {
        fotos: vencidas.length,
        bytes,
        prazo: fotos,
        notas: Object.fromEntries(porNota),
      },
    }),
  ]);
  return { apagadas: vencidas.length, bytes };
}
