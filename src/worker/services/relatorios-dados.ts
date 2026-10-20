import {
  type AnyColumn,
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  sql,
  type SQL,
} from 'drizzle-orm';
import { ROTULOS_TIPO_NOTA, TIPOS_NOTA } from '@/shared/alertas';
import { formatarCnpj } from '@/shared/cnpj';
import { formatarData, formatarNumeroNota } from '@/shared/formatacao';
import { ROTULOS_STATUS_NOTA, type StatusNota } from '@/shared/notas';
import { mesDe, periodoEmMs, somarDias, type PedidoRelatorioValido } from '@/shared/relatorios';
import type { Celula, DadosRelatorio, SecaoRelatorio } from '@/shared/relatorios-html';
import { codigoTransferencia } from '@/shared/transferencias';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { auditoria, filiais, fornecedores, notas, transferencias } from '../db/schema';

/**
 * Dados de cada relatório (requisitos §12; rodada 5, tela 2), calculados das notas, das
 * transferências e da auditoria. Saída = devolvida ou vendida (`notas.saida_em`).
 */

const DIA = 86_400_000;
/** Linhas das listas longas no PDF (o resto fica para a exportação). */
const LIMITE_LISTA = 500;

const moeda = (centavos: number | null): Celula => ({ centavos: Number(centavos ?? 0) });
const dataBr = (ms: Date | number) => formatarData(ms, { timeZone: 'America/Sao_Paulo' });

type Filtro = { onde: SQL | undefined; alvo: string | null; alcance: string };

/** Filtro de fornecedor (CNPJ), empresa (raiz do CNPJ) e filial, com o nome para o título. */
async function filtroDoPedido(db: Db, p: PedidoRelatorioValido): Promise<Filtro> {
  const partes: string[] = [];
  let alvo: string | null = null;
  if (p.fornecedorId) {
    const f = await db
      .select({ razaoSocial: fornecedores.razaoSocial, cnpj: fornecedores.cnpj })
      .from(fornecedores)
      .where(eq(fornecedores.id, p.fornecedorId))
      .get();
    alvo = f?.razaoSocial ?? 'Fornecedor';
    partes.push(f ? `${f.razaoSocial} (${formatarCnpj(f.cnpj)})` : 'Fornecedor escolhido');
  } else if (p.raizCnpj) {
    const f = await db
      .select({ razaoSocial: fornecedores.razaoSocial })
      .from(fornecedores)
      .where(eq(fornecedores.raizCnpj, p.raizCnpj))
      .orderBy(asc(fornecedores.id))
      .get();
    alvo = f?.razaoSocial ?? `Raiz ${p.raizCnpj}`;
    partes.push(`${alvo} e filiais (raiz ${p.raizCnpj})`);
  } else partes.push('Todos os fornecedores');
  if (p.filialId) {
    const filial = await db
      .select({ codigo: filiais.codigo, nome: filiais.nome })
      .from(filiais)
      .where(eq(filiais.id, p.filialId))
      .get();
    partes.push(filial ? `filial ${filial.codigo} – ${filial.nome}` : 'filial escolhida');
  } else partes.push('todas as filiais');
  return {
    onde: and(
      p.fornecedorId ? eq(fornecedores.id, p.fornecedorId) : undefined,
      p.raizCnpj ? eq(fornecedores.raizCnpj, p.raizCnpj) : undefined,
      p.filialId ? eq(fornecedores.filialId, p.filialId) : undefined,
    ),
    alvo,
    alcance: partes.join(' · '),
  };
}

const entre = (coluna: AnyColumn, inicio: number, fim: number) =>
  and(gte(coluna, new Date(inicio)), lte(coluna, new Date(fim)));

