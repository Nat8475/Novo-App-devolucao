import { and, asc, desc, eq, gte, isNull, ne, notLike, or, sql, type SQL } from 'drizzle-orm';
import { TIPOS_NOTA } from '@/shared/alertas';
import { somenteDigitos } from '@/shared/cnpj';
import type { FiltrosNotas } from '@/shared/lista-notas';
import { codigoLancamento } from '@/shared/notas';
import { diaParaMs, hojeEmBrasilia } from '@/shared/transferencias';
import { contemTexto, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  arquivos,
  auditoria,
  comerciais,
  filiais,
  fornecedores,
  fornecedoresComerciais,
  notas,
  usuarios,
  xmlsNotas,
} from '../db/schema';
import { condicaoCampo } from './campos-personalizados';

const DIA = 86_400_000;

/** Expressões da nota parada: dias desde a entrada e o prazo do fornecedor (requisitos §11.2). */
export function expressoesParada(agora: number, prazoPadrao: number) {
  const dias = sql<number>`cast((${agora} - ${notas.criadoEm}) / ${DIA} as integer)`;
  const prazo = sql<number>`coalesce(
    json_extract(${fornecedores.alerta}, '$.prazoPorTipo.' || ${notas.tipo}),
    json_extract(${fornecedores.alerta}, '$.prazoDias'),
    ${prazoPadrao}
  )`;
  const parada = sql<boolean>`(${notas.status} = 'pendente' and ${dias} > ${prazo})`;
  return { dias, prazo, parada };
}

/** Condição SQL dos filtros da lista (aba, tipo, fornecedor, filial, entrada, lançamento, busca). */
function condicaoDosFiltros(
  filtros: Omit<FiltrosNotas, 'pagina' | 'porPagina' | 'colunas' | 'ordem'>,
  agora: number,
  parada: SQL<boolean>,
) {
  const condicoes: (SQL | undefined)[] = [
    // Nota na lixeira some das listas e dos contadores (requisitos §14).
    isNull(notas.excluidoEm),
    {
      todas: undefined,
      pendentes: eq(notas.status, 'pendente'),
      paradas: parada,
      'em-transferencia': eq(notas.status, 'em-transferencia'),
      arquivadas: eq(notas.status, 'arquivada'),
    }[filtros.aba],
    filtros.tipo && eq(notas.tipo, filtros.tipo),
    filtros.fornecedorId ? eq(notas.fornecedorId, filtros.fornecedorId) : undefined,
    filtros.filialId ? eq(fornecedores.filialId, filtros.filialId) : undefined,
    filtros.entrada !== 'todas'
      ? gte(notas.criadoEm, new Date(agora - Number(filtros.entrada) * DIA))
      : undefined,
    filtros.lancamento === 'todos' ? undefined : eq(notas.manual, filtros.lancamento === 'manual'),
    filtros.campo && filtros.valorCampo
      ? condicaoCampo(notas.camposPersonalizados, filtros.campo, filtros.valorCampo)
      : undefined,
  ];
  if (filtros.busca) {
    const termo = filtros.busca;
    const digitos = somenteDigitos(termo);
    condicoes.push(
      or(
        contemTexto(fornecedores.razaoSocial, termo),
        digitos ? contemTexto(sql`cast(${notas.numero} as text)`, digitos) : undefined,
        digitos.length >= 3 ? contemTexto(fornecedores.cnpj, digitos) : undefined,
        digitos.length >= 8 ? contemTexto(notas.chave, digitos) : undefined,
      ),
    );
  }
  return and(...condicoes);
}

/**
 * Quantas notas cada conjunto de filtros mostra (contador das abas das visões salvas), numa só
 * consulta: uma soma por visão.
 */
export async function contarNotasPorFiltros(
  db: Db,
  lista: {
    id: number;
    filtros: Omit<FiltrosNotas, 'pagina' | 'porPagina' | 'colunas' | 'ordem'>;
  }[],
  agora = Date.now(),
): Promise<Record<number, number>> {
  if (!lista.length) return {};
  const { prazoDias: prazoPadrao } = await lerConfiguracao(db, 'alertaNotaParada');
  const { parada } = expressoesParada(agora, prazoPadrao);
  const somas = Object.fromEntries(
    lista.map(({ id, filtros }) => {
      const onde = condicaoDosFiltros(filtros, agora, parada) ?? sql`1`;
      return [`v${id}`, sql<number>`coalesce(sum(case when ${onde} then 1 else 0 end), 0)`];
    }),
  );
  const [linha] = await db
    .select(somas)
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId));
  return Object.fromEntries(lista.map(({ id }) => [id, Number(linha?.[`v${id}`] ?? 0)]));
}

