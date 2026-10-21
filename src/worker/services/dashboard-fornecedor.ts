import { and, asc, desc, eq, isNull, ne, sql } from 'drizzle-orm';
import { intervaloDoPeriodo } from '@/shared/dashboard';
import { codigoTransferencia, msParaDia } from '@/shared/transferencias';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  comerciais,
  filiais,
  fornecedores,
  fornecedoresComerciais,
  notas,
  transferencias,
} from '../db/schema';
import { criarContexto } from './dashboard';
import { CALCULOS_ANALISE } from './dashboard-analise';
import { expressoesParada } from './notas';

const numero = (v: unknown) => Number(v ?? 0);

/**
 * Ficha do fornecedor (requisitos §13.3; rodada 5, tela 4): notas em aberto, tempo até a
 * devolução, prazo cumprido, devoluções por mês, motivos, produtos, transferências e as outras
 * unidades da mesma empresa. Os números do histórico olham os últimos 12 meses.
 */
export async function fichaDoFornecedor(db: Db, id: number, agora = Date.now()) {
  const fornecedor = await db
    .select({
      id: fornecedores.id,
      razaoSocial: fornecedores.razaoSocial,
      cnpj: fornecedores.cnpj,
      raizCnpj: fornecedores.raizCnpj,
      alerta: fornecedores.alerta,
      filial: filiais.nome,
    })
    .from(fornecedores)
    .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
    .where(eq(fornecedores.id, id))
    .get();
  if (!fornecedor) return null;

  const intervalo = intervaloDoPeriodo('12-meses', agora);
  const ctx = { ...(await criarContexto(db, { fornecedorId: id }, agora)), intervalo };
  const geral = { ...(await criarContexto(db, {}, agora)), intervalo };
  const { parada } = expressoesParada(agora, ctx.prazoPadrao);

  const [
    aberto,
    nomesComerciais,
    tempo,
    tempoGeral,
    ranking,
    tendencia,
    motivos,
    produtos,
    recentes,
    unidades,
    { prazoCumpridoMinimo },
  ] = await Promise.all([
    db
      .select({
        pendentes: sql<number>`coalesce(sum(${notas.status} = 'pendente'), 0)`,
        emTransferencia: sql<number>`coalesce(sum(${notas.status} = 'em-transferencia'), 0)`,
        arquivadas: sql<number>`coalesce(sum(${notas.status} = 'arquivada'), 0)`,
        valorCentavos: sql<number>`coalesce(sum(case when ${notas.status} in ('pendente', 'em-transferencia', 'arquivada') then ${notas.valorCentavos} end), 0)`,
        alemDoPrazo: sql<number>`coalesce(sum(${parada}), 0)`,
      })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(and(eq(notas.fornecedorId, id), isNull(notas.excluidoEm)))
      .get(),
    db
      .select({ nome: comerciais.nome })
      .from(fornecedoresComerciais)
      .innerJoin(comerciais, eq(comerciais.id, fornecedoresComerciais.comercialId))
      .where(eq(fornecedoresComerciais.fornecedorId, id))
      .orderBy(asc(comerciais.nome))
      .all(),
    CALCULOS_ANALISE['tempo-medio'](ctx),
    CALCULOS_ANALISE['tempo-medio'](geral),
    CALCULOS_ANALISE.fornecedores(ctx),
    CALCULOS_ANALISE.tendencia(ctx),
    CALCULOS_ANALISE.motivos(ctx),
    CALCULOS_ANALISE.produtos(ctx),
    db
      .select({
        id: transferencias.id,
        agendadaPara: transferencias.agendadaPara,
        status: transferencias.status,
        filial: filiais.codigo,
        filialNome: filiais.nome,
        notas: sql<number>`(select count(*) from transferencias_notas tn where tn.transferencia_id = ${transferencias.id})`,
      })
      .from(transferencias)
      .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
      .where(and(eq(transferencias.fornecedorId, id), isNull(transferencias.excluidoEm)))
      .orderBy(desc(transferencias.agendadaPara), desc(transferencias.id))
      .limit(6)
      .all(),
    db
      .select({
        id: fornecedores.id,
        razaoSocial: fornecedores.razaoSocial,
        cnpj: fornecedores.cnpj,
        emAberto: sql<number>`(select count(*) from notas n where n.fornecedor_id = ${fornecedores.id} and n.excluido_em is null and n.status in ('pendente', 'em-transferencia'))`,
      })
      .from(fornecedores)
      .where(and(eq(fornecedores.raizCnpj, fornecedor.raizCnpj), ne(fornecedores.id, id)))
      .orderBy(asc(fornecedores.cnpj))
      .all(),
    lerConfiguracao(db, 'metas'),
  ]);

  const linha = ranking.fornecedores[0];
  return {
    fornecedor: {
      id: fornecedor.id,
      razaoSocial: fornecedor.razaoSocial,
      cnpj: fornecedor.cnpj,
      raizCnpj: fornecedor.raizCnpj,
      filial: fornecedor.filial,
      comerciais: nomesComerciais.map((c) => c.nome),
      prazoProprio: fornecedor.alerta.prazoDias,
    },
    emAberto: {
      pendentes: numero(aberto?.pendentes),
      emTransferencia: numero(aberto?.emTransferencia),
      arquivadas: numero(aberto?.arquivadas),
      valorCentavos: numero(aberto?.valorCentavos),
      alemDoPrazo: numero(aberto?.alemDoPrazo),
    },
    tempoMedioDias: tempo.totalDias,
    tempoMedioGeralDias: tempoGeral.totalDias,
    prazoCumprido: linha?.noPrazo ?? null,
    prazoCumpridoMinimo,
    devolucoesPorMes: tendencia.meses.map((m) => ({ rotulo: m.rotulo, notas: m.saidas })),
    motivos: [...motivos.avaria, ...motivos.venda].sort((a, b) => b.notas - a.notas).slice(0, 5),
    produtos: produtos.produtos.slice(0, 5),
    transferencias: recentes.map((t) => ({
      id: t.id,
      codigo: codigoTransferencia(t.id),
      dia: msParaDia(t.agendadaPara.getTime()),
      status: t.status,
      filial: t.filial,
      filialNome: t.filialNome,
      notas: numero(t.notas),
    })),
    outrasUnidades: unidades.map((u) => ({ ...u, emAberto: numero(u.emAberto) })),
  };
}
