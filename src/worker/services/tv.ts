import { and, desc, eq, isNull, sql, type SQLWrapper } from 'drizzle-orm';
import { avisoVisivel } from '@/shared/aviso-geral';
import { intervaloDoMes } from '@/shared/dashboard';
import { filtrosNotasSchema } from '@/shared/lista-notas';
import { faltaPouco } from '@/shared/metas';
import {
  FAIXAS_ARMAZENAGEM,
  inicioDoDia,
  inicioDoMes,
  registrarAbertura,
  type ConfigModoTv,
  type PainelTv,
} from '@/shared/modo-tv';
import {
  codigoTransferencia,
  diaParaMs,
  formatarFrota,
  hojeEmBrasilia,
} from '@/shared/transferencias';
import { gerarToken, hashToken } from '../auth/token';
import { cifrar, decifrar, ErroCriptografia } from '../cripto';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { conferencias, filiais, fornecedores, linksTv, notas, transferencias } from '../db/schema';
import { criarContexto } from './dashboard';
import { CALCULOS_ANALISE } from './dashboard-analise';
import { contarNotasPorFiltros } from './notas';
import type { Autor } from './transferencias';

const DIA = 86_400_000;

type AutorAdmin = Autor & { usuarioId: number };

// --- Painel Admin (com login) --------------------------------------------------------------

function linkAtivo(db: Db) {
  return db
    .select()
    .from(linksTv)
    .where(isNull(linksTv.revogadoEm))
    .orderBy(desc(linksTv.id))
    .get();
}

const enderecoTv = (origem: string, token: string) => `${origem.replace(/\/+$/, '')}/tv/${token}`;

/** Cartão "Link da TV": o endereço (decifrado para copiar de novo) e quando abriu por último. */
export async function situacaoLinkTv(db: Db, chave: string | undefined, origem: string) {
  const link = await linkAtivo(db);
  if (!link) return { link: null };
  let url: string | null = null;
  let erro: string | null = null;
  try {
    url = enderecoTv(origem, await decifrar(link.tokenCifrado, chave));
  } catch (e) {
    if (!(e instanceof ErroCriptografia)) throw e;
    erro = 'Não foi possível mostrar o endereço. Gere um link novo e troque na TV.';
  }
  return {
    link: {
      url,
      erro,
      criadoEm: link.criadoEm.getTime(),
      abertoEm: link.abertoEm?.getTime() ?? null,
    },
  };
}

function revogarAtivos(db: Db, usuarioId: number, momento: Date) {
  return db
    .update(linksTv)
    .set({ revogadoEm: momento, revogadoPor: usuarioId })
    .where(isNull(linksTv.revogadoEm));
}

/** Gera o link novo: revoga o atual e cria outro no mesmo batch (um só ativo). */
export async function gerarLinkTv(
  db: Db,
  autor: AutorAdmin,
  chave: string | undefined,
  origem: string,
  agora = Date.now(),
): Promise<{ url: string }> {
  const token = gerarToken();
  // Cifra antes de gravar: sem a chave do servidor, nada muda.
  const tokenCifrado = await cifrar(token, chave);
  const momento = new Date(agora);
  await db.batch([
    revogarAtivos(db, autor.usuarioId, momento),
    db.insert(linksTv).values({
      tokenHash: await hashToken(token),
      tokenCifrado,
      criadoPor: autor.usuarioId,
      criadoEm: momento,
    }),
    registrarAuditoria(db, {
      ...autor,
      acao: 'link-tv.criado',
      entidade: 'link-tv',
      depois: { detalhe: 'o link anterior, se havia, foi revogado' },
    }),
  ]);
  return { url: enderecoTv(origem, token) };
}

export async function revogarLinkTv(db: Db, autor: AutorAdmin, agora = Date.now()) {
  if (!(await linkAtivo(db))) return false;
  await db.batch([
    revogarAtivos(db, autor.usuarioId, new Date(agora)),
    registrarAuditoria(db, {
      ...autor,
      acao: 'link-tv.revogado',
      entidade: 'link-tv',
      depois: { detalhe: '' },
    }),
  ]);
  return true;
}

// --- TV (sem login) ------------------------------------------------------------------------

/**
 * Abre a TV pelo token: null = token desconhecido; `revogado` = "Link desativado". Atualiza
 * `aberto_em` no máximo a cada poucos minutos e devolve só os números agregados dos painéis.
 */