/**
 * Filtro sem resultado (rodada 8, "Notas · filtro sem resultado"): quantas notas aparecem com os
 * mesmos filtros em outro tipo e em todos os status, para sugerir o próximo passo.
 */
async function alternativasSemResultado(db: Db, filtros: FiltrosNotas, agora: number) {
  const outrosTipos = filtros.tipo ? TIPOS_NOTA.filter((t) => t !== filtros.tipo) : [];
  const lista = [
    ...outrosTipos.map((tipo, i) => ({ id: i + 1, filtros: { ...filtros, tipo } })),
    ...(filtros.aba !== 'todas' ? [{ id: 0, filtros: { ...filtros, aba: 'todas' as const } }] : []),
  ];
  if (!lista.length) return null;
  const contagem = await contarNotasPorFiltros(db, lista, agora);
  return {
    porTipo: outrosTipos
      .map((tipo, i) => ({ tipo, quantidade: contagem[i + 1] ?? 0 }))
      .filter((t) => t.quantidade > 0)
      .sort((a, b) => b.quantidade - a.quantidade),
    emOutrosStatus: filtros.aba !== 'todas' ? (contagem[0] ?? 0) : 0,
  };
}

/** Últimas movimentadas: as 3 notas que saíram de Pendente por último (pela última alteração). */
function listarUltimasMovimentadas(db: Db) {
  return db
    .select({
      id: notas.id,
      numero: notas.numero,
      documento: notas.documento,
      status: notas.status,
      razaoSocial: fornecedores.razaoSocial,
      atualizadoEm: sql<number>`${notas.atualizadoEm}`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(ne(notas.status, 'pendente'), isNull(notas.excluidoEm)))
    .orderBy(desc(notas.atualizadoEm), desc(notas.id))
    .limit(3);
}

/** Lista de notas com filtros, totais e contadores das abas (rodada 3a, tela 1). */
export async function listarNotas(db: Db, filtros: FiltrosNotas, agora = Date.now()) {
  const { prazoDias: prazoPadrao } = await lerConfiguracao(db, 'alertaNotaParada');
  const { dias, prazo, parada } = expressoesParada(agora, prazoPadrao);
  const onde = condicaoDosFiltros(filtros, agora, parada);

  const ordem = {
    parada: [asc(notas.criadoEm), asc(notas.id)],
    entrada: [desc(notas.criadoEm), desc(notas.id)],
    valor: [desc(notas.valorCentavos), desc(notas.id)],
    numero: [desc(notas.numero), desc(notas.id)],
  }[filtros.ordem];

  const [linhas, [totais], [contadores], opcoesFiliais, opcoesFornecedores] = await Promise.all([
    db
      .select({
        id: notas.id,
        numero: notas.numero,
        documento: notas.documento,
        tipo: notas.tipo,
        status: notas.status,
        manual: notas.manual,
        fornecedorId: fornecedores.id,
        razaoSocial: fornecedores.razaoSocial,
        cnpj: fornecedores.cnpj,
        filial: filiais.codigo,
        nfOrigem: sql<number | null>`json_extract(${notas.nfOrigem}, '$.numero')`,
        entrada: notas.criadoEm,
        dias,
        prazo,
        parada,
        // Destaque "Em Transferência agendada para hoje" (destaques globais).
        agendadaHoje: sql<number>`exists(select 1 from transferencias_notas tn join transferencias t on t.id = tn.transferencia_id where tn.nota_id = ${notas.id} and tn.reaberta_em is null and t.status = 'em-transferencia' and t.excluido_em is null and t.agendada_para = ${diaParaMs(hojeEmBrasilia(agora))})`,
        volumes: notas.volumes,
        pallets: notas.pallets,
        valorCentavos: notas.valorCentavos,
      })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
      .where(onde)
      .orderBy(...ordem)
      .limit(filtros.porPagina)
      .offset((filtros.pagina - 1) * filtros.porPagina),
    db
      .select({
        notas: sql<number>`count(*)`,
        pallets: sql<number>`coalesce(sum(${notas.pallets}), 0)`,
        valorCentavos: sql<number>`coalesce(sum(${notas.valorCentavos}), 0)`,
      })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(onde),
    db
      .select({
        todas: sql<number>`count(*)`,
        pendentes: sql<number>`coalesce(sum(${notas.status} = 'pendente'), 0)`,
        paradas: sql<number>`coalesce(sum(${parada}), 0)`,
        emTransferencia: sql<number>`coalesce(sum(${notas.status} = 'em-transferencia'), 0)`,
        arquivadas: sql<number>`coalesce(sum(${notas.status} = 'arquivada'), 0)`,
        // "No depósito" e "aguardando devolução": pendentes e em transferência.
        palletsDeposito: sql<number>`coalesce(sum(case when ${notas.status} in ('pendente', 'em-transferencia') then ${notas.pallets} end), 0)`,
        valorAguardando: sql<number>`coalesce(sum(case when ${notas.status} in ('pendente', 'em-transferencia') then ${notas.valorCentavos} end), 0)`,
      })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(isNull(notas.excluidoEm)),
    // Opções dos filtros (quem só lança não consulta os cadastros).
    db
      .select({ id: filiais.id, codigo: filiais.codigo, nome: filiais.nome })
      .from(filiais)
      .where(eq(filiais.ativa, true))
      .orderBy(asc(filiais.codigo)),
    db
      .selectDistinct({ id: fornecedores.id, razaoSocial: fornecedores.razaoSocial })
      .from(fornecedores)
      .innerJoin(notas, and(eq(notas.fornecedorId, fornecedores.id), isNull(notas.excluidoEm)))
      .orderBy(asc(fornecedores.razaoSocial))
      .limit(500),
  ]);

  const vazia = linhas.length === 0 && filtros.pagina === 1;
  const [{ regras }, alternativas, ultimasMovimentadas] = await Promise.all([
    lerConfiguracao(db, 'destaques'),
    vazia ? alternativasSemResultado(db, filtros, agora) : null,
    vazia && filtros.aba === 'pendentes' ? listarUltimasMovimentadas(db) : [],
  ]);

  return {
    /** Regras de cor ativas (destaques globais), na ordem: a primeira que bater vale. */
    destaques: regras.filter((r) => r.ativa),
    /** Lista vazia: o que os filtros escondem (rodada 8, "Ver as N avarias"). */
    alternativas,
    /** Pendentes vazia: as notas que mudaram de situação por último (rodada 8). */
    ultimasMovimentadas,
    notas: linhas.map(({ entrada, parada: estaParada, agendadaHoje, ...linha }) => ({
      ...linha,
      entrada: entrada.getTime(),
      parada: Boolean(estaParada),
      agendadaHoje: Boolean(agendadaHoje),
    })),
    totais,
    contadores,
    opcoes: { filiais: opcoesFiliais, fornecedores: opcoesFornecedores },
    prazoPadrao,
    porPagina: filtros.porPagina,
  };
}

/** Detalhe da nota (rodada 3a, tela 3): dados, fornecedor, anexos e eventos. */
export async function detalharNota(db: Db, id: number, agora = Date.now()) {
  const { prazoDias: prazoPadrao } = await lerConfiguracao(db, 'alertaNotaParada');
  const { dias, prazo, parada } = expressoesParada(agora, prazoPadrao);

  const nota = await db
    .select({
      nota: notas,
      dias,
      prazo,
      parada,
      fornecedor: {
        id: fornecedores.id,
        razaoSocial: fornecedores.razaoSocial,
        cnpj: fornecedores.cnpj,
        codigoHavan: fornecedores.codigoHavan,
      },
      filial: { codigo: filiais.codigo, nome: filiais.nome },
      lancadaPor: sql<string>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
      origemXml: xmlsNotas.origem,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
    .innerJoin(usuarios, eq(usuarios.id, notas.criadoPor))
    .leftJoin(xmlsNotas, eq(xmlsNotas.chave, notas.chave))
    .where(and(eq(notas.id, id), isNull(notas.excluidoEm)))
    .get();
  if (!nota) return null;

  const [nomesComerciais, anexos, registros] = await Promise.all([
    db
      .select({ nome: comerciais.nome })
      .from(fornecedoresComerciais)
      .innerJoin(comerciais, eq(comerciais.id, fornecedoresComerciais.comercialId))
      .where(eq(fornecedoresComerciais.fornecedorId, nota.fornecedor.id))
      .orderBy(asc(comerciais.nome)),
    db
      .select({
        id: arquivos.id,
        categoria: arquivos.categoria,
        nome: arquivos.nome,
        tipo: arquivos.tipo,
        tamanho: arquivos.tamanho,
      })
      .from(arquivos)
      .where(and(eq(arquivos.notaId, id), isNull(arquivos.excluidoEm)))
      .orderBy(asc(arquivos.id)),
    db
      .select({
        acao: auditoria.acao,
        ocorridoEm: auditoria.ocorridoEm,
        por: sql<string>`coalesce(nullif(${auditoria.usuarioNome}, ''), ${auditoria.usuarioEmail})`,
        depois: auditoria.depois,
      })
      .from(auditoria)
      .where(
        and(
          eq(auditoria.entidade, 'nota'),
          eq(auditoria.entidadeId, String(id)),
          // Visualizações e downloads ficam no rastro de acesso, não no histórico da nota.
          notLike(auditoria.acao, 'acesso.%'),
        ),
      )
      .orderBy(desc(auditoria.ocorridoEm)),
  ]);

  const { nota: n } = nota;
  const comoLancada = n.manual
    ? 'lançada manualmente'
    : nota.origemXml === 'upload'
      ? 'pelo XML enviado'
      : 'lida pelo código de barras';
  const eventos = [
    ...registros.map((r) => ({
      acao: r.acao,
      quando: r.ocorridoEm.getTime(),
      por: r.por,
      detalhe: (r.depois as { detalhe?: string } | null)?.detalhe ?? '',
    })),
    {
      acao: 'nota.lancada',
      quando: n.criadoEm.getTime(),
      por: nota.lancadaPor,
      detalhe: comoLancada,
    },
  ];

  return {
    id: n.id,
    chave: n.chave,
    numero: n.numero,
    serie: n.serie,
    documento: n.documento,
    tipo: n.tipo,
    status: n.status,
    manual: n.manual,
    emissao: n.emissao.getTime(),
    entrada: n.criadoEm.getTime(),
    codigoLancamento: codigoLancamento(n.lancamentoId),
    nfOrigem: n.nfOrigem,
    fornecedorConfere: n.fornecedorConfere,
    motivo: n.motivo,
    observacoes: n.observacoes,
    camposPersonalizados: n.camposPersonalizados,
    percentualDevolvido: n.percentualDevolvido,
    itens: n.itens,
    volumes: n.volumes,
    especie: n.especie,
    pesoBruto: n.pesoBruto,
    pesoLiquido: n.pesoLiquido,
    valorCentavos: n.valorCentavos,
    pallets: n.pallets,
    dias: nota.dias,
    prazo: nota.prazo,
    parada: Boolean(nota.parada),
    fornecedor: {
      ...nota.fornecedor,
      filial: nota.filial?.codigo ? nota.filial : null,
      comerciais: nomesComerciais.map((c) => c.nome),
    },
    anexos,
    temXml: Boolean(nota.origemXml),
    /** Manual com chave ainda não conferida com o XML (rodada 3a, tela 6). */
    podeCompletar: n.manual && Boolean(n.chave) && !n.xmlConferidoEm,
    eventos,
  };
}

export type DetalheNota = NonNullable<Awaited<ReturnType<typeof detalharNota>>>;

/**
 * Condição dos filtros da lista e os dias em armazenagem, para a exportação (requisitos §12): as
 * mesmas notas que a lista mostra, sem paginar. Junte `fornecedores` na consulta.
 */
export async function condicaoDaListaDeNotas(
  db: Db,
  filtros: Omit<FiltrosNotas, 'pagina' | 'porPagina' | 'colunas' | 'ordem'>,
  agora = Date.now(),
) {
  const { prazoDias } = await lerConfiguracao(db, 'alertaNotaParada');
  const { dias, parada } = expressoesParada(agora, prazoDias);
  return { onde: condicaoDosFiltros(filtros, agora, parada), dias };
}
