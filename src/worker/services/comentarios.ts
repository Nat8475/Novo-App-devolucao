import { and, asc, eq, inArray, isNull, like, or, sql } from 'drizzle-orm';
import { mencoesNoTexto, type EntidadeComentario } from '@/shared/comentarios';
import type { Permissao } from '@/shared/permissoes';
import type { UsuarioLogado } from '../auth/sessoes';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { comentarios, notas, transferencias, usuarios } from '../db/schema';

/**
 * Comentários com menção (@usuário) nas notas e nas transferências (requisitos §14). As menções
 * ficam guardadas em `mencoes`; o aviso na central de notificações é da Fase 3.
 */

type Autor = Pick<UsuarioLogado, 'id' | 'email' | 'nome' | 'permissoes'>;

/** Quem vê (e comenta) cada tipo de registro. */
export const PERMISSOES_COMENTARIO: Record<EntidadeComentario, readonly Permissao[]> = {
  nota: ['consultar', 'lancarNfd', 'lancamentoManual'],
  transferencia: ['consultar', 'gerenciarTransferencias', 'registrarEntrega', 'conferencia'],
};

export function podeComentar(permissoes: readonly Permissao[], entidade: EntidadeComentario) {
  return PERMISSOES_COMENTARIO[entidade].some((p) => permissoes.includes(p));
}