export async function abrirTv(db: Db, token: string, agora = Date.now()) {
  const link = await db
    .select({ id: linksTv.id, abertoEm: linksTv.abertoEm, revogadoEm: linksTv.revogadoEm })
    .from(linksTv)
    .where(eq(linksTv.tokenHash, await hashToken(token)))
    .get();
  if (!link) return null;
  if (link.revogadoEm) return { estado: 'revogado' as const };

  if (registrarAbertura(link.abertoEm?.getTime() ?? null, agora)) {
    await db
      .update(linksTv)
      .set({ abertoEm: new Date(agora) })
      .where(eq(linksTv.id, link.id));
  }

  const [config, avisoGeral] = await Promise.all([
    lerConfiguracao(db, 'modoTv'),
    lerConfiguracao(db, 'avisoGeral'),
  ]);
  const aviso =
    config.mostrarAviso && avisoVisivel(avisoGeral.aviso, 'modoTv', agora)
      ? { texto: avisoGeral.aviso.texto, tipo: avisoGeral.aviso.tipo }
      : null;

  return {
    estado: 'ativo' as const,
    agora,
    config: {
      paineis: config.paineis,
      trocarSegundos: config.trocarSegundos,
      atualizarMinutos: config.atualizarMinutos,
      tema: config.tema,
      mostrarSaidas: config.mostrarSaidas,
    },
    aviso,
    paineis: await calcularPaineis(db, config, agora),
  };
}

export type DadosTv = NonNullable<Awaited<ReturnType<typeof abrirTv>>>;

/** Valor em centavos, ou null quando o Admin escondeu os valores. */
const valor = (config: ConfigModoTv, centavos: number) =>
  config.mostrarValores ? Number(centavos) : null;

async function calcularPaineis(db: Db, config: ConfigModoTv, agora: number) {
  const tem = (p: PainelTv) => config.paineis.includes(p);
  const [situacao, mes, porFornecedor, metas, porFilial, motivos] = await Promise.all([
    tem('situacao') ? painelSituacao(db, config, agora) : null,
    tem('mes') ? painelMes(db, agora) : null,
    tem('fornecedores') ? painelFornecedores(db, config, agora) : null,
    tem('metas') ? painelMetas(db, agora) : null,
    tem('filiais') ? painelFiliais(db, agora) : null,
    tem('motivos') ? painelMotivos(db, agora) : null,
  ]);
  return { situacao, mes, fornecedores: porFornecedor, metas, filiais: porFilial, motivos };
}

/** Os mesmos cálculos do dashboard (Análise), sem filtros, no mês atual. */
async function contextoDoMes(db: Db, agora: number) {
  return { ...(await criarContexto(db, {}, agora)), intervalo: intervaloDoMes(agora) };
}

/** Metas ligadas no Admin, com o valor do mês (rodada 7, painel Metas). */
async function painelMetas(db: Db, agora: number) {
  const [{ metas }, { faltaPoucoPercentual }] = await Promise.all([
    CALCULOS_ANALISE.metas(await contextoDoMes(db, agora)),
    lerConfiguracao(db, 'metas'),
  ]);
  return metas.map((m) => ({
    indicador: m.indicador,
    comparacao: m.comparacao,
    valor: m.valor,
    rotulo: m.rotulo,
    atual: m.atual,
    cumprida: m.cumprida,
    faltaPouco: faltaPouco(m, m.atual, faltaPoucoPercentual),
  }));
}

/** Conquistas já alcançadas no mês (rodada 5, "Conquista do mês" no painel Mês atual). */
async function conquistasDoMes(db: Db, agora: number) {
  const { conquistas } = await CALCULOS_ANALISE.conquistas(await contextoDoMes(db, agora));
  return conquistas
    .filter((c) => c.conquistada)
    .map((c) => ({ titulo: c.titulo, detalhe: c.detalhe }));
}

const soma = (condicao: SQLWrapper, valorSql: SQLWrapper = sql`1`) =>
  sql<number>`coalesce(sum(case when ${condicao} then ${valorSql} else 0 end), 0)`;

