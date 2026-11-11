import { and, eq, gt, inArray, isNull, notExists } from 'drizzle-orm';
import { precisaLembrete } from '@/shared/filial';
import { naLista, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { confirmacoesFilial, linksFilial, transferencias } from '../db/schema';

/** Links lembrados por execução (limites do plano grátis). */
export const LOTE_LEMBRETES = 50;

export type LinkParaLembrar = {
  linkId: number;
  transferenciaId: number;
  agendadaPara: number;
  lembreteEm: number | null;
  expiraEm: number;
};

/**
 * Links da filial que precisam de lembrete agora (configuração `confirmacaoFilial`): ativos (não
 * revogados nem expirados), de transferência em andamento, sem confirmação aguardando ou validada,
 * e que passaram de `lembreteDiasDepois` da data agendada (ou da repetição). Usada pela tarefa do
 * cron; o envio do e-mail de lembrete fica com a área de e-mails.
 */
export async function linksParaLembrar(db: Db, agora: number): Promise<LinkParaLembrar[]> {
  const config = await lerConfiguracao(db, 'confirmacaoFilial');
  if (!config.ligado || config.lembreteDiasDepois <= 0) return [];
  const candidatos = await db
    .select({
      linkId: linksFilial.id,
      transferenciaId: linksFilial.transferenciaId,
      agendadaPara: transferencias.agendadaPara,
      lembreteEm: linksFilial.lembreteEm,
      expiraEm: linksFilial.expiraEm,
    })
    .from(linksFilial)
    .innerJoin(transferencias, eq(transferencias.id, linksFilial.transferenciaId))
    .where(
      and(
        isNull(linksFilial.revogadoEm),
        gt(linksFilial.expiraEm, new Date(agora)),
        eq(transferencias.status, 'em-transferencia'),
        isNull(transferencias.excluidoEm),
        notExists(
          db
            .select({ id: confirmacoesFilial.id })
            .from(confirmacoesFilial)
            .where(
              and(
                eq(confirmacoesFilial.transferenciaId, linksFilial.transferenciaId),
                inArray(confirmacoesFilial.situacao, ['aguardando', 'validada']),
              ),
            ),
        ),
      ),
    )
    .all();
  return candidatos
    .map((l) => ({
      linkId: l.linkId,
      transferenciaId: l.transferenciaId,
      agendadaPara: l.agendadaPara.getTime(),
      lembreteEm: l.lembreteEm?.getTime() ?? null,
      expiraEm: l.expiraEm.getTime(),
    }))
    .filter((l) => precisaLembrete(l, config, agora))
    .slice(0, LOTE_LEMBRETES);
}

/**
 * Tarefa do cron: marca `lembrete_em` nos links que precisam de lembrete. Com `enviar`, chama
 * antes de marcar (o e-mail de lembrete, quando a área de e-mails ligar); se o envio de um falhar,
 * ele não é marcado e a próxima execução tenta de novo.
 */
export async function lembrarFiliais(
  db: Db,
  agora: number,
  enviar?: (link: LinkParaLembrar) => Promise<void>,
): Promise<{ lembrados: number }> {
  const links = await linksParaLembrar(db, agora);
  const marcar: number[] = [];
  for (const link of links) {
    if (enviar) {
      try {
        await enviar(link);
      } catch {
        continue;
      }
    }
    marcar.push(link.linkId);
  }
  if (marcar.length) {
    await db
      .update(linksFilial)
      .set({ lembreteEm: new Date(agora) })
      .where(naLista(linksFilial.id, marcar));
  }
  return { lembrados: marcar.length };
}
