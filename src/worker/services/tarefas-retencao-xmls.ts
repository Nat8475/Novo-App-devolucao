import { and, asc, count, eq, exists, inArray, lt, lte, sql, sum } from 'drizzle-orm';
import { inicioDoPrazo } from '@/shared/retencao';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { notas, xmlsNotas } from '../db/schema';
import { AUTOR_TAREFA, STATUS_SAIDA } from './tarefas-retencao-fotos';

/**
 * XMLs apagados por execução. Fica abaixo de 100 porque o D1 aceita no máximo 100 valores por
 * consulta (as chaves do lote, mais os da condição).
 */
export const LOTE_XMLS = 80;

/** Mensagem para quem procura o XML de uma nota cujo prazo de guarda passou. */
export const MENSAGEM_XML_APAGADO =
  'O XML desta nota passou do prazo de guarda (Painel Admin › Retenção) e foi apagado.';

/**
 * Notas cujo XML passou do prazo: as que saíram do depósito (devolvidas ou vendidas) há mais
 * que `retencao.xmls`. Mesma base de data das fotos (a última alteração da nota, nunca anterior
 * à saída): o XML pode ficar um pouco mais, nunca sair antes do prazo. Pendente, em
 * transferência e arquivada nunca entram; reaberta, a nota volta a Pendente e o XML fica.
 */
function notaVencida(limite: Date) {
  return and(inArray(notas.status, STATUS_SAIDA), lte(notas.atualizadoEm, limite));
}

/** Prévia para o Painel Admin › Retenção: quantos XMLs a próxima limpeza tira. */
export async function previaRetencaoXmls(db: Db, agora = Date.now()) {
  const { xmls } = await lerConfiguracao(db, 'retencao');
  const limite = inicioDoPrazo(agora, xmls);
  const linha = await db
    .select({ quantidade: count(), bytes: sum(sql<number>`length(${xmlsNotas.xml})`) })
    .from(xmlsNotas)
    .innerJoin(notas, eq(notas.chave, xmlsNotas.chave))
    .where(notaVencida(limite))
    .get();
  return {
    quantidade: linha?.quantidade ?? 0,
    bytes: Number(linha?.bytes ?? 0),
    saidasAte: limite.getTime(),
  };
}

/** A nota saiu há mais que o prazo dos XMLs: o XML dela já foi (ou vai ser) apagado. */
export async function xmlPassouDoPrazo(db: Db, notaId: number, agora = Date.now()) {
  const { xmls } = await lerConfiguracao(db, 'retencao');
  const linha = await db
    .select({ id: notas.id })
    .from(notas)
    .where(and(eq(notas.id, notaId), notaVencida(inicioDoPrazo(agora, xmls))))
    .get();
  return Boolean(linha);
}

/**
 * Retenção dos XMLs (requisitos §19.4; mínimo fiscal de 5 anos): apaga de `xmls_notas` o XML
 * das notas que saíram há mais que o prazo, em lotes, e registra a limpeza na auditoria. O XML
 * fica só no banco (não há objeto no R2). Na hora de apagar, confere de novo a nota, para não
 * disputar com uma reabertura na mesma hora.
 */
export async function apagarXmlsVencidos(db: Db, agora = Date.now()) {
  const { xmls } = await lerConfiguracao(db, 'retencao');
  const limite = inicioDoPrazo(agora, xmls);
  const vencidos = await db
    .select({ chave: xmlsNotas.chave, notaId: notas.id })
    .from(xmlsNotas)
    .innerJoin(notas, eq(notas.chave, xmlsNotas.chave))
    .where(notaVencida(limite))
    .orderBy(asc(notas.id))
    .limit(LOTE_XMLS)
    .all();
  if (!vencidos.length) return { apagados: 0 };

  const [apagados] = await db.batch([
    db
      .delete(xmlsNotas)
      .where(
        and(
          inArray(
            xmlsNotas.chave,
            vencidos.map((v) => v.chave),
          ),
          exists(
            db
              .select({ id: notas.id })
              .from(notas)
              .where(and(eq(notas.chave, xmlsNotas.chave), notaVencida(limite))),
          ),
        ),
      )
      .returning({ chave: xmlsNotas.chave }),
    registrarAuditoria(db, {
      ...AUTOR_TAREFA,
      acao: 'retencao.xmls-apagados',
      entidade: 'nota',
      depois: { xmls: vencidos.length, prazo: xmls, notas: vencidos.map((v) => v.notaId) },
    }),
  ]);
  return { apagados: apagados.length };
}

/**
 * XML de nota lida e nunca lançada (requisitos §19.4): nenhuma nota tem a chave e foi obtido há
 * mais que `retencao.xmlsNaoLancadosDias`. A nota manual tem a chave, então o XML dela não entra.
 */
function xmlNaoLancado(limite: Date) {
  return and(
    lt(xmlsNotas.obtidoEm, limite),
    sql`not exists (select 1 from ${notas} where ${notas.chave} = ${xmlsNotas.chave})`,
  );
}

/** Prévia para o Painel Admin › Retenção: XMLs de notas lidas e nunca lançadas. */
export async function previaXmlsNaoLancados(db: Db, agora = Date.now()) {
  const { xmlsNaoLancadosDias } = await lerConfiguracao(db, 'retencao');
  const linha = await db
    .select({ quantidade: count() })
    .from(xmlsNotas)
    .where(xmlNaoLancado(new Date(agora - xmlsNaoLancadosDias * 86_400_000)))
    .get();
  return { quantidade: linha?.quantidade ?? 0 };
}

/**
 * Apaga os XMLs de notas lidas no lançamento e nunca lançadas, depois de
 * `retencao.xmlsNaoLancadosDias` (padrão 2). A condição é conferida de novo no `delete`, para
 * não disputar com um lançamento na mesma hora. Ler a chave de novo busca no Meu DANFE outra vez.
 */
export async function apagarXmlsNaoLancados(db: Db, agora = Date.now()) {
  const { xmlsNaoLancadosDias } = await lerConfiguracao(db, 'retencao');
  const limite = new Date(agora - xmlsNaoLancadosDias * 86_400_000);
  const candidatos = await db
    .select({ chave: xmlsNotas.chave })
    .from(xmlsNotas)
    .where(xmlNaoLancado(limite))
    .orderBy(asc(xmlsNotas.obtidoEm))
    .limit(LOTE_XMLS)
    .all();
  if (!candidatos.length) return { apagados: 0 };

  const apagados = await db
    .delete(xmlsNotas)
    .where(
      and(
        inArray(
          xmlsNotas.chave,
          candidatos.map((c) => c.chave),
        ),
        xmlNaoLancado(limite),
      ),
    )
    .returning({ chave: xmlsNotas.chave })
    .all();
  if (apagados.length) {
    await registrarAuditoria(db, {
      ...AUTOR_TAREFA,
      acao: 'retencao.xmls-nao-lancados-apagados',
      entidade: 'nota',
      depois: { xmls: apagados.length, dias: xmlsNaoLancadosDias },
    });
  }
  return { apagados: apagados.length };
}
