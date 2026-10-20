import { and, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import {
  dataVendaValida,
  detalheLocalizada,
  detalheVenda,
  podeLocalizar,
  podeReabrir,
  podeVender,
  type localizadaSchema,
  type reaberturaSchema,
  type vendaSchema,
} from '@/shared/movimentacoes';
import type { StatusNota } from '@/shared/notas';
import { nomesDosStatus } from '@/shared/status-config';
import { formatarNumeroNota } from '@/shared/formatacao';
import { codigoTransferencia, diaParaMs, hojeEmBrasilia } from '@/shared/transferencias';
import type { z } from 'zod';
import type { UsuarioLogado } from '../auth/sessoes';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { notas, transferencias, transferenciasNotas, vendas } from '../db/schema';
import { dadosDasNotas, entregasWebhook, eventosPorNota } from './webhooks';

/** O D1 aceita no máximo 100 parâmetros por comando: listas grandes vão em partes. */
const TAMANHO_PARTE = 90;

function emPartes<T>(lista: readonly T[]): T[][] {
  const partes: T[][] = [];
  for (let i = 0; i < lista.length; i += TAMANHO_PARTE) {
    partes.push(lista.slice(i, i + TAMANHO_PARTE));
  }
  return partes;
}

type Falha = { ok: false; status: 400 | 404 | 409; erro: string };

type NotaMovimentada = {
  id: number;
  numero: number;
  tipo: (typeof notas.$inferSelect)['tipo'];
  status: StatusNota;
  valorCentavos: number;
};

/** Notas pedidas (fora da lixeira); `null` se alguma não existe. */
async function buscarNotas(db: Db, ids: number[]): Promise<NotaMovimentada[] | null> {
  const encontradas: NotaMovimentada[] = [];
  for (const parte of emPartes(ids)) {
    encontradas.push(
      ...(await db
        .select({
          id: notas.id,
          numero: notas.numero,
          tipo: notas.tipo,
          status: notas.status,
          valorCentavos: notas.valorCentavos,
        })
        .from(notas)
        .where(and(inArray(notas.id, parte), isNull(notas.excluidoEm)))
        .all()),
    );
  }
  return encontradas.length === ids.length ? encontradas : null;
}

/**
 * Mensagem para notas que não estão na situação certa (cita até 3 números), com o nome do
 * status configurado no Admin.
 */
async function mensagemFora(
  db: Db,
  fora: NotaMovimentada[],
  acao: string,
  situacao: string,
): Promise<string> {
  const numeros = fora
    .slice(0, 3)
    .map((n) => formatarNumeroNota(n.numero))
    .join(', ');
  const mais = fora.length > 3 ? ` e mais ${fora.length - 3}` : '';
  const nomes = nomesDosStatus(await lerConfiguracao(db, 'status'));
  return fora.length === 1
    ? `A nota ${numeros} está ${nomes[fora[0].status]}: só ${situacao} ${acao}.`
    : `As notas ${numeros}${mais} não estão na situação certa: só ${situacao} ${acao}.`;
}

function autor(usuario: UsuarioLogado) {
  return { usuarioId: usuario.id, usuarioEmail: usuario.email, usuarioNome: usuario.nome };
}

/** Um update por parte da lista de ids (limite de parâmetros do D1). */
function updatesEmPartes(ids: number[], montar: (parte: number[]) => BatchItem<'sqlite'>) {
  return emPartes(ids).map(montar);
}

/** Baixa para venda (requisitos §8.2). */
export async function registrarVenda(
  db: Db,
  usuario: UsuarioLogado,
  dados: z.output<typeof vendaSchema>,
  ip: string | null,
  agora = Date.now(),
): Promise<{ ok: true; venda: number; notas: number } | Falha> {
  if (!dataVendaValida(dados.data, hojeEmBrasilia(agora))) {
    return { ok: false, status: 400, erro: 'A data da venda não pode ser depois de hoje.' };
  }
  const motivos = await lerConfiguracao(db, 'motivosVenda');
  if (!motivos.motivos.includes(dados.motivo)) {
    return { ok: false, status: 400, erro: 'Escolha um motivo da lista.' };
  }
  const lista = await buscarNotas(db, dados.notas);
  if (!lista) return { ok: false, status: 404, erro: 'Nota não encontrada.' };
  const fora = lista.filter((n) => !podeVender(n));
  if (fora.length) {
    return {
      ok: false,
      status: 409,
      erro: await mensagemFora(db, fora, 'vão para venda', 'pendentes'),
    };
  }

  const data = new Date(diaParaMs(dados.data));
  const detalhe = detalheVenda(dados);
  const ids = lista.map((n) => n.id);
  const [inserida] = await db.batch([
    db
      .insert(vendas)
      .values({
        motivo: dados.motivo,
        valorCentavos: dados.valorCentavos,
        data,
        numeroDocumento: dados.numeroDocumento,
        observacoes: dados.observacoes,
        criadoPor: usuario.id,
      })
      .returning({ id: vendas.id }),
    // A venda é o último registro inserido: as notas apontam para ela no mesmo lote.
    ...updatesEmPartes(ids, (parte) =>
      db
        .update(notas)
        .set({
          status: 'venda',
          vendaId: sql`last_insert_rowid()`,
          saidaEm: data,
          atualizadoEm: new Date(agora),
        })
        .where(and(inArray(notas.id, parte), eq(notas.status, 'pendente'))),
    ),
    ...lista.map((n) =>
      registrarAuditoria(db, {
        ...autor(usuario),
        acao: 'nota.vendida',
        entidade: 'nota',
        entidadeId: String(n.id),
        antes: { status: n.status },
        depois: {
          status: 'venda',
          motivo: dados.motivo,
          valorCentavos: dados.valorCentavos,
          data: dados.data,
          numeroDocumento: dados.numeroDocumento,
          detalhe,
        },
        ip,
      }),
    ),
    ...(await entregasWebhook(db, usuario, [
      {
        evento: 'venda.registrada',
        dados: {
          motivo: dados.motivo,
          valor: dados.valorCentavos == null ? null : dados.valorCentavos / 100,
          data: dados.data,
          numeroDocumento: dados.numeroDocumento,
          nfds: await dadosDasNotas(db, ids),
        },
      },
    ])),
  ] as unknown as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]);
  const venda = (inserida as { id: number }[])[0].id;
  return { ok: true, venda, notas: ids.length };
}

