import type { Db } from '../db/cliente';
import type { AppEnv } from '../tipos';

/**
 * Esvazia da lixeira o que passou do prazo `retencao.lixeira` (requisitos §14 e §19.4).
 * Encaixe da Fase 2: Lixeira.
 */
export async function apagarLixeiraVencida(
  _db: Db,
  _env: AppEnv['Bindings'],
  _agora: number,
): Promise<{ apagados: number }> {
  return { apagados: 0 };
}

/** Quantos itens a próxima limpeza apagaria (prévia em Painel Admin › Retenção). */
export async function contarLixeiraVencida(_db: Db, _agora: number): Promise<number> {
  return 0;
}