/** Lançadas, saídas, tempo médio e pendentes no fim, por tipo. */
async function movimento(db: Db, onde: SQL | undefined, inicio: number, fim: number) {
  const vivas = and(isNull(notas.excluidoEm), onde);
  const saiu = and(
    inArray(notas.status, ['devolvido', 'venda']),
    entre(notas.saidaEm, inicio, fim),
  );
  const linhas = await db
    .select({
      tipo: notas.tipo,
      lancadas: sql<number>`coalesce(sum(${notas.criadoEm} between ${inicio} and ${fim}), 0)`,
      valorLancadas: sql<number>`coalesce(sum(case when ${notas.criadoEm} between ${inicio} and ${fim} then ${notas.valorCentavos} end), 0)`,
      saidas: sql<number>`coalesce(sum(case when ${saiu} then 1 else 0 end), 0)`,
      valorSaidas: sql<number>`coalesce(sum(case when ${saiu} then ${notas.valorCentavos} end), 0)`,
      somaDias: sql<number>`coalesce(sum(case when ${saiu} then (${notas.saidaEm} - ${notas.criadoEm}) * 1.0 / ${DIA} end), 0)`,
      pendentesNoFim: sql<number>`coalesce(sum(case when ${notas.criadoEm} <= ${fim} and (${notas.saidaEm} is null or ${notas.saidaEm} > ${fim}) and ${notas.status} in ('pendente', 'em-transferencia') then 1 else 0 end), 0)`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(vivas)
    .groupBy(notas.tipo);
  const total = (k: Exclude<keyof (typeof linhas)[number], 'tipo'>) =>
    linhas.reduce((s, l) => s + Number(l[k]), 0);
  const saidas = total('saidas');
  return {
    porTipo: TIPOS_NOTA.map((tipo) => {
      const l = linhas.find((x) => x.tipo === tipo);
      return {
        tipo,
        lancadas: Number(l?.lancadas ?? 0),
        valorLancadas: Number(l?.valorLancadas ?? 0),
        saidas: Number(l?.saidas ?? 0),
        valorSaidas: Number(l?.valorSaidas ?? 0),
      };
    }),
    lancadas: total('lancadas'),
    saidas,
    tempoMedio: saidas ? total('somaDias') / saidas : null,
    pendentesNoFim: total('pendentesNoFim'),
  };
}

type Movimento = Awaited<ReturnType<typeof movimento>>;

function indicadores(m: Movimento): DadosRelatorio['indicadores'] {
  return [
    { rotulo: 'Lançadas', valor: m.lancadas },
    { rotulo: 'Saídas', valor: m.saidas },
    {
      rotulo: 'Tempo médio',
      valor:
        m.tempoMedio == null
          ? null
          : `${m.tempoMedio.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} d`,
    },
    { rotulo: 'Pendentes no fim', valor: m.pendentesNoFim },
  ];
}

function secaoPorTipo(m: Movimento): SecaoRelatorio {
  return {
    titulo: 'Por tipo de nota',
    colunas: [
      { rotulo: 'Tipo' },
      { rotulo: 'Lançadas', numero: true },
      { rotulo: 'Valor lançado', numero: true },
      { rotulo: 'Saídas', numero: true },
      { rotulo: 'Valor das saídas', numero: true },
    ],
    linhas: m.porTipo.map((t) => [
      ROTULOS_TIPO_NOTA[t.tipo],
      t.lancadas,
      moeda(t.valorLancadas),
      t.saidas,
      moeda(t.valorSaidas),
    ]),
    total: [
      'Total',
      m.lancadas,
      moeda(m.porTipo.reduce((s, t) => s + t.valorLancadas, 0)),
      m.saidas,
      moeda(m.porTipo.reduce((s, t) => s + t.valorSaidas, 0)),
    ],
  };
}

async function secaoPorFornecedor(
  db: Db,
  onde: SQL | undefined,
  inicio: number,
  fim: number,
): Promise<SecaoRelatorio> {
  const saiu = sql`${notas.status} in ('devolvido', 'venda') and ${notas.saidaEm} between ${inicio} and ${fim}`;
  const lancadas = sql<number>`coalesce(sum(${notas.criadoEm} between ${inicio} and ${fim}), 0)`;
  const linhas = await db
    .select({
      razaoSocial: fornecedores.razaoSocial,
      cnpj: fornecedores.cnpj,
      lancadas,
      saidas: sql<number>`coalesce(sum(case when ${saiu} then 1 else 0 end), 0)`,
      valor: sql<number>`coalesce(sum(case when ${notas.criadoEm} between ${inicio} and ${fim} then ${notas.valorCentavos} end), 0)`,
      tempo: sql<
        number | null
      >`avg(case when ${saiu} then (${notas.saidaEm} - ${notas.criadoEm}) * 1.0 / ${DIA} end)`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(isNull(notas.excluidoEm), onde))
    .groupBy(fornecedores.id)
    .having(sql`${lancadas} > 0 or sum(case when ${saiu} then 1 else 0 end) > 0`)
    .orderBy(desc(lancadas))
    .limit(LIMITE_LISTA);
  return {
    titulo: 'Por fornecedor',
    colunas: [
      { rotulo: 'Fornecedor' },
      { rotulo: 'CNPJ' },
      { rotulo: 'Lançadas', numero: true },
      { rotulo: 'Saídas', numero: true },
      { rotulo: 'Tempo médio', numero: true },
      { rotulo: 'Valor lançado', numero: true },
    ],
    linhas: linhas.map((l) => [
      l.razaoSocial,
      formatarCnpj(l.cnpj),
      Number(l.lancadas),
      Number(l.saidas),
      l.tempo == null ? null : `${Math.round(Number(l.tempo))} d`,
      moeda(l.valor),
    ]),
    vazio: 'Nenhuma nota lançada ou saída no período.',
  };
}

/** Fretes das transferências criadas no período (canceladas não contam). */
async function fretes(db: Db, onde: SQL | undefined, inicio: number, fim: number) {
  const [lista, { tipos }] = await Promise.all([
    db
      .select({
        id: transferencias.id,
        tipoFrete: transferencias.tipoFrete,
        freteCentavos: transferencias.freteCentavos,
        criadoEm: transferencias.criadoEm,
        razaoSocial: fornecedores.razaoSocial,
      })
      .from(transferencias)
      .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
      .where(
        and(
          isNull(transferencias.excluidoEm),
          ne(transferencias.status, 'cancelada'),
          entre(transferencias.criadoEm, inicio, fim),
          onde,
        ),
      )
      .orderBy(asc(transferencias.criadoEm)),
    lerConfiguracao(db, 'tiposFrete'),
  ]);
  const cobrado = (nome: string) => tipos.find((t) => t.nome === nome)?.cobrado ?? true;
  const porTipo = new Map<string, { quantidade: number; centavos: number }>();
  for (const t of lista) {
    const atual = porTipo.get(t.tipoFrete) ?? { quantidade: 0, centavos: 0 };
    atual.quantidade++;
    atual.centavos += t.freteCentavos ?? 0;
    porTipo.set(t.tipoFrete, atual);
  }
  const cobradas = lista.filter((t) => cobrado(t.tipoFrete));
  const resumo: SecaoRelatorio = {
    titulo: 'Fretes',
    colunas: [
      { rotulo: 'Tipo de frete' },
      { rotulo: 'Cobrado' },
      { rotulo: 'Transferências', numero: true },
      { rotulo: 'Valor', numero: true },
    ],
    linhas: [...porTipo].map(([nome, v]) => [
      nome,
      cobrado(nome) ? 'Sim' : 'Cortesia',
      v.quantidade,
      cobrado(nome) && v.centavos ? moeda(v.centavos) : null,
    ]),
    total: [
      `${lista.length} transferências`,
      `${cobradas.length} cobradas`,
      lista.length,
      moeda(cobradas.reduce((s, t) => s + (t.freteCentavos ?? 0), 0)),
    ],
    vazio: 'Nenhuma transferência no período.',
  };
  return { lista, resumo, cobrado };
}

/** Pendentes agora, com dias e prazo do fornecedor (nota parada). */
async function pendentesAgora(db: Db, onde: SQL | undefined, agora: number) {
  const { prazoDias } = await lerConfiguracao(db, 'alertaNotaParada');
  const dias = sql<number>`cast((${agora} - ${notas.criadoEm}) / ${DIA} as integer)`;
  const prazo = sql<number>`coalesce(json_extract(${fornecedores.alerta}, '$.prazoPorTipo.' || ${notas.tipo}), json_extract(${fornecedores.alerta}, '$.prazoDias'), ${prazoDias})`;
  return db
    .select({
      numero: notas.numero,
      tipo: notas.tipo,
      razaoSocial: fornecedores.razaoSocial,
      criadoEm: notas.criadoEm,
      dias,
      parada: sql<number>`${dias} > ${prazo}`,
      pallets: notas.pallets,
      valorCentavos: notas.valorCentavos,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(isNull(notas.excluidoEm), eq(notas.status, 'pendente'), onde))
    .orderBy(asc(notas.criadoEm));
}

export type RelatorioMontado = { dados: DadosRelatorio; alvo: string | null };

export async function dadosDoRelatorio(
  db: Db,
  p: PedidoRelatorioValido,
  titulo: (alvo: string | null) => string,
  agora = Date.now(),
): Promise<RelatorioMontado> {
  const filtro = await filtroDoPedido(db, p);
  const { onde } = filtro;
  const base = { titulo: titulo(filtro.alvo), alcance: filtro.alcance };

  if (p.tipo === 'pendentes') {
    const lista = await pendentesAgora(db, onde, agora);
    const paradas = lista.filter((n) => Number(n.parada));
    return {
      alvo: filtro.alvo,
      dados: {
        ...base,
        indicadores: [
          { rotulo: 'Pendentes', valor: lista.length },
          { rotulo: 'Paradas além do prazo', valor: paradas.length },
          { rotulo: 'Pallets', valor: lista.reduce((s, n) => s + (n.pallets ?? 0), 0) },
          { rotulo: 'Valor', valor: moeda(lista.reduce((s, n) => s + n.valorCentavos, 0)) },
        ],
        secoes: [
          {
            titulo: 'Notas pendentes',
            colunas: [
              { rotulo: 'NFD' },
              { rotulo: 'Tipo' },
              { rotulo: 'Fornecedor' },
              { rotulo: 'Entrada' },
              { rotulo: 'Dias', numero: true },
              { rotulo: 'Parada' },
              { rotulo: 'Valor', numero: true },
            ],
            linhas: lista
              .slice(0, LIMITE_LISTA)
              .map((n) => [
                formatarNumeroNota(n.numero),
                ROTULOS_TIPO_NOTA[n.tipo],
                n.razaoSocial,
                dataBr(n.criadoEm),
                Number(n.dias),
                Number(n.parada) ? 'Sim' : '',
                moeda(n.valorCentavos),
              ]),
            vazio: 'Nenhuma nota pendente.',
            nota:
              lista.length > LIMITE_LISTA
                ? `Mostrando as ${LIMITE_LISTA} mais antigas de ${lista.length}. A lista completa sai pela exportação da lista de notas.`
                : undefined,
          },
        ],
      },
    };
  }

  const { inicio, fim } = periodoEmMs(p.inicio!, p.fim!);
  const m = await movimento(db, onde, inicio, fim);

  if (p.tipo === 'faltas') {
    const [lista, [localizadas]] = await Promise.all([
      db
        .select({
          numero: notas.numero,
          razaoSocial: fornecedores.razaoSocial,
          criadoEm: notas.criadoEm,
          status: notas.status,
          valorCentavos: notas.valorCentavos,
        })
        .from(notas)
        .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
        .where(
          and(
            isNull(notas.excluidoEm),
            eq(notas.tipo, 'falta'),
            entre(notas.criadoEm, inicio, fim),
            onde,
          ),
        )
        .orderBy(asc(notas.criadoEm)),
      db
        .select({ n: sql<number>`count(*)` })
        .from(auditoria)
        .where(
          and(
            eq(auditoria.acao, 'nota.localizada-no-cd'),
            entre(auditoria.ocorridoEm, inicio, fim),
          ),
        ),
    ]);
    return {
      alvo: filtro.alvo,
      dados: {
        ...base,
        indicadores: [
          { rotulo: 'Faltas lançadas', valor: lista.length },
          { rotulo: 'Arquivadas', valor: lista.filter((n) => n.status === 'arquivada').length },
          { rotulo: 'Localizadas no CD', valor: Number(localizadas?.n ?? 0) },
          { rotulo: 'Valor', valor: moeda(lista.reduce((s, n) => s + n.valorCentavos, 0)) },
        ],
        secoes: [
          {
            titulo: 'Faltas do período',
            colunas: [
              { rotulo: 'NFD' },
              { rotulo: 'Fornecedor' },
              { rotulo: 'Entrada' },
              { rotulo: 'Status' },
              { rotulo: 'Valor', numero: true },
            ],
            linhas: lista
              .slice(0, LIMITE_LISTA)
              .map((n) => [
                formatarNumeroNota(n.numero),
                n.razaoSocial,
                dataBr(n.criadoEm),
                ROTULOS_STATUS_NOTA[n.status as StatusNota],
                moeda(n.valorCentavos),
              ]),
            vazio: 'Nenhuma falta lançada no período.',
            nota: 'Localizadas no CD: faltas que voltaram ao fluxo de devolução no período.',
          },
        ],
      },
    };
  }

  if (p.tipo === 'tipo-frete') {
    const f = await fretes(db, onde, inicio, fim);
    return {
      alvo: filtro.alvo,
      dados: {
        ...base,
        indicadores: [
          { rotulo: 'Transferências', valor: f.lista.length },
          { rotulo: 'Cobradas', valor: f.lista.filter((t) => f.cobrado(t.tipoFrete)).length },
          { rotulo: 'Cortesia', valor: f.lista.filter((t) => !f.cobrado(t.tipoFrete)).length },
          { rotulo: 'Valor cobrado', valor: f.resumo.total![3] },
        ],
        secoes: [
          f.resumo,
          {
            titulo: 'Transferências',
            colunas: [
              { rotulo: 'Nº' },
              { rotulo: 'Data' },
              { rotulo: 'Fornecedor' },
              { rotulo: 'Frete' },
              { rotulo: 'Valor', numero: true },
            ],
            linhas: f.lista
              .slice(0, LIMITE_LISTA)
              .map((t) => [
                codigoTransferencia(t.id),
                dataBr(t.criadoEm),
                t.razaoSocial,
                t.tipoFrete,
                t.freteCentavos != null ? moeda(t.freteCentavos) : null,
              ]),
            vazio: 'Nenhuma transferência no período.',
          },
        ],
      },
    };
  }

  const secoes: SecaoRelatorio[] = [secaoPorTipo(m)];
  if (p.tipo !== 'tipo-nota') secoes.push(await secaoPorFornecedor(db, onde, inicio, fim));
  if (p.tipo === 'diario' || p.tipo === 'semanal' || p.tipo === 'mensal') {
    secoes.push((await fretes(db, onde, inicio, fim)).resumo);
  }
  if (p.tipo === 'mensal') {
    // Comparativo com o mês anterior.
    const anterior = mesDe(somarDias(p.inicio!, -1));
    const a = periodoEmMs(anterior.inicio, anterior.fim);
    const ma = await movimento(db, onde, a.inicio, a.fim);
    secoes.push({
      titulo: 'Comparativo com o mês anterior',
      colunas: [
        { rotulo: '' },
        { rotulo: 'Mês anterior', numero: true },
        { rotulo: 'Este mês', numero: true },
      ],
      linhas: [
        ['Lançadas', ma.lancadas, m.lancadas],
        ['Saídas', ma.saidas, m.saidas],
        ['Pendentes no fim', ma.pendentesNoFim, m.pendentesNoFim],
      ],
    });
  }
  if (p.tipo === 'semanal' || p.tipo === 'mensal') {
    const paradas = (await pendentesAgora(db, onde, agora)).filter((n) => Number(n.parada));
    secoes.push({
      titulo: 'Notas paradas agora',
      colunas: [
        { rotulo: 'Notas além do prazo', numero: true },
        { rotulo: 'Valor', numero: true },
      ],
      linhas: [[paradas.length, moeda(paradas.reduce((s, n) => s + n.valorCentavos, 0))]],
      nota: 'Lista completa no relatório de pendentes.',
    });
  }
  return { alvo: filtro.alvo, dados: { ...base, indicadores: indicadores(m), secoes } };
}

/** Texto do relatório em linhas (PDF de simulação). */
export function linhasDoRelatorio(d: DadosRelatorio, texto: (c: Celula) => string): string[] {
  return [
    d.alcance,
    '',
    ...d.indicadores.map((i) => `${i.rotulo}: ${texto(i.valor)}`),
    ...d.secoes.flatMap((s) => [
      '',
      s.titulo,
      s.colunas.map((c) => c.rotulo).join(' | '),
      ...s.linhas.map((l) => l.map(texto).join(' | ')),
      ...(s.total ? [s.total.map(texto).join(' | ')] : []),
    ]),
  ];
}

/** Abas do Excel do relatório (botão "Excel"): indicadores e uma aba por tabela. */
export function abasDoRelatorio(d: DadosRelatorio) {
  const valor = (c: Celula) => (c == null ? null : typeof c === 'object' ? c.centavos / 100 : c);
  return [
    {
      nome: 'Resumo',
      linhas: [
        [d.titulo],
        [d.alcance],
        [],
        ...d.indicadores.map((i) => [i.rotulo, valor(i.valor)]),
      ],
    },
    ...d.secoes.map((s) => ({
      nome: s.titulo,
      linhas: [
        s.colunas.map((c) => c.rotulo),
        ...s.linhas.map((l) => l.map(valor)),
        ...(s.total ? [s.total.map(valor)] : []),
      ],
    })),
  ];
}
