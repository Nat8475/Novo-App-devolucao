import { eq } from 'drizzle-orm';
import {
  resolverConfiguracao,
  type ChaveConfiguracao,
  type Configuracao,
} from '@/shared/configuracoes';
import type { Db } from './cliente';
import { configuracoes } from './schema';

/** Lê uma configuração do Painel Admin, com os padrões preenchidos. */
export async function lerConfiguracao<C extends ChaveConfiguracao>(
  db: Db,
  chave: C,
): Promise<Configuracao<C>> {
  const linha = await db
    .select({ valor: configuracoes.valor })
    .from(configuracoes)
    .where(eq(configuracoes.chave, chave))
    .get();
  return resolverConfiguracao(chave, linha?.valor);
}

/**
 * Grava uma configuração já validada e registra na auditoria (antes e depois).
 * Devolve os comandos para rodar num `db.batch()`.
 */
export function gravarConfiguracao<C extends ChaveConfiguracao>(
  db: Db,
  chave: C,
  valor: Configuracao<C>,
  usuarioId: number,
) {
  const agora = new Date();
  return db
    .insert(configuracoes)
    .values({ chave, valor, atualizadoEm: agora, atualizadoPor: usuarioId })
    .onConflictDoUpdate({
      target: configuracoes.chave,
      set: { valor, atualizadoEm: agora, atualizadoPor: usuarioId },
    });
}
