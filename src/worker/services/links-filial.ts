import type { Db } from '../db/cliente';

/**
 * Cria o link exclusivo da transferência para a filial (requisitos §9.4) e devolve o endereço
 * completo, ou null quando a confirmação pela filial está desligada no Admin.
 * Encaixe da Fase 2: Link da filial.
 */
export async function criarLinkFilial(
  _db: Db,
  _dados: { transferenciaId: number; usuarioId: number; origem: string },
): Promise<{ url: string; expiraEm: number } | null> {
  return null;
}
