import { and, asc, desc, eq, gte, inArray, isNull, lt, ne, sql, type SQL } from 'drizzle-orm';
import { TIPOS_NOTA } from '@/shared/alertas';
import type { FiltrosDashboard, IdBloco } from '@/shared/dashboard';
import {
  codigoTransferencia,
  diaParaMs,
  hojeEmBrasilia,
  proximosDias,
} from '@/shared/transferencias';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  alertasEnvios,
  auditoria,
  comprovantes,
  confirmacoesFilial,
  emails,
  filiais,
  fornecedores,
  notas,
  relatorios,
  transferencias,
  webhooksEntregas,
} from '../db/schema';
import { expressoesParada } from './notas';

const DIA = 86_400_000;

export type FiltrosCalculo = Omit<FiltrosDashboard, 'visao' | 'periodo'>;

/** Condição das notas pelos filtros (a consulta junta `fornecedores`). Lixeira fica de fora. */
export function filtroNotas(f: FiltrosCalculo): SQL | undefined {
  return and(
    isNull(notas.excluidoEm),
    f.tipo ? eq(notas.tipo, f.tipo) : undefined,
    f.fornecedorId ? eq(notas.fornecedorId, f.fornecedorId) : undefined,
    f.raiz ? eq(fornecedores.raizCnpj, f.raiz) : undefined,
    f.filialId ? eq(fornecedores.filialId, f.filialId) : undefined,
  );
}

/** Condição das transferências pelos filtros (a consulta junta `fornecedores`). */
export function filtroTransferencias(f: FiltrosCalculo): SQL | undefined {
  return and(
    isNull(transferencias.excluidoEm),
    f.fornecedorId ? eq(transferencias.fornecedorId, f.fornecedorId) : undefined,
    f.raiz ? eq(fornecedores.raizCnpj, f.raiz) : undefined,
    f.filialId ? eq(transferencias.filialId, f.filialId) : undefined,
  );
}

/** Peças da nota: soma das quantidades dos itens do XML. */
export const pecasDaNota = sql<number>`coalesce((select sum(json_extract(value, '$.quantidade')) from json_each(${notas.itens})), 0)`;

const numero = (v: unknown) => Number(v ?? 0);

/** Contexto de cada cálculo: banco, filtros, agora e o prazo padrão de nota parada. */
export type Contexto = { db: Db; f: FiltrosCalculo; agora: number; prazoPadrao: number };

export async function criarContexto(db: Db, f: FiltrosCalculo, agora = Date.now()) {
  const { prazoDias } = await lerConfiguracao(db, 'alertaNotaParada');
  return { db, f, agora, prazoPadrao: prazoDias } satisfies Contexto;
}

// ---------------------------------------------------------------------------------------------
// Situação agora (requisitos §13.1)
// ---------------------------------------------------------------------------------------------

