import { inArray } from 'drizzle-orm';
import { createMiddleware } from 'hono/factory';
import { liberadoNaManutencao, situacaoManutencao } from '@/shared/aviso-geral';
import { resolverConfiguracao } from '@/shared/configuracoes';
import { definirFormatoDados } from '@/shared/formatacao';
import { criarDb, type Db } from '../db/cliente';
import { configuracoes } from '../db/schema';
import type { AppEnv } from '../tipos';

/** Lê numa consulta só as configurações que valem para todo pedido (aviso e identidade). */
export async function lerConfigSistema(db: Db) {
  const linhas = await db
    .select({ chave: configuracoes.chave, valor: configuracoes.valor })
    .from(configuracoes)
    .where(inArray(configuracoes.chave, ['avisoGeral', 'identidade']));
  const valor = (chave: string) => linhas.find((l) => l.chave === chave)?.valor;
  return {
    avisoGeral: resolverConfiguracao('avisoGeral', valor('avisoGeral')),
    identidade: resolverConfiguracao('identidade', valor('identidade')),
  };
}

/** "18:30" no horário de Brasília. */
function horaBrasilia(ms: number) {
  return new Date(ms).toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Vale para todo pedido à API (requisitos §17):
 * - aplica o formato de dados do Painel Admin (peso e data nos textos montados pelo Worker);
 * - durante a manutenção programada, responde 503 a quem não tem o Painel Admin, exceto no
 *   login e no próprio aviso (`liberadoNaManutencao`). As telas mostram "Sistema em
 *   manutenção"; o coletor guarda as leituras e as envia quando o sistema voltar.
 */
export const aplicarSistema = createMiddleware<AppEnv>(async (c, next) => {
  // A verificação de saúde não depende do banco responder às configurações.
  if (c.req.path === '/api/saude') return next();
  const { avisoGeral, identidade } = await lerConfigSistema(criarDb(c.env.DB));
  definirFormatoDados(identidade.formato);
  const { manutencao } = avisoGeral;
  const agora = Date.now();
  if (
    situacaoManutencao(manutencao, agora) === 'em-andamento' &&
    !liberadoNaManutencao(c.req.path, c.get('usuario')?.permissoes ?? [])
  ) {
    const fim = manutencao.fim!;
    c.header('Retry-After', String(Math.max(60, Math.ceil((fim - agora) / 1000))));
    return c.json(
      {
        erro: `Sistema em manutenção. Volta prevista às ${horaBrasilia(fim)}; tente de novo depois.`,
        manutencao: { inicio: manutencao.inicio, fim },
      },
      503,
    );
  }
  await next();
});