/** Reabertura (requisitos §8.3): Devolvido ou Venda volta para Pendente. */
export async function reabrirNotas(
  db: Db,
  usuario: UsuarioLogado,
  dados: z.output<typeof reaberturaSchema>,
  ip: string | null,
  agora = Date.now(),
): Promise<{ ok: true; notas: number; transferencias: number[] } | Falha> {
  const lista = await buscarNotas(db, dados.notas);
  if (!lista) return { ok: false, status: 404, erro: 'Nota não encontrada.' };
  const fora = lista.filter((n) => !podeReabrir(n));
  if (fora.length) {
    return {
      ok: false,
      status: 409,
      erro: await mensagemFora(db, fora, 'podem ser reabertas', 'notas devolvidas ou vendidas'),
    };
  }
  const ids = lista.map((n) => n.id);
  const ligacoes = await transferenciasConcluidas(db, ids);
  const momento = new Date(agora);

  await db.batch([
    ...updatesEmPartes(ids, (parte) =>
      db
        .update(notas)
        .set({ status: 'pendente', vendaId: null, saidaEm: null, atualizadoEm: momento })
        .where(and(inArray(notas.id, parte), inArray(notas.status, ['devolvido', 'venda']))),
    ),
    ...ligacoes.map((l) =>
      db
        .update(transferenciasNotas)
        .set({ reabertaEm: momento })
        .where(
          and(
            eq(transferenciasNotas.transferenciaId, l.transferencia),
            eq(transferenciasNotas.notaId, l.nota),
          ),
        ),
    ),
    ...ligacoes.map((l) =>
      registrarAuditoria(db, {
        ...autor(usuario),
        acao: 'transferencia.nota-reaberta',
        entidade: 'transferencia',
        entidadeId: String(l.transferencia),
        depois: {
          notaId: l.nota,
          motivo: dados.motivo,
          detalhe: `NFD ${formatarNumeroNota(l.numero)} · ${dados.motivo}`,
        },
        ip,
      }),
    ),
    ...lista.map((n) => {
      const ligacao = ligacoes.find((l) => l.nota === n.id);
      return registrarAuditoria(db, {
        ...autor(usuario),
        acao: 'nota.reaberta',
        entidade: 'nota',
        entidadeId: String(n.id),
        antes: { status: n.status },
        depois: {
          status: 'pendente',
          motivo: dados.motivo,
          transferenciaId: ligacao?.transferencia ?? null,
          detalhe: ligacao
            ? `${dados.motivo} (a ${codigoTransferencia(ligacao.transferencia)} continua no histórico)`
            : dados.motivo,
        },
        ip,
      });
    }),
    ...(await entregasWebhook(
      db,
      usuario,
      await eventosPorNota(db, 'nota.reaberta', ids, { motivo: dados.motivo }),
    )),
  ] as unknown as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]);
  return {
    ok: true,
    notas: ids.length,
    transferencias: [...new Set(ligacoes.map((l) => l.transferencia))],
  };
}

