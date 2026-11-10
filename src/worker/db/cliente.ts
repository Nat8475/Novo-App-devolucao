import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema';

/** Cria o acesso ao banco D1 com o schema do sistema. */
export function criarDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export type Db = ReturnType<typeof criarDb>;

/**
 * `coluna in (lista)` com a lista inteira num parâmetro só (JSON). O D1 aceita no máximo 100
 * parâmetros por consulta e o `inArray` gasta um por item: use esta em toda lista que vem da
 * tela ou do banco (ids de notas, chaves…). O `inArray` fica para listas fixas e subconsultas.
 */
export function naLista(coluna: SQLWrapper, valores: readonly (number | string)[]): SQL {
  return sql`${coluna} in (select value from json_each(${JSON.stringify(valores)}))`;
}

/**
 * `coluna` contém `valor`, sem diferenciar maiúsculas (como o `like`, só as sem acento). O D1
 * recusa `like` com padrão de mais de 50 bytes, e `%texto%` passa disso com 49 letras (ou menos,
 * com acento): use esta no lugar de `like(coluna, '%texto%')` em toda busca digitada.
 */
export function contemTexto(coluna: SQLWrapper, valor: string): SQL {
  return sql`instr(lower(${coluna}), lower(${valor})) > 0`;
}

/**
 * Item de `db.batch()` que cancela o lote inteiro (nada é gravado) quando `condicao` é falsa.
 * O D1 não tem transação interativa: sem isto, quem confere o estado antes de gravar pode perder
 * a corrida para outra pessoa que mudou o mesmo registro entre a conferência e a gravação.
 * Capture o erro do lote e pergunte `lotePerdeuCorrida(erro)`.
 */
export function garantir(db: Db, condicao: SQL) {
  return db.select({ ok: sql`json(iif(${condicao}, '1', 'x'))` }).from(sql`(select 1) as guarda`);
}

export function lotePerdeuCorrida(erro: unknown): boolean {
  const causa = (erro as { cause?: unknown } | null)?.cause;
  return /malformed JSON/i.test(`${String(erro)} ${String(causa)}`);
}
