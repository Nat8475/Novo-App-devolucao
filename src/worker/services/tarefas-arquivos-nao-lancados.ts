import { and, asc, isNull, lt } from 'drizzle-orm';
import { registrarAuditoria } from '../db/auditoria';
import { naLista, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { arquivos } from '../db/schema';
import { AUTOR_TAREFA } from './tarefas-retencao-fotos';

/** Arquivos apagados por execução (limites do plano grátis; requisitos §18). */
export const LOTE_NAO_LANCADOS = 200;

/**
 * Limpa os arquivos enviados e não lançados (`POST /api/arquivos` cria o arquivo sem nota até o
 * lançamento): fotos e comunicados de lançamentos abandonados, depois de
 * `retencao.arquivosNaoLancadosDias`. Apaga primeiro a linha (só se continua sem nota, para não
 * disputar com um lançamento na mesma hora) e depois o objeto no R2.
 */
export async function apagarArquivosNaoLancados(db: Db, env: Env, agora = Date.now()) {
  const { arquivosNaoLancadosDias } = await lerConfiguracao(db, 'retencao');
  const limite = new Date(agora - arquivosNaoLancadosDias * 86_400_000);
  const semNota = and(isNull(arquivos.notaId), lt(arquivos.enviadoEm, limite));
  const candidatos = await db
    .select({ id: arquivos.id })
    .from(arquivos)
    .where(semNota)
    .orderBy(asc(arquivos.id))
    .limit(LOTE_NAO_LANCADOS)
    .all();
  if (!candidatos.length) return { apagados: 0, bytes: 0 };

  const apagados = await db
    .delete(arquivos)
    .where(
      and(
        semNota,
        naLista(
          arquivos.id,
          candidatos.map((a) => a.id),
        ),
      ),
    )
    .returning({ chaveR2: arquivos.chaveR2, tamanho: arquivos.tamanho })
    .all();
  if (!apagados.length) return { apagados: 0, bytes: 0 };

  await env.ARQUIVOS.delete(apagados.map((a) => a.chaveR2));
  const bytes = apagados.reduce((s, a) => s + a.tamanho, 0);
  await registrarAuditoria(db, {
    ...AUTOR_TAREFA,
    acao: 'retencao.arquivos-nao-lancados-apagados',
    entidade: 'arquivo',
    depois: { arquivos: apagados.length, bytes, dias: arquivosNaoLancadosDias },
  });
  return { apagados: apagados.length, bytes };
}
