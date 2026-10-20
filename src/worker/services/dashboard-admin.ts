import { and, eq, gte, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import { LIMITE_R2_BYTES } from '@/shared/armazenamento';
import { intervaloDoPeriodo, LIMITES_SERVICOS, type PeriodoDashboard } from '@/shared/dashboard';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  arquivos,
  comprovantes,
  conferencias,
  consultasMeuDanfe,
  emails,
  notas,
  relatorios,
  transferencias,
  usuarios,
} from '../db/schema';
import { emailsEnviadosHoje } from './emails-nfd';

const numero = (v: unknown) => Number(v ?? 0);
const FUSO_S = 3 * 3600;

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

/**
 * Consumo dos serviços (requisitos §13.5 e §18.2): Meu DANFE no mês e custo, e-mails do dia ×
 * limite, espaço no R2 (soma dos arquivos registrados) e PDFs de relatório.
 */
export async function consumo(db: Db, agora = Date.now()) {
  const mes = intervaloDoPeriodo('mes-atual', agora);
  const hoje = intervaloDoPeriodo('hoje', agora);
  const [inicioMes, fimMes] = [new Date(mes.inicio), new Date(mes.fim)];
  const [
    meuDanfe,
    { custoConsultaCentavos },
    emailsHoje,
    { limiteDiario },
    picoEmails,
    fotos,
    outrosArquivos,
    doComprovantes,
    doRelatorios,
    pdfs,
    navegador,
  ] = await Promise.all([
    db
      .select({
        consultas: sql<number>`count(*)`,
        cobradas: sql<number>`coalesce(sum(${consultasMeuDanfe.cobrada}), 0)`,
      })
      .from(consultasMeuDanfe)
      .where(
        and(
          gte(consultasMeuDanfe.realizadaEm, inicioMes),
          lt(consultasMeuDanfe.realizadaEm, fimMes),
        ),
      )
      .get(),
    lerConfiguracao(db, 'meuDanfe'),
    emailsEnviadosHoje(db, agora),
    lerConfiguracao(db, 'gmail'),
    db.all<{ dia: string; n: number }>(
      sql`select date(${emails.enviadoEm} / 1000 - ${FUSO_S}, 'unixepoch') as dia, count(*) as n
          from ${emails}
          where ${emails.modo} = 'real' and ${emails.situacao} = 'enviado'
            and ${emails.enviadoEm} >= ${mes.inicio} and ${emails.enviadoEm} < ${mes.fim}
          group by dia order by n desc limit 1`,
    ),
    db
      .select({ bytes: sql<number>`coalesce(sum(${arquivos.tamanho}), 0)` })
      .from(arquivos)
      .where(eq(arquivos.categoria, 'foto'))
      .get(),
    db
      .select({ bytes: sql<number>`coalesce(sum(${arquivos.tamanho}), 0)` })
      .from(arquivos)
      .where(sql`${arquivos.categoria} <> 'foto'`)
      .get(),
    db
      .select({ bytes: sql<number>`coalesce(sum(${comprovantes.tamanho}), 0)` })
      .from(comprovantes)
      .get(),
    db
      .select({ bytes: sql<number>`coalesce(sum(${relatorios.tamanho}), 0)` })
      .from(relatorios)
      .where(and(isNotNull(relatorios.chaveR2), isNull(relatorios.arquivoApagadoEm)))
      .get(),
    db
      .select({
        principal: sql<number>`coalesce(sum(${relatorios.gerador} = 'principal'), 0)`,
        reserva: sql<number>`coalesce(sum(${relatorios.gerador} = 'reserva'), 0)`,
      })
      .from(relatorios)
      .where(
        and(
          eq(relatorios.situacao, 'pronto'),
          gte(relatorios.criadoEm, inicioMes),
          lt(relatorios.criadoEm, fimMes),
        ),
      )
      .get(),
    db
      .select({ ms: sql<number>`coalesce(sum(${relatorios.duracaoMs}), 0)` })
      .from(relatorios)
      .where(
        and(
          eq(relatorios.gerador, 'principal'),
          gte(relatorios.criadoEm, new Date(hoje.inicio)),
          lt(relatorios.criadoEm, new Date(hoje.fim)),
        ),
      )
      .get(),
  ]);
  const cobradas = numero(meuDanfe?.cobradas);
  const bytesFotos = numero(fotos?.bytes);
  const bytesPdfs = numero(doRelatorios?.bytes);
  const pico = picoEmails[0];
  return {
    meuDanfe: {
      consultas: numero(meuDanfe?.consultas),
      cobradas,
      custoUnitarioCentavos: custoConsultaCentavos,
      custoCentavos: cobradas * custoConsultaCentavos,
    },
    emails: {
      hoje: emailsHoje,
      limiteDiario,
      pico: pico ? { dia: pico.dia, emails: numero(pico.n) } : null,
    },
    armazenamento: {
      bytes: bytesFotos + numero(outrosArquivos?.bytes) + numero(doComprovantes?.bytes) + bytesPdfs,
      fotosBytes: bytesFotos,
      pdfsBytes: bytesPdfs,
      limiteBytes: LIMITE_R2_BYTES,
    },
    pdfs: {
      principal: numero(pdfs?.principal),
      reserva: numero(pdfs?.reserva),
      limiteReserva: LIMITES_SERVICOS.pdfsReservaMes,
      minutosNavegadorHoje: Math.round((numero(navegador?.ms) / 60_000) * 10) / 10,
      limiteMinutosDia: LIMITES_SERVICOS.minutosNavegadorDia,
    },
  };
}