/**
 * Transferências concluídas em que as notas saíram e ainda não foram anotadas como reabertas
 * (a mais recente de cada nota).
 */
export async function transferenciasConcluidas(db: Db, ids: number[]) {
  const ligacoes: { transferencia: number; nota: number; numero: number }[] = [];
  for (const parte of emPartes(ids)) {
    const condicao: SQL | undefined = and(
      inArray(transferenciasNotas.notaId, parte),
      isNull(transferenciasNotas.reabertaEm),
      eq(transferencias.status, 'concluida'),
    );
    ligacoes.push(
      ...(await db
        .select({
          transferencia: transferenciasNotas.transferenciaId,
          nota: transferenciasNotas.notaId,
          numero: notas.numero,
        })
        .from(transferenciasNotas)
        .innerJoin(transferencias, eq(transferencias.id, transferenciasNotas.transferenciaId))
        .innerJoin(notas, eq(notas.id, transferenciasNotas.notaId))
        .where(condicao)
        .all()),
    );
  }
  const porNota = new Map<number, (typeof ligacoes)[number]>();
  for (const l of ligacoes) {
    const atual = porNota.get(l.nota);
    if (!atual || l.transferencia > atual.transferencia) porNota.set(l.nota, l);
  }
  return [...porNota.values()];
}

/** "Localizada no CD" (requisitos §8.1): a NFD de falta Arquivada volta para Pendente. */
export async function localizarNoCd(
  db: Db,
  usuario: UsuarioLogado,
  dados: z.output<typeof localizadaSchema>,
  ip: string | null,
  agora = Date.now(),
): Promise<{ ok: true; notas: number } | Falha> {
  const lista = await buscarNotas(db, dados.notas);
  if (!lista) return { ok: false, status: 404, erro: 'Nota não encontrada.' };
  const fora = lista.filter((n) => !podeLocalizar(n));
  if (fora.length) {
    return {
      ok: false,
      status: 409,
      erro: await mensagemFora(db, fora, 'podem ser localizadas no CD', 'faltas arquivadas'),
    };
  }
  const ids = lista.map((n) => n.id);
  const detalhe = detalheLocalizada(dados);
  await db.batch([
    ...updatesEmPartes(ids, (parte) =>
      db
        .update(notas)
        .set({ status: 'pendente', atualizadoEm: new Date(agora) })
        .where(and(inArray(notas.id, parte), eq(notas.status, 'arquivada'))),
    ),
    ...lista.map((n) =>
      registrarAuditoria(db, {
        ...autor(usuario),
        acao: 'nota.localizada-no-cd',
        entidade: 'nota',
        entidadeId: String(n.id),
        antes: { status: n.status },
        depois: {
          status: 'pendente',
          ondeEstava: dados.ondeEstava,
          caixas: dados.caixas,
          detalhe,
        },
        ip,
      }),
    ),
    ...(await entregasWebhook(
      db,
      usuario,
      await eventosPorNota(db, 'nfd.localizada', ids, { ondeEstava: dados.ondeEstava }),
    )),
  ] as unknown as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]);
  return { ok: true, notas: ids.length };
}
