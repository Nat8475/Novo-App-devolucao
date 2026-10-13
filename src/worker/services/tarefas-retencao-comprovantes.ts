import type { Db } from '../db/cliente';
import type { AppEnv } from '../tipos';

/**
 * Retenção dos comprovantes de entrega (requisitos §19.4; prazo `retencao.comprovantes`, mínimo
 * legal de 5 anos, contado da entrega). Encaixe da Fase 2: Transferências.
 */
export async function apagarComprovantesVencidos(
  _db: Db,
  _env: AppEnv['Bindings'],
  _agora: number,
): Promise<{ apagados: number }> {
  return { apagados: 0 };
}

/** Quantos comprovantes a próxima limpeza apagaria (prévia em Painel Admin › Retenção). */
export async function contarComprovantesVencidos(_db: Db, _agora: number): Promise<number> {
  return 0;
}
