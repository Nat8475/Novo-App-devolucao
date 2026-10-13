import { and, asc, count, inArray, lt, lte } from 'drizzle-orm';
import { inicioDoPrazo } from '@/shared/retencao';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { auditoria, sessoes } from '../db/schema';
import { AUTOR_TAREFA } from './tarefas-retencao-fotos';

/**
 * Registros de acesso (requisitos §19.4): entradas, saídas, tentativas negadas, visualizações e
 * downloads (rastro, `middleware/rastro.ts`) na auditoria.
 * O resto da auditoria (lançamentos, cadastros, configurações, limpezas) é de negócio e fica.
 */
export const ACOES_DE_ACESSO = [
  'acesso.entrada',
  'acesso.saida',
  'acesso.negado',
  'acesso.visualizou',
  'acesso.baixou',
];

/** Linhas apagadas por execução, em cada tabela (limites do plano grátis; requisitos §18). */
export const LOTE_ACESSOS = 500;

/** Registros de acesso da auditoria mais antigos que o prazo. */
function registrosVencidos(limite: Date) {
  return and(inArray(auditoria.acao, ACOES_DE_ACESSO), lte(auditoria.ocorridoEm, limite));
}

/**
 * Sessões já encerradas pelo tempo (vencidas) cujo último uso é mais antigo que o prazo. Sessão
 * ainda válida nunca sai, mesmo com "manter conectado".
 */
function sessoesVencidas(agora: number, limite: Date) {
  return and(lt(sessoes.expiraEm, new Date(agora)), lte(sessoes.ultimoUsoEm, limite));
}

/** Prévia para o Painel Admin › Retenção: quantos registros de acesso a próxima limpeza tira. */
export async function previaRetencaoAcessos(db: Db, agora = Date.now()) {
  const { acessos } = await lerConfiguracao(db, 'retencao');
  const limite = inicioDoPrazo(agora, acessos);
  const [registros, sessoesAntigas] = await Promise.all([
    db.select({ n: count() }).from(auditoria).where(registrosVencidos(limite)).get(),
    db.select({ n: count() }).from(sessoes).where(sessoesVencidas(agora, limite)).get(),
  ]);
  return {
    registros: registros?.n ?? 0,
    sessoes: sessoesAntigas?.n ?? 0,
    ate: limite.getTime(),
  };
}

/**
 * Retenção dos registros de acesso (requisitos §19.4; padrão 12 meses, mínimo 6, garantido na
 * validação da configuração): apaga, em lotes, os registros de entrada, saída e acesso negado
 * da auditoria e as sessões vencidas há mais que o prazo, e registra a limpeza na auditoria.
 */
export async function apagarAcessosVencidos(db: Db, agora = Date.now()) {
  const { acessos } = await lerConfiguracao(db, 'retencao');
  const limite = inicioDoPrazo(agora, acessos);
  const [registros, sessoesApagadas] = await db.batch([
    db
      .delete(auditoria)
      .where(
        inArray(
          auditoria.id,
          db
            .select({ id: auditoria.id })
            .from(auditoria)
            .where(registrosVencidos(limite))
            .orderBy(asc(auditoria.id))
            .limit(LOTE_ACESSOS),
        ),
      )
      .returning({ id: auditoria.id }),
    db
      .delete(sessoes)
      .where(
        inArray(
          sessoes.tokenHash,
          db
            .select({ tokenHash: sessoes.tokenHash })
            .from(sessoes)
            .where(sessoesVencidas(agora, limite))
            .orderBy(asc(sessoes.ultimoUsoEm))
            .limit(LOTE_ACESSOS),
        ),
      )
      .returning({ tokenHash: sessoes.tokenHash }),
  ]);
  if (registros.length || sessoesApagadas.length) {
    await registrarAuditoria(db, {
      ...AUTOR_TAREFA,
      acao: 'retencao.acessos-apagados',
      entidade: 'auditoria',
      depois: {
        registros: registros.length,
        sessoes: sessoesApagadas.length,
        prazo: acessos,
        ate: limite.getTime(),
      },
    });
  }
  return { registros: registros.length, sessoes: sessoesApagadas.length };
}
