import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import { calcularConferencia, type ItemEsperado, type LeituraContada } from '@/shared/conferencia';
import { codigoTransferencia } from '@/shared/transferencias';
import type { Db } from '../db/cliente';
import {
  conferencias,
  conferenciasLeituras,
  fornecedores,
  notas,
  transferencias,
  transferenciasNotas,
} from '../db/schema';
import { catalogoDoFornecedor } from './produtos';

/** Transferência (fora da lixeira) com o fornecedor. */
export async function lerTransferencia(db: Db, id: number) {
  const t = await db
    .select({
      id: transferencias.id,
      status: transferencias.status,
      agendadaPara: transferencias.agendadaPara,
      frota: transferencias.frota,
      fornecedorId: transferencias.fornecedorId,
      fornecedor: fornecedores.razaoSocial,
    })
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .where(and(eq(transferencias.id, id), isNull(transferencias.excluidoEm)))
    .get();
  return t ? { ...t, codigo: codigoTransferencia(t.id) } : undefined;
}

/** Notas da transferência (fora da lixeira) e os itens delas, como a conferência compara. */
export async function itensDaTransferencia(db: Db, transferenciaId: number) {
  const lista = await db
    .select({
      id: notas.id,
      numero: notas.numero,
      volumes: notas.volumes,
      itens: notas.itens,
    })
    .from(transferenciasNotas)
    .innerJoin(notas, eq(notas.id, transferenciasNotas.notaId))
    .where(and(eq(transferenciasNotas.transferenciaId, transferenciaId), isNull(notas.excluidoEm)))
    .orderBy(asc(notas.numero));
  const itens: ItemEsperado[] = lista.flatMap((n) =>
    n.itens.map((i) => ({
      notaId: n.id,
      numeroNota: n.numero,
      codigo: i.codigo,
      descricao: i.descricao,
      quantidade: i.quantidade,
    })),
  );
  return {
    notas: lista.map(({ id, numero, volumes }) => ({ id, numero, volumes })),
    itens,
    volumes: lista.reduce((soma, n) => soma + n.volumes, 0),
  };
}

export async function lerLeituras(db: Db, conferenciaId: number) {
  return db
    .select({
      id: conferenciasLeituras.id,
      idCliente: conferenciasLeituras.idCliente,
      codigo: conferenciasLeituras.codigo,
      gtin: conferenciasLeituras.gtin,
      serie: conferenciasLeituras.serie,
      produtoId: conferenciasLeituras.produtoId,
      codigoItem: conferenciasLeituras.codigoItem,
      notaId: conferenciasLeituras.notaId,
      pecas: conferenciasLeituras.pecas,
      manual: conferenciasLeituras.manual,
      repetida: conferenciasLeituras.repetida,
      lidaEm: conferenciasLeituras.lidaEm,
    })
    .from(conferenciasLeituras)
    .where(eq(conferenciasLeituras.conferenciaId, conferenciaId))
    .orderBy(asc(conferenciasLeituras.lidaEm), asc(conferenciasLeituras.id));
}

/** Peças por caixa conhecidas de cada código, para mostrar caixas esperadas. */
export function pecasPorCodigo(catalogo: { codigo: string; pecasPorCaixa: number | null }[]) {
  return new Map(catalogo.map((p) => [p.codigo, p.pecasPorCaixa]));
}

/** Tudo o que a tela da conferência precisa (também funciona sem internet a partir daqui). */
export async function carregarConferencia(db: Db, id: number) {
  const conferencia = await db.select().from(conferencias).where(eq(conferencias.id, id)).get();
  if (!conferencia) return undefined;
  const transferencia = await lerTransferencia(db, conferencia.transferenciaId);
  if (!transferencia) return undefined;
  const [{ notas: notasDaTransferencia, itens, volumes }, catalogo, leituras] = await Promise.all([
    itensDaTransferencia(db, transferencia.id),
    catalogoDoFornecedor(db, transferencia.fornecedorId),
    lerLeituras(db, id),
  ]);
  const resumo = calcularConferencia(itens, leituras as LeituraContada[], pecasPorCodigo(catalogo));
  return {
    conferencia: {
      id: conferencia.id,
      status: conferencia.status,
      divergente: conferencia.divergente,
      iniciadaEm: conferencia.iniciadaEm.getTime(),
      concluidaEm: conferencia.concluidaEm?.getTime() ?? null,
    },
    transferencia: { ...transferencia, agendadaPara: transferencia.agendadaPara.getTime() },
    notas: notasDaTransferencia,
    volumes,
    itens,
    catalogo,
    leituras: leituras.map((l) => ({ ...l, lidaEm: l.lidaEm.getTime() })),
    resumo,
  };
}

/** Conferência em andamento mais recente da transferência. */
export async function conferenciaEmAndamento(db: Db, transferenciaId: number) {
  return db
    .select({ id: conferencias.id })
    .from(conferencias)
    .where(
      and(
        eq(conferencias.transferenciaId, transferenciaId),
        eq(conferencias.status, 'em-andamento'),
      ),
    )
    .orderBy(desc(conferencias.id))
    .get();
}
