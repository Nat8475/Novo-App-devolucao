import { and, gte, isNotNull, lt, sql } from 'drizzle-orm';
import { intervaloDoPeriodo, type PeriodoDashboard } from '@/shared/dashboard';
import type { Db } from '../db/cliente';
import { conferencias, notas, transferencias, usuarios } from '../db/schema';

const numero = (v: unknown) => Number(v ?? 0);

/**
 * Produtividade por usuário (requisitos §13.5): notas lançadas, transferências criadas e
 * conferências concluídas no período. Só quem fez alguma coisa aparece.
 */
export async function produtividade(db: Db, periodo: PeriodoDashboard, agora = Date.now()) {
  const { inicio, fim, rotulo } = intervaloDoPeriodo(periodo, agora);
  const [de, ate] = [new Date(inicio), new Date(fim)];
  const [lancadas, transferidas, conferidas] = await Promise.all([
    db
      .select({ usuarioId: notas.criadoPor, n: sql<number>`count(*)` })
      .from(notas)
      .where(and(gte(notas.criadoEm, de), lt(notas.criadoEm, ate)))
      .groupBy(notas.criadoPor)
      .all(),
    db
      .select({ usuarioId: transferencias.criadoPor, n: sql<number>`count(*)` })
      .from(transferencias)
      .where(and(gte(transferencias.criadoEm, de), lt(transferencias.criadoEm, ate)))
      .groupBy(transferencias.criadoPor)
      .all(),
    db
      .select({ usuarioId: conferencias.concluidaPor, n: sql<number>`count(*)` })
      .from(conferencias)
      .where(
        and(
          isNotNull(conferencias.concluidaPor),
          gte(conferencias.concluidaEm, de),
          lt(conferencias.concluidaEm, ate),
        ),
      )
      .groupBy(conferencias.concluidaPor)
      .all(),
  ]);
  const ids = [
    ...new Set([...lancadas, ...transferidas, ...conferidas].map((l) => l.usuarioId)),
  ].filter((id): id is number => id != null);
  const pessoas = ids.length
    ? await db
        .select({ id: usuarios.id, nome: usuarios.nome, fotoUrl: usuarios.fotoUrl })
        .from(usuarios)
        .where(sql`${usuarios.id} in ${ids}`)
        .all()
    : [];
  const de_ = (lista: { usuarioId: number | null; n: number }[], id: number) =>
    numero(lista.find((l) => l.usuarioId === id)?.n);
  return {
    rotulo,
    usuarios: pessoas
      .map((p) => ({
        ...p,
        lancadas: de_(lancadas, p.id),
        transferidas: de_(transferidas, p.id),
        conferidas: de_(conferidas, p.id),
      }))
      .sort(
        (a, b) =>
          b.lancadas +
            b.transferidas +
            b.conferidas -
            (a.lancadas + a.transferidas + a.conferidas) || a.nome.localeCompare(b.nome),
      ),
  };
}
