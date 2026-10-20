import { asc, eq, sql, type SQL } from 'drizzle-orm';
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core';
import {
  validarValoresCampos,
  type DefinicaoCampo,
  type EntidadeCampo,
  type ValoresCampos,
} from '@/shared/campos-personalizados';
import type { Db } from '../db/cliente';
import { camposPersonalizados } from '../db/schema';

export const colunasCampo = {
  id: camposPersonalizados.id,
  entidade: camposPersonalizados.entidade,
  nome: camposPersonalizados.nome,
  tipo: camposPersonalizados.tipo,
  opcoes: camposPersonalizados.opcoes,
  obrigatorio: camposPersonalizados.obrigatorio,
  ajuda: camposPersonalizados.ajuda,
  ordem: camposPersonalizados.ordem,
  ativo: camposPersonalizados.ativo,
};

/** Definições da entidade (ativas e desativadas), na ordem do Admin. */
export function lerDefinicoes(db: Db, entidade: EntidadeCampo): Promise<DefinicaoCampo[]> {
  return db
    .select(colunasCampo)
    .from(camposPersonalizados)
    .where(eq(camposPersonalizados.entidade, entidade))
    .orderBy(asc(camposPersonalizados.ordem), asc(camposPersonalizados.id));
}

/** Confere os valores da tela contra as definições ativas e devolve o JSON a gravar. */
export async function validarCampos(
  db: Db,
  entidade: EntidadeCampo,
  enviados: ValoresCampos,
  anteriores: ValoresCampos = {},
) {
  return validarValoresCampos(await lerDefinicoes(db, entidade), enviados, anteriores);
}

/**
 * Filtro da lista por um campo personalizado (`json_extract`): texto, lista e data por "contém"
 * sem diferenciar maiúsculas; número igual; sim/não por `sim` ou `nao`.
 */
export function condicaoCampo(coluna: SQLiteColumn, id: number, valor: string): SQL | undefined {
  const caminho = `$."${id}"`;
  const v = valor.trim();
  if (!v) return undefined;
  const numero = Number(v.replace(',', '.'));
  return sql`case json_type(${coluna}, ${caminho})
      when 'text' then lower(json_extract(${coluna}, ${caminho})) like ${`%${v.toLowerCase()}%`}
      when 'true' then ${v.toLowerCase()} = 'sim'
      when 'false' then ${v.toLowerCase()} in ('nao', 'não')
      else json_extract(${coluna}, ${caminho}) = ${Number.isFinite(numero) ? numero : null}
    end`;
}