async function painelSituacao(db: Db, config: ConfigModoTv, agora: number) {
  const pendente = sql`${notas.status} = 'pendente'`;
  const dias = sql`((${agora} - ${notas.criadoEm}) / ${DIA})`;
  const hoje = inicioDoDia(agora);
  const inicioMes = inicioDoMes(agora);
  const [linha, paradas, saidas] = await Promise.all([
    db
      .select({
        pendentes: soma(pendente),
        valorPendentes: soma(pendente, notas.valorCentavos),
        palletsPendentes: soma(pendente, sql`coalesce(${notas.pallets}, 0)`),
        emTransferencia: soma(sql`${notas.status} = 'em-transferencia'`),
        valorEmTransferencia: soma(sql`${notas.status} = 'em-transferencia'`, notas.valorCentavos),
        lancadasHoje: soma(sql`${notas.criadoEm} >= ${hoje}`),
        lancadasMes: soma(sql`${notas.criadoEm} >= ${inicioMes}`),
        ...Object.fromEntries(
          FAIXAS_ARMAZENAGEM.map((f, i) => {
            const anterior = i ? FAIXAS_ARMAZENAGEM[i - 1].ate : null;
            const desde = anterior === null ? sql`1` : sql`${dias} > ${anterior}`;
            const ate = f.ate === null ? sql`1` : sql`${dias} <= ${f.ate}`;
            return [`faixa${i}`, soma(sql`${pendente} and ${desde} and ${ate}`)];
          }),
        ),
      })
      .from(notas)
      .where(isNull(notas.excluidoEm))
      .get(),
    contarNotasPorFiltros(
      db,
      [{ id: 1, filtros: filtrosNotasSchema.parse({ aba: 'paradas' }) }],
      agora,
    ),
    config.mostrarSaidas ? saidasDeHoje(db, agora) : null,
  ]);
  const l = (linha ?? {}) as Record<string, number>;
  // Média de lançamentos por dia no mês, contando o dia de hoje.
  const diasNoMes = Math.max(1, Math.ceil((agora - inicioMes) / DIA));
  return {
    pendentes: Number(l.pendentes ?? 0),
    valorPendentes: valor(config, l.valorPendentes ?? 0),
    palletsPendentes: Number(l.palletsPendentes ?? 0),
    emTransferencia: Number(l.emTransferencia ?? 0),
    valorEmTransferencia: valor(config, l.valorEmTransferencia ?? 0),
    paradas: paradas[1] ?? 0,
    lancadasHoje: Number(l.lancadasHoje ?? 0),
    mediaDiariaMes: Math.round(Number(l.lancadasMes ?? 0) / diasNoMes),
    armazenagem: FAIXAS_ARMAZENAGEM.map((f, i) => ({
      rotulo: f.rotulo,
      quantidade: Number(l[`faixa${i}`] ?? 0),
    })),
    saidas,
  };
}

/** Saídas de hoje: agendadas para hoje e as vencidas ainda em transferência. */
async function saidasDeHoje(db: Db, agora: number) {
  const hoje = diaParaMs(hojeEmBrasilia(agora));
  const linhas = await db
    .select({
      id: transferencias.id,
      status: transferencias.status,
      agendadaPara: transferencias.agendadaPara,
      frota: transferencias.frota,
      fornecedor: fornecedores.razaoSocial,
      filial: filiais.codigo,
      conferida: sql<number>`exists (select 1 from ${conferencias} where ${conferencias.transferenciaId} = ${transferencias.id} and ${conferencias.status} = 'concluida')`,
    })
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
    .where(
      and(
        isNull(transferencias.excluidoEm),
        sql`${transferencias.status} <> 'cancelada'`,
        sql`(${transferencias.agendadaPara} = ${hoje} or (${transferencias.status} = 'em-transferencia' and ${transferencias.agendadaPara} < ${hoje}))`,
      ),
    )
    .orderBy(transferencias.agendadaPara, transferencias.id)
    .limit(8);
  return linhas.map((t) => ({
    codigo: codigoTransferencia(t.id),
    fornecedor: t.fornecedor,
    filial: t.filial,
    frota: formatarFrota(t.frota),
    situacao:
      t.status === 'concluida'
        ? ('entregue' as const)
        : t.agendadaPara.getTime() < hoje
          ? ('vencida' as const)
          : t.conferida
            ? ('conferida' as const)
            : ('agendada' as const),
  }));
}

/** Mês no formato `AAAA-MM` (Brasília) de uma coluna de data. */
const mesDe = (coluna: unknown) =>
  sql<string>`strftime('%Y-%m', (${coluna} - 10800000) / 1000, 'unixepoch')`;