async function atencao({ db, f }: Contexto) {
  const [semFotos, semComprovante, incompletos, emailsFalha, confirmacoes] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)` })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(
        and(
          filtroNotas(f),
          eq(notas.status, 'pendente'),
          // Faltas não entram no aviso de notas sem fotos (requisitos §10).
          ne(notas.tipo, 'falta'),
          sql`not exists (select 1 from arquivos a where a.nota_id = ${notas.id} and a.categoria = 'foto' and a.excluido_em is null)`,
        ),
      )
      .get(),
    db
      .select({ n: sql<number>`count(*)` })
      .from(transferencias)
      .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
      .where(
        and(
          filtroTransferencias(f),
          eq(transferencias.status, 'concluida'),
          sql`not exists (select 1 from ${comprovantes} c where c.transferencia_id = ${transferencias.id})`,
        ),
      )
      .get(),
    db
      .select({ n: sql<number>`count(*)` })
      .from(fornecedores)
      .where(
        and(
          eq(fornecedores.ativo, true),
          f.fornecedorId ? eq(fornecedores.id, f.fornecedorId) : undefined,
          f.raiz ? eq(fornecedores.raizCnpj, f.raiz) : undefined,
          sql`(${fornecedores.filialId} is null or json_array_length(${fornecedores.emails}) = 0)`,
        ),
      )
      .get(),
    db
      .select({ n: sql<number>`count(*)` })
      .from(emails)
      .where(eq(emails.situacao, 'falhou'))
      .get(),
    db
      .select({ n: sql<number>`count(*)` })
      .from(confirmacoesFilial)
      .innerJoin(transferencias, eq(transferencias.id, confirmacoesFilial.transferenciaId))
      .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
      .where(and(filtroTransferencias(f), eq(confirmacoesFilial.situacao, 'aguardando')))
      .get(),
  ]);
  return {
    semFotos: numero(semFotos?.n),
    entreguesSemComprovante: numero(semComprovante?.n),
    cadastrosIncompletos: numero(incompletos?.n),
    emailsComFalha: numero(emailsFalha?.n),
    confirmacoesAguardando: numero(confirmacoes?.n),
  };
}

async function pendentes({ db, f }: Contexto) {
  const linha = await db
    .select({
      notas: sql<number>`count(*)`,
      valorCentavos: sql<number>`coalesce(sum(${notas.valorCentavos}), 0)`,
      pecas: sql<number>`coalesce(sum(${pecasDaNota}), 0)`,
      volumes: sql<number>`coalesce(sum(${notas.volumes}), 0)`,
      pallets: sql<number>`coalesce(sum(${notas.pallets}), 0)`,
      ...Object.fromEntries(
        TIPOS_NOTA.map((t) => [t, sql<number>`coalesce(sum(${notas.tipo} = ${t}), 0)`]),
      ),
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(filtroNotas(f), eq(notas.status, 'pendente')))
    .get();
  return {
    notas: numero(linha?.notas),
    valorCentavos: numero(linha?.valorCentavos),
    pecas: numero(linha?.pecas),
    volumes: numero(linha?.volumes),
    pallets: numero(linha?.pallets),
    porTipo: TIPOS_NOTA.map((tipo) => ({
      tipo,
      notas: numero((linha as Record<string, unknown> | undefined)?.[tipo]),
    })),
  };
}

async function emTransferencia({ db, f, agora }: Contexto) {
  const hoje = diaParaMs(hojeEmBrasilia(agora));
  const [notasEmTransferencia, vencidas] = await Promise.all([
    db
      .select({
        notas: sql<number>`count(*)`,
        valorCentavos: sql<number>`coalesce(sum(${notas.valorCentavos}), 0)`,
      })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(and(filtroNotas(f), eq(notas.status, 'em-transferencia')))
      .get(),
    db
      .select({ id: transferencias.id, agendadaPara: transferencias.agendadaPara })
      .from(transferencias)
      .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
      .where(
        and(
          filtroTransferencias(f),
          eq(transferencias.status, 'em-transferencia'),
          lt(transferencias.agendadaPara, new Date(hoje)),
        ),
      )
      .orderBy(asc(transferencias.agendadaPara))
      .all(),
  ]);
  const primeira = vencidas[0];
  return {
    notas: numero(notasEmTransferencia?.notas),
    valorCentavos: numero(notasEmTransferencia?.valorCentavos),
    vencidas: vencidas.length,
    primeiraVencida: primeira
      ? { codigo: codigoTransferencia(primeira.id), agendadaPara: primeira.agendadaPara.getTime() }
      : null,
  };
}

async function paradas({ db, f, agora, prazoPadrao }: Contexto) {
  const { parada } = expressoesParada(agora, prazoPadrao);
  const linha = await db
    .select({
      notas: sql<number>`count(*)`,
      valorCentavos: sql<number>`coalesce(sum(${notas.valorCentavos}), 0)`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(filtroNotas(f), parada))
    .get();
  return {
    notas: numero(linha?.notas),
    valorCentavos: numero(linha?.valorCentavos),
    prazoPadrao,
  };
}

async function prazoVencendo({ db, f, agora, prazoPadrao }: Contexto) {
  const { prazoVencendoDias } = await lerConfiguracao(db, 'metas');
  const { dias, prazo } = expressoesParada(agora, prazoPadrao);
  // Vira parada quando passa do prazo: faltam (prazo − dias + 1) dias.
  const vencendo = sql`(${notas.status} = 'pendente' and ${dias} <= ${prazo} and ${prazo} - ${dias} < ${prazoVencendoDias})`;
  const porFornecedor = await db
    .select({
      fornecedorId: fornecedores.id,
      razaoSocial: fornecedores.razaoSocial,
      notas: sql<number>`count(*)`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(filtroNotas(f), vencendo))
    .groupBy(fornecedores.id)
    .orderBy(desc(sql`count(*)`), asc(fornecedores.razaoSocial))
    .all();
  return {
    dias: prazoVencendoDias,
    notas: porFornecedor.reduce((s, l) => s + numero(l.notas), 0),
    porFornecedor: porFornecedor.map((l) => ({ ...l, notas: numero(l.notas) })),
  };
}

async function armazenagem({ db, f, agora, prazoPadrao }: Contexto) {
  const { dias } = expressoesParada(agora, prazoPadrao);
  const linha = await db
    .select({
      a: sql<number>`coalesce(sum(${dias} <= 7), 0)`,
      b: sql<number>`coalesce(sum(${dias} between 8 and 15), 0)`,
      c: sql<number>`coalesce(sum(${dias} between 16 and 30), 0)`,
      d: sql<number>`coalesce(sum(${dias} > 30), 0)`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(filtroNotas(f), eq(notas.status, 'pendente')))
    .get();
  return {
    faixas: [
      { faixa: '0-7', notas: numero(linha?.a) },
      { faixa: '8-15', notas: numero(linha?.b) },
      { faixa: '16-30', notas: numero(linha?.c) },
      { faixa: '30+', notas: numero(linha?.d) },
    ],
  };
}

async function agenda({ db, f, agora }: Contexto) {
  const dias = proximosDias(hojeEmBrasilia(agora), 7);
  const linhas = await db
    .select({
      agendadaPara: transferencias.agendadaPara,
      filial: filiais.codigo,
      frota: transferencias.frota,
    })
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
    .where(
      and(
        filtroTransferencias(f),
        ne(transferencias.status, 'cancelada'),
        gte(transferencias.agendadaPara, new Date(diaParaMs(dias[0]))),
        lt(transferencias.agendadaPara, new Date(diaParaMs(dias[6]) + DIA)),
      ),
    )
    .all();
  const deHoje = linhas.filter((l) => l.agendadaPara.getTime() === diaParaMs(dias[0]));
  return {
    dias: dias.map((dia) => ({
      dia,
      transferencias: linhas.filter((l) => l.agendadaPara.getTime() === diaParaMs(dia)).length,
    })),
    hoje: {
      filiais: [...new Set(deHoje.map((l) => l.filial).filter((x): x is string => Boolean(x)))],
      frotas: [...new Set(deHoje.map((l) => l.frota.join('/')).filter(Boolean))],
    },
  };
}

async function falhas({ db, agora }: Contexto) {
  const desde = new Date(agora - 7 * DIA);
  const [emailsFalha, alertas, webhooks, pdfs] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)` })
      .from(emails)
      .where(eq(emails.situacao, 'falhou'))
      .get(),
    db
      .select({ n: sql<number>`count(*)` })
      .from(alertasEnvios)
      .where(and(eq(alertasEnvios.situacao, 'falhou'), gte(alertasEnvios.executadoEm, desde)))
      .get(),
    db
      .select({ n: sql<number>`count(*)` })
      .from(webhooksEntregas)
      .where(and(eq(webhooksEntregas.situacao, 'falhou'), gte(webhooksEntregas.criadoEm, desde)))
      .get(),
    db
      .select({ n: sql<number>`count(*)` })
      .from(relatorios)
      .where(and(eq(relatorios.situacao, 'falhou'), gte(relatorios.criadoEm, desde)))
      .get(),
  ]);
  return {
    emails: numero(emailsFalha?.n),
    alertas: numero(alertas?.n),
    webhooks: numero(webhooks?.n),
    relatorios: numero(pdfs?.n),
  };
}

