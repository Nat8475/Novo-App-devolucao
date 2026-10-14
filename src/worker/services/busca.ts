import { and, asc, count, desc, eq, isNull, or, sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import {
  escaparLike,
  interpretarBusca,
  LIMITE_FORNECEDORES_BUSCA,
  LIMITE_NOTAS_BUSCA,
  normalizarTexto,
} from '@/shared/busca';
import type { Permissao } from '@/shared/permissoes';
import type { Db } from '../db/cliente';
import { fornecedores, notas } from '../db/schema';

const DIA = 86_400_000;

/** Letras acentuadas trocadas pela letra sem acento (maiúsculas e minúsculas). */
const ACENTOS: [string, string][] = [
  ...[...'áàâãäÁÀÂÃÄ'].map((c): [string, string] => [c, 'a']),
  ...[...'éèêëÉÈÊË'].map((c): [string, string] => [c, 'e']),
  ...[...'íìîïÍÌÎÏ'].map((c): [string, string] => [c, 'i']),
  ...[...'óòôõöÓÒÔÕÖ'].map((c): [string, string] => [c, 'o']),
  ...[...'úùûüÚÙÛÜ'].map((c): [string, string] => [c, 'u']),
  ['ç', 'c'],
  ['Ç', 'c'],
];

/**
 * A coluna em minúsculas e sem acento, para comparar com `normalizarTexto()`. O SQLite não tem
 * `unaccent` e o `lower()` só trata letras sem acento. As letras vão no SQL (constantes), sem
 * parâmetros: o D1 aceita no máximo 100 por consulta.
 */
function semAcento(coluna: SQLWrapper): SQL {
  const trocas = ACENTOS.reduce(
    (expr, [de, para]) => `replace(${expr}, '${de}', '${para}')`,
    'lower(__coluna__)',
  );
  const [antes, depois] = trocas.split('__coluna__');
  return sql`${sql.raw(antes)}${coluna}${sql.raw(depois)}`;
}

/** `coluna like '%valor%'` com os curingas do texto escapados. */
function contem(coluna: SQLWrapper, valor: string): SQL {
  return sql`${coluna} like ${`%${escaparLike(valor)}%`} escape '\\'`;
}

const PERMISSOES_NOTAS: Permissao[] = ['consultar', 'lancarNfd', 'lancamentoManual'];
const PERMISSOES_FORNECEDORES: Permissao[] = ['consultar', 'cadastrarFornecedores'];

/**
 * Busca rápida (rodada 3a, tela 4): notas e fornecedores que o usuário pode consultar.
 * A chave lida do DANFE procura só a nota com essa chave.
 */
export async function buscar(db: Db, texto: string, permissoes: Permissao[], agora = Date.now()) {
  const termo = interpretarBusca(texto);
  const podeNotas = PERMISSOES_NOTAS.some((p) => permissoes.includes(p));
  const podeFornecedores = PERMISSOES_FORNECEDORES.some((p) => permissoes.includes(p));
  const vazio = { termo: termo.tipo, notas: [], fornecedores: [] };
  if (termo.tipo === 'vazio') return vazio;

  let condicaoNota: SQL | undefined;
  let condicaoFornecedor: SQL | undefined;
  let primeiroExato: SQL | undefined;

  if (termo.tipo === 'chave') {
    condicaoNota = eq(notas.chave, termo.chave);
  } else if (termo.tipo === 'numero') {
    const { digitos } = termo;
    condicaoNota = or(
      digitos.length <= 9 ? contem(sql`cast(${notas.numero} as text)`, digitos) : undefined,
      digitos.length >= 8 ? contem(notas.chave, digitos) : undefined,
      digitos.length >= 3 ? contem(fornecedores.cnpj, digitos) : undefined,
    );
    condicaoFornecedor = or(
      digitos.length >= 3 ? contem(fornecedores.cnpj, digitos) : undefined,
      eq(fornecedores.codigoHavan, digitos),
    );
    // A nota com o número exato vem antes das que só contêm os dígitos.
    primeiroExato =
      digitos.length <= 9 ? sql`(${notas.numero} = ${Number(digitos)}) desc` : undefined;
  } else {
    const palavras = termo.palavras.map(normalizarTexto);
    condicaoFornecedor = and(
      ...palavras.map((p) => contem(semAcento(fornecedores.razaoSocial), p)),
    );
    condicaoNota = condicaoFornecedor;
  }

  const [listaNotas, listaFornecedores] = await Promise.all([
    podeNotas && condicaoNota
      ? db
          .select({
            id: notas.id,
            numero: notas.numero,
            tipo: notas.tipo,
            status: notas.status,
            razaoSocial: fornecedores.razaoSocial,
            entrada: notas.criadoEm,
          })
          .from(notas)
          .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
          .where(and(condicaoNota, isNull(notas.excluidoEm)))
          .orderBy(
            ...(primeiroExato ? [primeiroExato] : []),
            // Pendentes primeiro: é o que a operação procura.
            sql`(${notas.status} = 'pendente') desc`,
            desc(notas.criadoEm),
            desc(notas.id),
          )
          .limit(LIMITE_NOTAS_BUSCA)
      : [],
    podeFornecedores && condicaoFornecedor
      ? db
          .select({
            id: fornecedores.id,
            razaoSocial: fornecedores.razaoSocial,
            cnpj: fornecedores.cnpj,
            notas: count(notas.id),
          })
          .from(fornecedores)
          .leftJoin(notas, and(eq(notas.fornecedorId, fornecedores.id), isNull(notas.excluidoEm)))
          .where(condicaoFornecedor)
          .groupBy(fornecedores.id)
          .orderBy(desc(fornecedores.ativo), asc(fornecedores.razaoSocial))
          .limit(LIMITE_FORNECEDORES_BUSCA)
      : [],
  ]);

  return {
    termo: termo.tipo,
    notas: listaNotas.map(({ entrada, ...nota }) => ({
      ...nota,
      dias: Math.max(0, Math.floor((agora - entrada.getTime()) / DIA)),
    })),
    fornecedores: listaFornecedores,
  };
}
