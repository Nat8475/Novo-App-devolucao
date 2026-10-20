import { and, desc, eq, gte, lt, ne, sql } from 'drizzle-orm';
import { TIPOS_NOTA } from '@/shared/alertas';
import {
  emDias,
  inicioDaSemana,
  intervaloDoMes,
  mesesAte,
  porcentagem,
  SEMANAS_SEQUENCIA,
  semanasSeguidas,
  type IdBloco,
  type Intervalo,
} from '@/shared/dashboard';
import {
  avaliarMeta,
  CONQUISTAS,
  IDS_CONQUISTAS,
  INDICADORES_META,
  type IndicadorMeta,
} from '@/shared/metas';
import { lerConfiguracao } from '../db/configuracoes';
import { auditoria, filiais, fornecedores, notas, transferencias, vendas } from '../db/schema';
import {
  CALCULOS_SITUACAO,
  filtroNotas,
  filtroTransferencias,
  movimentoDaAuditoria,
  type Contexto,
} from './dashboard';
import { expressoesParada } from './notas';

const DIA = 86_400_000;
/** Brasília (UTC−3) para agrupar por mês, dia da semana e hora. */
const FUSO_S = 3 * 3600;
const numero = (v: unknown) => Number(v ?? 0);
const entre = (coluna: Parameters<typeof gte>[0], inicio: number, fim: number) =>
  and(gte(coluna, new Date(inicio)), lt(coluna, new Date(fim)));

type ContextoPeriodo = Contexto & { intervalo: Intervalo };