export const CALCULOS_SITUACAO = {
  atencao,
  pendentes,
  'em-transferencia': emTransferencia,
  paradas,
  'prazo-vencendo': prazoVencendo,
  armazenagem,
  agenda,
  falhas,
} satisfies Partial<Record<IdBloco, (c: Contexto) => Promise<unknown>>>;

/** Ações da auditoria das notas no período (movimento), já com os filtros das notas. */
export function movimentoDaAuditoria(
  { db, f }: Contexto,
  acoes: string[],
  inicio: number,
  fim: number,
) {
  return db
    .select({
      acao: auditoria.acao,
      tipo: notas.tipo,
      notas: sql<number>`count(*)`,
      valorCentavos: sql<number>`coalesce(sum(${notas.valorCentavos}), 0)`,
    })
    .from(auditoria)
    .innerJoin(notas, sql`${notas.id} = cast(${auditoria.entidadeId} as integer)`)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(
      and(
        inArray(auditoria.acao, acoes),
        gte(auditoria.ocorridoEm, new Date(inicio)),
        lt(auditoria.ocorridoEm, new Date(fim)),
        eq(auditoria.entidade, 'nota'),
        filtroNotas(f),
      ),
    )
    .groupBy(auditoria.acao, notas.tipo)
    .all();
}