const nomeUsuario = sql<string>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`;

/** A nota ou a transferência existe e não está na lixeira. */
export async function registroExiste(db: Db, entidade: EntidadeComentario, id: number) {
  const linha =
    entidade === 'nota'
      ? await db
          .select({ id: notas.id })
          .from(notas)
          .where(and(eq(notas.id, id), isNull(notas.excluidoEm)))
          .get()
      : await db
          .select({ id: transferencias.id })
          .from(transferencias)
          .where(and(eq(transferencias.id, id), isNull(transferencias.excluidoEm)))
          .get();
  return Boolean(linha);
}

/** Comentários do registro, do mais antigo ao mais novo, com os nomes mencionados. */
export async function listarComentarios(
  db: Db,
  entidade: EntidadeComentario,
  id: number,
  usuarioId: number,
) {
  const linhas = await db
    .select({
      id: comentarios.id,
      texto: comentarios.texto,
      mencoes: comentarios.mencoes,
      autorId: comentarios.autorId,
      autor: nomeUsuario,
      fotoUrl: usuarios.fotoUrl,
      criadoEm: comentarios.criadoEm,
      editadoEm: comentarios.editadoEm,
    })
    .from(comentarios)
    .innerJoin(usuarios, eq(usuarios.id, comentarios.autorId))
    .where(
      and(
        eq(comentarios.entidade, entidade),
        eq(comentarios.entidadeId, id),
        isNull(comentarios.excluidoEm),
      ),
    )
    .orderBy(asc(comentarios.criadoEm), asc(comentarios.id))
    .all();
  const idsMencionados = [...new Set(linhas.flatMap((l) => l.mencoes))];
  const mencionados = idsMencionados.length
    ? await db
        .select({ id: usuarios.id, nome: nomeUsuario })
        .from(usuarios)
        .where(inArray(usuarios.id, idsMencionados.slice(0, 90)))
        .all()
    : [];
  const nomePorId = new Map(mencionados.map((m) => [m.id, m.nome]));
  return linhas.map((l) => ({
    id: l.id,
    texto: l.texto,
    autor: l.autor,
    fotoUrl: l.fotoUrl,
    meu: l.autorId === usuarioId,
    criadoEm: l.criadoEm.getTime(),
    editadoEm: l.editadoEm?.getTime() ?? null,
    mencionados: l.mencoes.flatMap((m) => {
      const nome = nomePorId.get(m);
      return nome ? [{ id: m, nome }] : [];
    }),
  }));
}

/** Sugestão do @: usuários ativos pelo começo do nome, de uma palavra do nome ou do e-mail. */
export async function sugerirUsuarios(db: Db, termo: string) {
  const t = termo.trim().toLowerCase().replace(/[%_]/g, '');
  return db
    .select({
      id: usuarios.id,
      nome: nomeUsuario,
      email: usuarios.email,
      fotoUrl: usuarios.fotoUrl,
    })
    .from(usuarios)
    .where(
      and(
        eq(usuarios.ativo, true),
        t
          ? or(
              like(sql`lower(${usuarios.nome})`, `${t}%`),
              like(sql`lower(${usuarios.nome})`, `% ${t}%`),
              like(usuarios.email, `${t}%`),
            )
          : undefined,
      ),
    )
    .orderBy(asc(nomeUsuario))
    .limit(8)
    .all();
}

/** Das pessoas escolhidas no @, as ativas que continuam mencionadas no texto. */
async function mencoesValidas(db: Db, texto: string, ids: number[]) {
  const unicos = [...new Set(ids)];
  if (!unicos.length) return [];
  const pessoas = await db
    .select({ id: usuarios.id, nome: nomeUsuario })
    .from(usuarios)
    .where(and(inArray(usuarios.id, unicos), eq(usuarios.ativo, true)))
    .all();
  return mencoesNoTexto(texto, pessoas);
}

function trecho(texto: string, tamanho = 120) {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  return limpo.length > tamanho ? `${limpo.slice(0, tamanho - 1)}…` : limpo;
}

/**
 * Cria o comentário. Na transferência, vai também para a linha do tempo ('comentario.criado').
 */
export async function criarComentario(
  db: Db,
  dados: { entidade: EntidadeComentario; id: number; texto: string; mencoes: number[] },
  autor: Autor,
  ip: string | null,
) {
  const mencoes = await mencoesValidas(db, dados.texto, dados.mencoes);
  const criado = await db
    .insert(comentarios)
    .values({
      entidade: dados.entidade,
      entidadeId: dados.id,
      texto: dados.texto,
      mencoes,
      autorId: autor.id,
    })
    .returning({ id: comentarios.id })
    .get();
  if (dados.entidade === 'transferencia') {
    await registrarAuditoria(db, {
      usuarioId: autor.id,
      usuarioEmail: autor.email,
      usuarioNome: autor.nome,
      acao: 'comentario.criado',
      entidade: 'transferencia',
      entidadeId: String(dados.id),
      depois: { comentarioId: criado.id, mencoes, detalhe: `“${trecho(dados.texto)}”` },
      ip,
    });
  }
  return { id: criado.id, mencoes };
}

/** Comentário do próprio autor, fora da lixeira (para editar ou excluir). */
export async function comentarioDoAutor(db: Db, id: number, autorId: number) {
  return db
    .select({
      id: comentarios.id,
      entidade: comentarios.entidade,
      entidadeId: comentarios.entidadeId,
    })
    .from(comentarios)
    .where(
      and(eq(comentarios.id, id), eq(comentarios.autorId, autorId), isNull(comentarios.excluidoEm)),
    )
    .get();
}

export async function editarComentario(
  db: Db,
  id: number,
  dados: { texto: string; mencoes: number[] },
) {
  const mencoes = await mencoesValidas(db, dados.texto, dados.mencoes);
  await db
    .update(comentarios)
    .set({ texto: dados.texto, mencoes, editadoEm: new Date() })
    .where(eq(comentarios.id, id));
  return { mencoes };
}

/** O autor manda o próprio comentário para a lixeira (quem tem a permissão pode restaurar). */
export async function excluirComentario(db: Db, id: number, autor: Autor, ip: string | null) {
  await db.batch([
    db
      .update(comentarios)
      .set({ excluidoEm: new Date(), excluidoPor: autor.id, motivoExclusao: '' })
      .where(eq(comentarios.id, id)),
    registrarAuditoria(db, {
      usuarioId: autor.id,
      usuarioEmail: autor.email,
      usuarioNome: autor.nome,
      acao: 'comentario.excluido',
      entidade: 'comentario',
      entidadeId: String(id),
      ip,
    }),
  ]);
}