/** Lançadas, devolvidas, valor devolvido e tempo médio até a devolução num intervalo. */
async function numerosDoPeriodo(ctx: Contexto, inicio: number, fim: number) {
  const { db, f } = ctx;
  const [lancadas, devolvidas, tempo] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)` })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(and(filtroNotas(f), entre(notas.criadoEm, inicio, fim)))
      .get(),
    movimentoDaAuditoria(ctx, ['nota.devolvida'], inicio, fim),
    db
      .select({ media: sql<number | null>`avg(${notas.saidaEm} - ${notas.criadoEm})` })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(and(filtroNotas(f), eq(notas.status, 'devolvido'), entre(notas.saidaEm, inicio, fim)))
      .get(),
  ]);
  return {
    lancadas: numero(lancadas?.n),
    devolvidas: devolvidas.reduce((s, l) => s + numero(l.notas), 0),
    valorDevolvidoCentavos: devolvidas.reduce((s, l) => s + numero(l.valorCentavos), 0),
    tempoMedioDias: emDias(tempo?.media),
  };
}

async function comparativo(ctx: ContextoPeriodo) {
  const { inicio, fim, anteriorInicio, anteriorFim } = ctx.intervalo;
  const [atual, anterior] = await Promise.all([
    numerosDoPeriodo(ctx, inicio, fim),
    numerosDoPeriodo(ctx, anteriorInicio, anteriorFim),
  ]);
  return { atual, anterior };
}

async function tendencia({ db, f, agora }: ContextoPeriodo) {
  const meses = mesesAte(agora, 12);
  const desde = new Date(meses[0].inicio);
  const mes = (coluna: typeof notas.criadoEm | typeof notas.saidaEm) =>
    sql<string>`strftime('%Y-%m', ${coluna} / 1000 - ${FUSO_S}, 'unixepoch')`;
  const [entradas, saidas] = await Promise.all([
    db
      .select({ mes: mes(notas.criadoEm), n: sql<number>`count(*)` })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(and(filtroNotas(f), gte(notas.criadoEm, desde)))
      .groupBy(mes(notas.criadoEm))
      .all(),
    db
      .select({ mes: mes(notas.saidaEm), n: sql<number>`count(*)` })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(and(filtroNotas(f), gte(notas.saidaEm, desde)))
      .groupBy(mes(notas.saidaEm))
      .all(),
  ]);
  const chave = (inicio: number) => new Date(inicio - FUSO_S * 1000).toISOString().slice(0, 7);
  const de = (lista: { mes: string; n: number }[], k: string) =>
    numero(lista.find((l) => l.mes === k)?.n);
  return {
    meses: meses.map((m) => ({
      rotulo: m.rotulo,
      entradas: de(entradas, chave(m.inicio)),
      saidas: de(saidas, chave(m.inicio)),
    })),
  };
}

/** Transferências criadas no intervalo (não canceladas) e quantas tiveram conferência concluída. */
async function conferenciasDoPeriodo({ db, f }: Contexto, inicio: number, fim: number) {
  const linha = await db
    .select({
      total: sql<number>`count(*)`,
      conferidas: sql<number>`coalesce(sum(exists(select 1 from conferencias c where c.transferencia_id = ${transferencias.id} and c.concluida_em is not null)), 0)`,
      divergentes: sql<number>`coalesce(sum(exists(select 1 from conferencias c where c.transferencia_id = ${transferencias.id} and c.concluida_em is not null and c.divergente = 1)), 0)`,
    })
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .where(
      and(
        filtroTransferencias(f),
        ne(transferencias.status, 'cancelada'),
        entre(transferencias.criadoEm, inicio, fim),
      ),
    )
    .get();
  return {
    total: numero(linha?.total),
    conferidas: numero(linha?.conferidas),
    divergentes: numero(linha?.divergentes),
  };
}

/** Semanas (início em ms) com transferências e se todas foram conferidas, das últimas 52. */
async function conferidasPorSemana({ db, f, agora }: Contexto): Promise<Map<number, boolean>> {
  const desde = inicioDaSemana(agora) - (SEMANAS_SEQUENCIA - 1) * 7 * DIA;
  const semana = sql<string>`date(${transferencias.criadoEm} / 1000 - ${FUSO_S}, 'unixepoch', '-6 days', 'weekday 1')`;
  const linhas = await db
    .select({
      semana,
      pendentes: sql<number>`coalesce(sum(not exists(select 1 from conferencias c where c.transferencia_id = ${transferencias.id} and c.concluida_em is not null)), 0)`,
    })
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .where(
      and(
        filtroTransferencias(f),
        ne(transferencias.status, 'cancelada'),
        gte(transferencias.criadoEm, new Date(desde)),
      ),
    )
    .groupBy(semana)
    .all();
  return new Map(
    linhas.map((l) => [Date.parse(`${l.semana}T00:00:00Z`) + FUSO_S * 1000, !numero(l.pendentes)]),
  );
}

/** % de notas lançadas no mesmo dia da emissão (Brasília). */
async function mesmoDia({ db, f }: Contexto, inicio: number, fim: number) {
  const dia = (coluna: typeof notas.criadoEm | typeof notas.emissao) =>
    sql`date(${coluna} / 1000 - ${FUSO_S}, 'unixepoch')`;
  const linha = await db
    .select({
      total: sql<number>`count(*)`,
      mesmoDia: sql<number>`coalesce(sum(${dia(notas.criadoEm)} = ${dia(notas.emissao)}), 0)`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(filtroNotas(f), entre(notas.criadoEm, inicio, fim)))
    .get();
  return porcentagem(numero(linha?.mesmoDia), numero(linha?.total));
}

async function reabertas(ctx: Contexto, inicio: number, fim: number) {
  const linhas = await movimentoDaAuditoria(ctx, ['nota.reaberta'], inicio, fim);
  return linhas.reduce((s, l) => s + numero(l.notas), 0);
}

async function metas(ctx: ContextoPeriodo) {
  const { inicio, fim } = ctx.intervalo;
  const config = await lerConfiguracao(ctx.db, 'metas');
  const ligadas = config.metas.filter((m) => m.ligada);
  const precisa = (i: IndicadorMeta) => ligadas.some((m) => m.indicador === i);
  const [periodo, pendentes, paradas, conf, pctMesmoDia, nReabertas] = await Promise.all([
    precisa('tempo-medio') ? numerosDoPeriodo(ctx, inicio, fim) : null,
    precisa('pendentes') ? CALCULOS_SITUACAO.pendentes(ctx) : null,
    precisa('paradas') ? CALCULOS_SITUACAO.paradas(ctx) : null,
    precisa('conferidas') ? conferenciasDoPeriodo(ctx, inicio, fim) : null,
    precisa('mesmo-dia') ? mesmoDia(ctx, inicio, fim) : null,
    precisa('reabertas') ? reabertas(ctx, inicio, fim) : null,
  ]);
  const atual: Record<IndicadorMeta, number | null> = {
    'tempo-medio': periodo?.tempoMedioDias ?? null,
    pendentes: pendentes?.notas ?? null,
    paradas: paradas?.notas ?? null,
    conferidas: conf ? porcentagem(conf.conferidas, conf.total) : null,
    'mesmo-dia': pctMesmoDia ?? null,
    reabertas: nReabertas,
  };
  return {
    metas: ligadas.map((m) => ({
      ...m,
      rotulo: INDICADORES_META[m.indicador].rotulo,
      atual: atual[m.indicador],
      ...avaliarMeta(m, atual[m.indicador]),
    })),
  };
}

/** Conquistas do mês corrente (Brasília), com os filtros da tela. */
async function conquistas(ctx: ContextoPeriodo) {
  const mes = intervaloDoMes(ctx.agora);
  const config = await lerConfiguracao(ctx.db, 'metas');
  const ligadas = IDS_CONQUISTAS.filter((id) => config.conquistas[id].ligada);
  const mesKey = sql`strftime('%Y-%m', ${auditoria.ocorridoEm} / 1000 - ${FUSO_S}, 'unixepoch')`;
  const [numerosMes, conf, pct, paradas, nReabertas, recordeAnterior, semanas] = await Promise.all([
    numerosDoPeriodo(ctx, mes.inicio, mes.fim),
    conferenciasDoPeriodo(ctx, mes.inicio, mes.fim),
    mesmoDia(ctx, mes.inicio, mes.fim),
    CALCULOS_SITUACAO.paradas(ctx),
    reabertas(ctx, mes.inicio, mes.fim),
    // O histórico das notas não é migrado: o recorde compara só os meses do sistema.
    ctx.db
      .select({ maximo: sql<number>`coalesce(max(n), 0)` })
      .from(
        ctx.db
          .select({ n: sql<number>`count(*)`.as('n') })
          .from(auditoria)
          .innerJoin(notas, sql`${notas.id} = cast(${auditoria.entidadeId} as integer)`)
          .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
          .where(
            and(
              eq(auditoria.acao, 'nota.devolvida'),
              lt(auditoria.ocorridoEm, new Date(mes.inicio)),
              filtroNotas(ctx.f),
            ),
          )
          .groupBy(mesKey)
          .as('meses'),
      )
      .get(),
    ligadas.includes('conferidas-100') ? conferidasPorSemana(ctx) : new Map<number, boolean>(),
  ]);
  const fmt = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const lista = ligadas.map((id) => {
    const valor = config.conquistas[id].valor ?? 0;
    const tempo = numerosMes.tempoMedioDias;
    const recorde = numero(recordeAnterior?.maximo);
    const [conquistada, detalhe]: [boolean, string] = {
      'recorde-devolucoes': (): [boolean, string] =>
        numerosMes.devolvidas > recorde
          ? [true, `${numerosMes.devolvidas} no mês`]
          : [false, `faltam ${recorde + 1 - numerosMes.devolvidas}`],
      'conferidas-100': (): [boolean, string] => {
        const cumprida = conf.total > 0 && conf.conferidas === conf.total;
        const seguidas = semanasSeguidas(semanas, ctx.agora);
        return [
          cumprida,
          cumprida && seguidas > 1
            ? `${seguidas} semanas seguidas`
            : `${conf.conferidas} de ${conf.total}`,
        ];
      },
      'mesmo-dia': (): [boolean, string] => [
        pct != null && pct >= valor,
        pct == null ? 'nenhuma NFD no mês' : `${pct}% das NFDs`,
      ],
      'tempo-medio': (): [boolean, string] =>
        tempo == null
          ? [false, 'nenhuma devolução no mês']
          : tempo < valor
            ? [true, `${fmt(tempo)} d no mês`]
            : [false, `faltam ${fmt(tempo - valor + 0.1)} dias`],
      'zero-paradas': (): [boolean, string] =>
        paradas.notas === 0 ? [true, 'no mês'] : [false, `faltam ${paradas.notas}`],
      'sem-reabertura': (): [boolean, string] =>
        nReabertas === 0
          ? [true, 'no mês']
          : [false, `${nReabertas} ${nReabertas === 1 ? 'reaberta' : 'reabertas'}`],
    }[id]();
    const titulo = id === 'tempo-medio' ? `Tempo médio < ${fmt(valor)} d` : CONQUISTAS[id].titulo;
    return { id, titulo, conquistada, detalhe };
  });
  return { conquistas: lista };
}

async function rankingFornecedores({ db, f, agora, prazoPadrao, intervalo }: ContextoPeriodo) {
  const { prazo } = expressoesParada(agora, prazoPadrao);
  const saiu = sql`${notas.saidaEm} is not null`;
  const linhas = await db
    .select({
      fornecedorId: fornecedores.id,
      razaoSocial: fornecedores.razaoSocial,
      notas: sql<number>`count(*)`,
      valorCentavos: sql<number>`coalesce(sum(${notas.valorCentavos}), 0)`,
      tempoMedio: sql<
        number | null
      >`avg(case when ${saiu} then ${notas.saidaEm} - ${notas.criadoEm} end)`,
      saidas: sql<number>`coalesce(sum(${saiu}), 0)`,
      noPrazo: sql<number>`coalesce(sum(${saiu} and (${notas.saidaEm} - ${notas.criadoEm}) / ${DIA} <= ${prazo}), 0)`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(filtroNotas(f), entre(notas.criadoEm, intervalo.inicio, intervalo.fim)))
    .groupBy(fornecedores.id)
    .orderBy(desc(sql`count(*)`), desc(sql`sum(${notas.valorCentavos})`))
    .limit(10)
    .all();
  return {
    fornecedores: linhas.map((l) => ({
      fornecedorId: l.fornecedorId,
      razaoSocial: l.razaoSocial,
      notas: numero(l.notas),
      valorCentavos: numero(l.valorCentavos),
      tempoMedioDias: emDias(l.tempoMedio),
      noPrazo: porcentagem(numero(l.noPrazo), numero(l.saidas)),
    })),
  };
}

async function motivos({ db, f, intervalo }: ContextoPeriodo) {
  const [avaria, venda] = await Promise.all([
    db
      .select({ motivo: notas.motivo, notas: sql<number>`count(*)` })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(
        and(
          filtroNotas(f),
          eq(notas.tipo, 'avaria'),
          ne(notas.motivo, ''),
          entre(notas.criadoEm, intervalo.inicio, intervalo.fim),
        ),
      )
      .groupBy(notas.motivo)
      .orderBy(desc(sql`count(*)`))
      .limit(6)
      .all(),
    db
      .select({ motivo: vendas.motivo, notas: sql<number>`count(*)` })
      .from(notas)
      .innerJoin(vendas, eq(vendas.id, notas.vendaId))
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(and(filtroNotas(f), entre(vendas.data, intervalo.inicio, intervalo.fim)))
      .groupBy(vendas.motivo)
      .orderBy(desc(sql`count(*)`))
      .limit(6)
      .all(),
  ]);
  const limpar = (l: { motivo: string; notas: number }[]) =>
    l.map((x) => ({ motivo: x.motivo, notas: numero(x.notas) }));
  return { avaria: limpar(avaria), venda: limpar(venda) };
}

async function movimento(ctx: ContextoPeriodo) {
  const { inicio, fim } = ctx.intervalo;
  const acoes = {
    lancadas: 'nota.lancada',
    devolvidas: 'nota.devolvida',
    vendidas: 'nota.vendida',
    arquivadas: 'nota.arquivada',
    reabertas: 'nota.reaberta',
  } as const;
  // O lançamento não fica na auditoria (vem da própria nota): conta pela entrada.
  const [auditadas, lancadas] = await Promise.all([
    movimentoDaAuditoria(ctx, Object.values(acoes), inicio, fim),
    ctx.db
      .select({ tipo: notas.tipo, notas: sql<number>`count(*)` })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(and(filtroNotas(ctx.f), entre(notas.criadoEm, inicio, fim)))
      .groupBy(notas.tipo)
      .all(),
  ]);
  const linhas = [...auditadas, ...lancadas.map((l) => ({ ...l, acao: 'nota.lancada' as string }))];
  const contar = (acao: string, tipo?: string) =>
    linhas
      .filter((l) => l.acao === acao && (!tipo || l.tipo === tipo))
      .reduce((s, l) => s + numero(l.notas), 0);
  const total = Object.fromEntries(
    Object.entries(acoes).map(([k, acao]) => [k, contar(acao)]),
  ) as Record<keyof typeof acoes, number>;
  return {
    porTipo: TIPOS_NOTA.map((tipo) => ({
      tipo,
      ...(Object.fromEntries(
        Object.entries(acoes).map(([k, acao]) => [k, contar(acao, tipo)]),
      ) as Record<keyof typeof acoes, number>),
    })),
    total,
    // Taxa de reabertura (requisitos §13.2): reabertas sobre as saídas do período.
    taxaReabertura: porcentagem(total.reabertas, total.devolvidas + total.vendidas),
  };
}

async function tempoMedio({ db, f, intervalo }: ContextoPeriodo) {
  const transferida = sql<number>`(select min(a.ocorrido_em) from auditoria a where a.entidade = 'nota' and a.entidade_id = cast(${notas.id} as text) and a.acao = 'nota.em-transferencia')`;
  const linha = await db
    .select({
      total: sql<number | null>`avg(${notas.saidaEm} - ${notas.criadoEm})`,
      ateTransferencia: sql<number | null>`avg(${transferida} - ${notas.criadoEm})`,
      ateEntrega: sql<number | null>`avg(${notas.saidaEm} - ${transferida})`,
      notas: sql<number>`count(*)`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(
      and(
        filtroNotas(f),
        eq(notas.status, 'devolvido'),
        entre(notas.saidaEm, intervalo.inicio, intervalo.fim),
      ),
    )
    .get();
  return {
    notas: numero(linha?.notas),
    totalDias: emDias(linha?.total),
    ateTransferenciaDias: emDias(linha?.ateTransferencia),
    ateEntregaDias: emDias(linha?.ateEntrega),
  };
}

async function produtos({ db, f, intervalo }: ContextoPeriodo) {
  const onde = and(filtroNotas(f), entre(notas.criadoEm, intervalo.inicio, intervalo.fim));
  const linhas = await db.all<{ codigo: string; descricao: string; notas: number; pecas: number }>(
    sql`select json_extract(i.value, '$.codigo') as codigo,
          max(json_extract(i.value, '$.descricao')) as descricao,
          count(distinct ${notas.id}) as notas,
          coalesce(sum(json_extract(i.value, '$.quantidade')), 0) as pecas
        from ${notas}
        join ${fornecedores} on ${fornecedores.id} = ${notas.fornecedorId}
        join json_each(${notas.itens}) i
        where ${onde}
        group by codigo
        order by notas desc, pecas desc
        limit 8`,
  );
  return {
    produtos: linhas.map((l) => ({ ...l, notas: numero(l.notas), pecas: numero(l.pecas) })),
  };
}

async function categorias({ db, f, intervalo }: ContextoPeriodo) {
  const onde = and(
    filtroNotas(f),
    eq(notas.tipo, 'avaria'),
    entre(notas.criadoEm, intervalo.inicio, intervalo.fim),
  );
  const linhas = await db.all<{ categoria: string; notas: number; pecas: number }>(
    sql`select coalesce(nullif(p.categoria, ''), 'Sem categoria') as categoria,
          count(distinct ${notas.id}) as notas,
          coalesce(sum(json_extract(i.value, '$.quantidade')), 0) as pecas
        from ${notas}
        join ${fornecedores} on ${fornecedores.id} = ${notas.fornecedorId}
        join json_each(${notas.itens}) i
        left join produtos p on p.fornecedor_id = ${notas.fornecedorId} and p.codigo = json_extract(i.value, '$.codigo')
        where ${onde}
        group by 1
        order by notas desc
        limit 8`,
  );
  return {
    categorias: linhas.map((l) => ({ ...l, notas: numero(l.notas), pecas: numero(l.pecas) })),
  };
}

async function porFilial({ db, f, intervalo }: ContextoPeriodo) {
  const linhas = await db
    .select({
      filial: sql<string>`coalesce(${filiais.codigo}, 'Nenhuma')`,
      transferencias: sql<number>`count(*)`,
      entregues: sql<number>`coalesce(sum(${transferencias.status} = 'concluida'), 0)`,
    })
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
    .where(
      and(
        filtroTransferencias(f),
        ne(transferencias.status, 'cancelada'),
        entre(transferencias.criadoEm, intervalo.inicio, intervalo.fim),
      ),
    )
    .groupBy(filiais.codigo)
    .orderBy(desc(sql`count(*)`))
    .all();
  return {
    filiais: linhas.map((l) => ({
      filial: l.filial,
      transferencias: numero(l.transferencias),
      entregues: numero(l.entregues),
    })),
  };
}

async function fretes({ db, f, intervalo }: ContextoPeriodo) {
  const [{ tipos }, linhas] = await Promise.all([
    lerConfiguracao(db, 'tiposFrete'),
    db
      .select({
        tipoFrete: transferencias.tipoFrete,
        transferencias: sql<number>`count(*)`,
        valorCentavos: sql<number>`coalesce(sum(${transferencias.freteCentavos}), 0)`,
      })
      .from(transferencias)
      .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
      .where(
        and(
          filtroTransferencias(f),
          ne(transferencias.status, 'cancelada'),
          entre(transferencias.criadoEm, intervalo.inicio, intervalo.fim),
        ),
      )
      .groupBy(transferencias.tipoFrete)
      .orderBy(desc(sql`count(*)`))
      .all(),
  ]);
  const cobrado = (nome: string) =>
    tipos.find((t) => t.nome.toLowerCase() === nome.toLowerCase())?.cobrado ?? true;
  const porTipo = linhas.map((l) => ({
    tipoFrete: l.tipoFrete,
    cobrado: cobrado(l.tipoFrete),
    transferencias: numero(l.transferencias),
    valorCentavos: numero(l.valorCentavos),
  }));
  const somar = (c: boolean) => {
    const lista = porTipo.filter((t) => t.cobrado === c);
    return {
      transferencias: lista.reduce((s, t) => s + t.transferencias, 0),
      valorCentavos: lista.reduce((s, t) => s + t.valorCentavos, 0),
    };
  };
  return { porTipo, cobrados: somar(true), cortesia: somar(false) };
}

async function conferencia(ctx: ContextoPeriodo) {
  const c = await conferenciasDoPeriodo(ctx, ctx.intervalo.inicio, ctx.intervalo.fim);
  return {
    ...c,
    percentualConferidas: porcentagem(c.conferidas, c.total),
    taxaDivergencia: porcentagem(c.divergentes, c.conferidas),
  };
}

async function faltasLocalizadas(ctx: ContextoPeriodo) {
  const { inicio, fim } = ctx.intervalo;
  const linhas = await movimentoDaAuditoria(
    ctx,
    ['nota.localizada-no-cd', 'nota.arquivada'],
    inicio,
    fim,
  );
  const contar = (acao: string) =>
    linhas.filter((l) => l.acao === acao).reduce((s, l) => s + numero(l.notas), 0);
  return {
    localizadasNoCd: contar('nota.localizada-no-cd'),
    faltasDoFornecedor: contar('nota.arquivada'),
  };
}

async function diaSemana({ db, f, intervalo }: ContextoPeriodo) {
  const local = sql`${notas.criadoEm} / 1000 - ${FUSO_S}`;
  const dia = sql<string>`strftime('%w', ${local}, 'unixepoch')`;
  const hora = sql<string>`strftime('%H', ${local}, 'unixepoch')`;
  const linhas = await db
    .select({ dia, hora, notas: sql<number>`count(*)` })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(filtroNotas(f), entre(notas.criadoEm, intervalo.inicio, intervalo.fim)))
    .groupBy(dia, hora)
    .all();
  return {
    celulas: linhas.map((l) => ({
      dia: Number(l.dia),
      hora: Number(l.hora),
      notas: numero(l.notas),
    })),
  };
}

export const CALCULOS_ANALISE = {
  comparativo,
  tendencia,
  metas,
  fornecedores: rankingFornecedores,
  motivos,
  conquistas,
  movimento,
  'tempo-medio': tempoMedio,
  produtos,
  categorias,
  filiais: porFilial,
  fretes,
  conferencia,
  'faltas-localizadas': faltasLocalizadas,
  'dia-semana': diaSemana,
} satisfies Partial<Record<IdBloco, (c: ContextoPeriodo) => Promise<unknown>>>;