async function painelMes(db: Db, agora: number) {
  const inicio = inicioDoMes(agora, -11);
  const inicioMes = inicioDoMes(agora);
  const inicioAnterior = inicioDoMes(agora, -1);
  const naoExcluida = isNull(notas.excluidoEm);
  const [entradas, saidas, resumo, conquistas, configMetas] = await Promise.all([
    db
      .select({ mes: mesDe(notas.criadoEm), n: sql<number>`count(*)` })
      .from(notas)
      .where(and(naoExcluida, sql`${notas.criadoEm} >= ${inicio}`))
      .groupBy(mesDe(notas.criadoEm)),
    db
      .select({ mes: mesDe(notas.saidaEm), n: sql<number>`count(*)` })
      .from(notas)
      .where(and(naoExcluida, sql`${notas.saidaEm} >= ${inicio}`))
      .groupBy(mesDe(notas.saidaEm)),
    db
      .select({
        devolvidas: soma(sql`${notas.status} = 'devolvido' and ${notas.saidaEm} >= ${inicioMes}`),
        devolvidasAnterior: soma(
          sql`${notas.status} = 'devolvido' and ${notas.saidaEm} >= ${inicioAnterior} and ${notas.saidaEm} < ${inicioMes}`,
        ),
        tempoMedio: sql<
          number | null
        >`avg(case when ${notas.saidaEm} >= ${inicioMes} then (${notas.saidaEm} - ${notas.criadoEm}) * 1.0 / ${DIA} end)`,
      })
      .from(notas)
      .where(naoExcluida)
      .get(),
    conquistasDoMes(db, agora),
    lerConfiguracao(db, 'metas'),
  ]);
  const meta = configMetas.metas.find((m) => m.indicador === 'tempo-medio' && m.ligada);
  const porMes = (lista: { mes: string; n: number }[]) =>
    Object.fromEntries(lista.map((l) => [l.mes, Number(l.n)]));
  const e = porMes(entradas);
  const s = porMes(saidas);
  const meses = Array.from({ length: 12 }, (_, i) =>
    new Date(inicioDoMes(agora, i - 11) - 10_800_000).toISOString().slice(0, 7),
  );
  return {
    meses: meses.map((mes) => ({ mes, entradas: e[mes] ?? 0, saidas: s[mes] ?? 0 })),
    devolvidas: Number(resumo?.devolvidas ?? 0),
    devolvidasAnterior: Number(resumo?.devolvidasAnterior ?? 0),
    tempoMedioDias: resumo?.tempoMedio == null ? null : Number(resumo.tempoMedio),
    /** Meta do tempo médio ligada no Admin ("meta ≤ 20 dias ✓", rodada 5). */
    metaTempoMedio: meta ? { comparacao: meta.comparacao, valor: meta.valor } : null,
    conquistas,
  };
}

const LIMITE_RANKING = 8;

/** Ranking do mês: fornecedores com mais notas lançadas no mês. */
async function painelFornecedores(db: Db, config: ConfigModoTv, agora: number) {
  const linhas = await db
    .select({
      fornecedor: fornecedores.razaoSocial,
      notas: sql<number>`count(*)`,
      valor: sql<number>`coalesce(sum(${notas.valorCentavos}), 0)`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(isNull(notas.excluidoEm), sql`${notas.criadoEm} >= ${inicioDoMes(agora)}`))
    .groupBy(notas.fornecedorId)
    .orderBy(sql`count(*) desc`, fornecedores.razaoSocial)
    .limit(LIMITE_RANKING);
  return linhas.map((l) => ({
    fornecedor: l.fornecedor,
    notas: Number(l.notas),
    valor: valor(config, l.valor),
  }));
}

/** Transferências agendadas no mês por filial: total, entregues e em andamento. */
async function painelFiliais(db: Db, agora: number) {
  const linhas = await db
    .select({
      filial: filiais.codigo,
      nome: filiais.nome,
      total: sql<number>`count(*)`,
      entregues: soma(sql`${transferencias.status} = 'concluida'`),
      emAndamento: soma(sql`${transferencias.status} = 'em-transferencia'`),
    })
    .from(transferencias)
    .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
    .where(
      and(
        isNull(transferencias.excluidoEm),
        sql`${transferencias.status} <> 'cancelada'`,
        sql`${transferencias.agendadaPara} >= ${inicioDoMes(agora)}`,
        sql`${transferencias.agendadaPara} < ${inicioDoMes(agora, 1)}`,
      ),
    )
    .groupBy(transferencias.filialId)
    .orderBy(sql`count(*) desc`)
    .limit(LIMITE_RANKING);
  return linhas.map((l) => ({
    filial: l.filial ? `${l.filial} · ${l.nome}` : 'Sem filial',
    total: Number(l.total),
    entregues: Number(l.entregues),
    emAndamento: Number(l.emAndamento),
  }));
}

/** Principais motivos das notas lançadas no mês. */
async function painelMotivos(db: Db, agora: number) {
  const linhas = await db
    .select({ motivo: notas.motivo, notas: sql<number>`count(*)` })
    .from(notas)
    .where(
      and(
        isNull(notas.excluidoEm),
        sql`trim(${notas.motivo}) <> ''`,
        sql`${notas.criadoEm} >= ${inicioDoMes(agora)}`,
      ),
    )
    .groupBy(notas.motivo)
    .orderBy(sql`count(*) desc`)
    .limit(LIMITE_RANKING);
  return linhas.map((l) => ({ motivo: l.motivo, notas: Number(l.notas) }));
}
