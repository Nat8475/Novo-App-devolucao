import { and, desc, eq, inArray, isNotNull, isNull, lte, sql, type SQL } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import {
  diasParaApagar,
  notaPodeSerExcluida,
  transferenciaPodeSerExcluida,
  type TipoLixeira,
} from '@/shared/lixeira';
import { codigoTransferencia } from '@/shared/transferencias';
import type { UsuarioLogado } from '../auth/sessoes';
import { registrarAuditoria, type RegistroAuditoria } from '../db/auditoria';
import { naLista, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  arquivos,
  comentarios,
  comprovantes,
  conferencias,
  conferenciasLeituras,
  confirmacoesFilial,
  emails,
  emailsNotas,
  fornecedores,
  linksFilial,
  notas,
  transferencias,
  transferenciasNotas,
  usuarios,
} from '../db/schema';

/**
 * Lixeira (requisitos §14; rodada 4): excluir (com motivo), listar, restaurar e apagar de vez.
 * Excluir só marca `excluido_em`; as consultas das telas escondem o que está marcado. Restaurar
 * limpa a marca, e tudo o que estava ligado (fotos, e-mails, histórico) volta junto.
 */

export type Autor = Pick<UsuarioLogado, 'id' | 'email' | 'nome'>;

type Comando = BatchItem<'sqlite'>;

type Resultado<T = object> =
  ({ ok: true } & T) | { ok: false; status: 400 | 403 | 404 | 409; erro: string };

/** Máximo de itens lidos por tipo na tela (a lixeira esvazia sozinha depois do prazo). */
const LIMITE_LISTA = 500;

function quem(autor: Autor | null, ip: string | null): Omit<RegistroAuditoria, 'acao'> {
  return {
    usuarioId: autor?.id ?? null,
    usuarioEmail: autor?.email ?? null,
    usuarioNome: autor ? autor.nome : 'Tarefa agendada',
    ip,
  };
}

const numeroNota = (n: number) => n.toLocaleString('pt-BR');
const nomeUsuario = sql<string>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`;

/** "confirmar placa…" (trecho curto do comentário). */
function trecho(texto: string, tamanho = 40) {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  return limpo.length > tamanho ? `${limpo.slice(0, tamanho - 1)}…` : limpo;
}

// ---------------------------------------------------------------------------------------------
// Listar

export type ItemLixeira = {
  tipo: TipoLixeira;
  id: number;
  /** Rótulo do tipo na tabela (NFD, Foto, Comunicado, Transferência, Comentário). */
  rotulo: string;
  descricao: string;
  motivo: string;
  excluidoPor: string;
  excluidoEm: number;
  diasParaApagar: number;
};

/** O que está na lixeira, do excluído por último ao mais antigo, com o "apaga em N dias". */
export async function listarLixeira(db: Db, agora = Date.now()) {
  const { lixeira: prazo } = await lerConfiguracao(db, 'retencao');
  const [listaNotas, listaArquivos, listaTransferencias, listaComentarios] = await Promise.all([
    db
      .select({
        id: notas.id,
        numero: notas.numero,
        tipo: notas.tipo,
        razaoSocial: fornecedores.razaoSocial,
        motivo: notas.motivoExclusao,
        excluidoEm: notas.excluidoEm,
        por: nomeUsuario,
      })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .leftJoin(usuarios, eq(usuarios.id, notas.excluidoPor))
      .where(isNotNull(notas.excluidoEm))
      .orderBy(desc(notas.excluidoEm))
      .limit(LIMITE_LISTA),
    db
      .select({
        id: arquivos.id,
        categoria: arquivos.categoria,
        nome: arquivos.nome,
        numero: notas.numero,
        motivo: arquivos.motivoExclusao,
        excluidoEm: arquivos.excluidoEm,
        por: nomeUsuario,
      })
      .from(arquivos)
      .leftJoin(notas, eq(notas.id, arquivos.notaId))
      .leftJoin(usuarios, eq(usuarios.id, arquivos.excluidoPor))
      .where(isNotNull(arquivos.excluidoEm))
      .orderBy(desc(arquivos.excluidoEm))
      .limit(LIMITE_LISTA),
    db
      .select({
        id: transferencias.id,
        razaoSocial: fornecedores.razaoSocial,
        motivo: transferencias.motivoExclusao,
        excluidoEm: transferencias.excluidoEm,
        por: nomeUsuario,
      })
      .from(transferencias)
      .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
      .leftJoin(usuarios, eq(usuarios.id, transferencias.excluidoPor))
      .where(isNotNull(transferencias.excluidoEm))
      .orderBy(desc(transferencias.excluidoEm))
      .limit(LIMITE_LISTA),
    db
      .select({
        id: comentarios.id,
        entidade: comentarios.entidade,
        entidadeId: comentarios.entidadeId,
        texto: comentarios.texto,
        numero: notas.numero,
        motivo: comentarios.motivoExclusao,
        excluidoEm: comentarios.excluidoEm,
        por: nomeUsuario,
      })
      .from(comentarios)
      .leftJoin(notas, and(eq(comentarios.entidade, 'nota'), eq(notas.id, comentarios.entidadeId)))
      .leftJoin(usuarios, eq(usuarios.id, comentarios.excluidoPor))
      .where(isNotNull(comentarios.excluidoEm))
      .orderBy(desc(comentarios.excluidoEm))
      .limit(LIMITE_LISTA),
  ]);

  const item = (
    tipo: TipoLixeira,
    id: number,
    rotulo: string,
    descricao: string,
    linha: { motivo: string; excluidoEm: Date | null; por: string | null },
  ): ItemLixeira => {
    const excluidoEm = linha.excluidoEm!.getTime();
    return {
      tipo,
      id,
      rotulo,
      descricao,
      motivo: linha.motivo,
      excluidoPor: linha.por ?? '',
      excluidoEm,
      diasParaApagar: diasParaApagar(excluidoEm, prazo, agora),
    };
  };

  const itens: ItemLixeira[] = [
    ...listaNotas.map((n) =>
      item(
        'nota',
        n.id,
        'NFD',
        `${numeroNota(n.numero)} · ${ROTULOS_TIPO_NOTA[n.tipo]} · ${n.razaoSocial}`,
        n,
      ),
    ),
    ...listaArquivos.map((a) =>
      item(
        'arquivo',
        a.id,
        a.categoria === 'foto' ? 'Foto' : 'Comunicado',
        `${a.numero != null ? `NFD ${numeroNota(a.numero)} · ` : ''}${a.nome}`,
        a,
      ),
    ),
    ...listaTransferencias.map((t) =>
      item(
        'transferencia',
        t.id,
        'Transferência',
        `${codigoTransferencia(t.id)} · ${t.razaoSocial}`,
        t,
      ),
    ),
    ...listaComentarios.map((c) =>
      item(
        'comentario',
        c.id,
        'Comentário',
        `${
          c.entidade === 'transferencia'
            ? codigoTransferencia(c.entidadeId)
            : `NFD ${c.numero != null ? numeroNota(c.numero) : c.entidadeId}`
        } · “${trecho(c.texto)}”`,
        c,
      ),
    ),
  ].sort((a, b) => b.excluidoEm - a.excluidoEm);

  const contar = (tipo: TipoLixeira) => itens.filter((i) => i.tipo === tipo).length;
  return {
    prazo,
    itens,
    contadores: {
      tudo: itens.length,
      nfds: contar('nota'),
      transferencias: contar('transferencia'),
      arquivos: contar('arquivo'),
      comentarios: contar('comentario'),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Excluir

/** Manda notas para a lixeira (pendentes ou arquivadas), com motivo. */
export async function excluirNotas(
  db: Db,
  ids: number[],
  motivo: string,
  autor: Autor,
  ip: string | null,
): Promise<Resultado<{ excluidas: number }>> {
  const unicos = [...new Set(ids)];
  const encontradas = await db
    .select({ id: notas.id, numero: notas.numero, status: notas.status })
    .from(notas)
    .where(and(inArray(notas.id, unicos), isNull(notas.excluidoEm)))
    .all();
  if (encontradas.length !== unicos.length) {
    return { ok: false, status: 404, erro: 'Uma das notas não foi encontrada ou já foi excluída.' };
  }
  const bloqueadas = encontradas.filter((n) => !notaPodeSerExcluida(n.status));
  if (bloqueadas.length) {
    const lista = bloqueadas.map((n) => numeroNota(n.numero)).join(', ');
    return {
      ok: false,
      status: 409,
      erro:
        bloqueadas.length === 1
          ? `A nota ${lista} não pode ser excluída: só notas pendentes ou arquivadas vão para a lixeira.`
          : `As notas ${lista} não podem ser excluídas: só notas pendentes ou arquivadas vão para a lixeira.`,
    };
  }
  const agora = new Date();
  await db.batch([
    db
      .update(notas)
      .set({ excluidoEm: agora, excluidoPor: autor.id, motivoExclusao: motivo })
      .where(inArray(notas.id, unicos)),
    ...unicos.map((id) =>
      registrarAuditoria(db, {
        ...quem(autor, ip),
        acao: 'nota.excluida',
        entidade: 'nota',
        entidadeId: String(id),
        depois: { motivo, detalhe: `motivo: ${motivo}` },
      }),
    ),
  ]);
  return { ok: true, excluidas: unicos.length };
}

/**
 * Manda uma transferência para a lixeira. Em transferência, as notas dela voltam para Pendente
 * (como no cancelamento); concluída não pode.
 */
export async function excluirTransferencia(
  db: Db,
  id: number,
  motivo: string,
  autor: Autor,
  ip: string | null,
): Promise<Resultado> {
  const t = await db
    .select({ id: transferencias.id, status: transferencias.status })
    .from(transferencias)
    .where(and(eq(transferencias.id, id), isNull(transferencias.excluidoEm)))
    .get();
  if (!t) return { ok: false, status: 404, erro: 'Transferência não encontrada.' };
  if (!transferenciaPodeSerExcluida(t.status)) {
    return {
      ok: false,
      status: 409,
      erro: 'Transferência concluída não pode ser excluída: a entrega e os comprovantes ficam guardados.',
    };
  }
  const codigo = codigoTransferencia(id);
  const agora = new Date();
  const notasEmTransferencia =
    t.status === 'em-transferencia'
      ? await db
          .select({ id: notas.id })
          .from(transferenciasNotas)
          .innerJoin(notas, eq(notas.id, transferenciasNotas.notaId))
          .where(
            and(eq(transferenciasNotas.transferenciaId, id), eq(notas.status, 'em-transferencia')),
          )
          .all()
      : [];
  const idsNotas = notasEmTransferencia.map((n) => n.id);
  await db.batch([
    db
      .update(transferencias)
      .set({ excluidoEm: agora, excluidoPor: autor.id, motivoExclusao: motivo })
      .where(eq(transferencias.id, id)),
    registrarAuditoria(db, {
      ...quem(autor, ip),
      acao: 'transferencia.excluida',
      entidade: 'transferencia',
      entidadeId: String(id),
      depois: { motivo, detalhe: `motivo: ${motivo}` },
    }),
    ...(idsNotas.length
      ? [
          db
            .update(notas)
            .set({ status: 'pendente', atualizadoEm: agora })
            .where(naLista(notas.id, idsNotas)),
          ...idsNotas.map((notaId) =>
            registrarAuditoria(db, {
              ...quem(autor, ip),
              acao: 'nota.transferencia-excluida',
              entidade: 'nota',
              entidadeId: String(notaId),
              depois: { detalhe: `${codigo} foi para a lixeira; a nota voltou para Pendente` },
            }),
          ),
        ]
      : []),
  ]);
  return { ok: true };
}

/** Manda uma foto ou um comunicado de uma nota para a lixeira (fica no histórico da nota). */
export async function excluirArquivo(
  db: Db,
  id: number,
  motivo: string,
  autor: Autor,
  ip: string | null,
): Promise<Resultado> {
  const a = await db
    .select({
      id: arquivos.id,
      notaId: arquivos.notaId,
      nome: arquivos.nome,
      categoria: arquivos.categoria,
    })
    .from(arquivos)
    .innerJoin(notas, eq(notas.id, arquivos.notaId))
    .where(and(eq(arquivos.id, id), isNull(arquivos.excluidoEm), isNull(notas.excluidoEm)))
    .get();
  if (!a) return { ok: false, status: 404, erro: 'Arquivo não encontrado.' };
  await db.batch([
    db
      .update(arquivos)
      .set({ excluidoEm: new Date(), excluidoPor: autor.id, motivoExclusao: motivo })
      .where(eq(arquivos.id, id)),
    registrarAuditoria(db, {
      ...quem(autor, ip),
      acao: 'nota.arquivo-excluido',
      entidade: 'nota',
      entidadeId: String(a.notaId),
      depois: {
        arquivoId: id,
        motivo,
        detalhe: `${a.categoria === 'foto' ? 'foto' : 'comunicado'} ${a.nome} · motivo: ${motivo}`,
      },
    }),
  ]);
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------
// Restaurar

/** Restaura itens da lixeira. Para no primeiro que não pode voltar (nada muda nesse caso). */
export async function restaurarItens(
  db: Db,
  itens: { tipo: TipoLixeira; id: number }[],
  autor: Autor,
  ip: string | null,
): Promise<Resultado<{ restaurados: number }>> {
  const ids = (tipo: TipoLixeira) => [
    ...new Set(itens.filter((i) => i.tipo === tipo).map((i) => i.id)),
  ];
  const idsNotas = ids('nota');
  const idsArquivos = ids('arquivo');
  const idsTransferencias = ids('transferencia');
  const idsComentarios = ids('comentario');
  const comandos: Comando[] = [];
  const registro = (acao: string, entidade: string, entidadeId: number, detalhe?: string) =>
    registrarAuditoria(db, {
      ...quem(autor, ip),
      acao,
      entidade,
      entidadeId: String(entidadeId),
      depois: detalhe ? { detalhe } : null,
    });
  const limpar = { excluidoEm: null, excluidoPor: null, motivoExclusao: '' };
  const naoEncontrado = {
    ok: false as const,
    status: 404 as const,
    erro: 'Um dos itens não está mais na lixeira. Atualize a lista.',
  };

  if (idsNotas.length) {
    const achadas = await db
      .select({ id: notas.id })
      .from(notas)
      .where(and(inArray(notas.id, idsNotas), isNotNull(notas.excluidoEm)))
      .all();
    if (achadas.length !== idsNotas.length) return naoEncontrado;
    comandos.push(db.update(notas).set(limpar).where(inArray(notas.id, idsNotas)));
    for (const id of idsNotas) comandos.push(registro('nota.restaurada', 'nota', id));
  }

  if (idsArquivos.length) {
    const achados = await db
      .select({ id: arquivos.id, notaId: arquivos.notaId, nome: arquivos.nome })
      .from(arquivos)
      .where(and(inArray(arquivos.id, idsArquivos), isNotNull(arquivos.excluidoEm)))
      .all();
    if (achados.length !== idsArquivos.length) return naoEncontrado;
    comandos.push(db.update(arquivos).set(limpar).where(inArray(arquivos.id, idsArquivos)));
    for (const a of achados) {
      if (a.notaId) comandos.push(registro('nota.arquivo-restaurado', 'nota', a.notaId, a.nome));
    }
  }

  if (idsTransferencias.length) {
    const achadas = await db
      .select({ id: transferencias.id, status: transferencias.status })
      .from(transferencias)
      .where(
        and(inArray(transferencias.id, idsTransferencias), isNotNull(transferencias.excluidoEm)),
      )
      .all();
    if (achadas.length !== idsTransferencias.length) return naoEncontrado;
    const agora = new Date();
    for (const t of achadas) {
      comandos.push(db.update(transferencias).set(limpar).where(eq(transferencias.id, t.id)));
      comandos.push(registro('transferencia.restaurada', 'transferencia', t.id));
      if (t.status !== 'em-transferencia') continue;
      // Em transferência: as notas, que voltaram para Pendente, voltam para a transferência.
      const ligadas = await db
        .select({
          id: notas.id,
          numero: notas.numero,
          status: notas.status,
          excluidoEm: notas.excluidoEm,
          emOutra: sql<number>`exists(
            select 1 from ${transferenciasNotas} tn
            join ${transferencias} t2 on t2.id = tn.transferencia_id
            where tn.nota_id = ${notas.id} and t2.id <> ${t.id}
              and t2.status = 'em-transferencia' and t2.excluido_em is null)`,
        })
        .from(transferenciasNotas)
        .innerJoin(notas, eq(notas.id, transferenciasNotas.notaId))
        .where(eq(transferenciasNotas.transferenciaId, t.id))
        .all();
      const presa = ligadas.find((n) => n.status !== 'pendente' || n.excluidoEm || n.emOutra);
      if (presa) {
        return {
          ok: false,
          status: 409,
          erro: `${codigoTransferencia(t.id)} não pode voltar: a nota ${numeroNota(presa.numero)} já não está pendente (ou está na lixeira ou em outra transferência).`,
        };
      }
      if (ligadas.length) {
        comandos.push(
          db
            .update(notas)
            .set({ status: 'em-transferencia', atualizadoEm: agora })
            .where(
              naLista(
                notas.id,
                ligadas.map((n) => n.id),
              ),
            ),
        );
        for (const n of ligadas) {
          comandos.push(
            registro(
              'nota.transferencia-restaurada',
              'nota',
              n.id,
              `${codigoTransferencia(t.id)} voltou da lixeira; a nota voltou para Em Transferência`,
            ),
          );
        }
      }
    }
  }

  if (idsComentarios.length) {
    const achados = await db
      .select({ id: comentarios.id })
      .from(comentarios)
      .where(and(inArray(comentarios.id, idsComentarios), isNotNull(comentarios.excluidoEm)))
      .all();
    if (achados.length !== idsComentarios.length) return naoEncontrado;
    comandos.push(
      db.update(comentarios).set(limpar).where(inArray(comentarios.id, idsComentarios)),
    );
    for (const id of idsComentarios)
      comandos.push(registro('comentario.restaurado', 'comentario', id));
  }

  if (!comandos.length) return { ok: true, restaurados: 0 };
  await db.batch(comandos as [Comando, ...Comando[]]);
  return {
    ok: true,
    restaurados:
      idsNotas.length + idsArquivos.length + idsTransferencias.length + idsComentarios.length,
  };
}

// ---------------------------------------------------------------------------------------------
// Apagar de vez

/** Itens da lixeira de um tipo, até `limite`, excluídos até `ate` (sem `ate`, todos). */
async function idsNaLixeira(db: Db, tipo: TipoLixeira, limite: number, ate?: Date) {
  const tabela = {
    nota: notas,
    arquivo: arquivos,
    transferencia: transferencias,
    comentario: comentarios,
  }[tipo];
  const condicao: SQL | undefined = ate
    ? and(isNotNull(tabela.excluidoEm), lte(tabela.excluidoEm, ate))
    : isNotNull(tabela.excluidoEm);
  const linhas = await db
    .select({ id: tabela.id })
    .from(tabela)
    .where(condicao)
    .orderBy(tabela.excluidoEm)
    .limit(limite)
    .all();
  return linhas.map((l) => l.id);
}

/** Quantos itens estão na lixeira desde antes de `ate` (sem `ate`, todos). */
export async function contarNaLixeira(db: Db, ate?: Date) {
  const contar = async (
    tabela: typeof notas | typeof arquivos | typeof transferencias | typeof comentarios,
  ) => {
    const linha = await db
      .select({ n: sql<number>`count(*)` })
      .from(tabela)
      .where(
        ate
          ? and(isNotNull(tabela.excluidoEm), lte(tabela.excluidoEm, ate))
          : isNotNull(tabela.excluidoEm),
      )
      .get();
    return Number(linha?.n ?? 0);
  };
  const totais = await Promise.all([notas, arquivos, transferencias, comentarios].map(contar));
  return totais.reduce((s, n) => s + n, 0);
}

/**
 * Apaga de vez (banco e R2) os itens da lixeira, até `limite` de cada tipo, com as dependências.
 * Apaga primeiro do R2: se o banco falhar, a próxima vez tenta de novo (apagar no R2 é idempotente).
 * `origem` vai para a auditoria ("prazo" na limpeza diária, "esvaziada" pela tela).
 */
export async function apagarDaLixeira(
  db: Db,
  bucket: R2Bucket,
  opcoes: { limite: number; ate?: Date; autor: Autor | null; ip?: string | null; origem: string },
): Promise<number> {
  const { limite, ate, autor, origem } = opcoes;
  const ip = opcoes.ip ?? null;
  const [idsNotas, idsTransferencias, idsArquivos, idsComentarios] = await Promise.all([
    idsNaLixeira(db, 'nota', limite, ate),
    idsNaLixeira(db, 'transferencia', limite, ate),
    idsNaLixeira(db, 'arquivo', limite, ate),
    idsNaLixeira(db, 'comentario', limite, ate),
  ]);
  const total =
    idsNotas.length + idsTransferencias.length + idsArquivos.length + idsComentarios.length;
  if (!total) return 0;

  // Objetos do R2: arquivos excluídos, todos os arquivos das notas e os comprovantes.
  const [objetosArquivos, objetosComprovantes, conferenciasIds] = await Promise.all([
    idsArquivos.length || idsNotas.length
      ? db
          .select({ chaveR2: arquivos.chaveR2 })
          .from(arquivos)
          .where(
            sqlOu(
              idsArquivos.length ? inArray(arquivos.id, idsArquivos) : undefined,
              idsNotas.length ? inArray(arquivos.notaId, idsNotas) : undefined,
            ),
          )
          .all()
      : [],
    idsTransferencias.length
      ? db
          .select({ chaveR2: comprovantes.chaveR2 })
          .from(comprovantes)
          .where(inArray(comprovantes.transferenciaId, idsTransferencias))
          .all()
      : [],
    idsTransferencias.length
      ? db
          .select({ id: conferencias.id })
          .from(conferencias)
          .where(inArray(conferencias.transferenciaId, idsTransferencias))
          .all()
      : [],
  ]);
  const chaves = [...objetosArquivos, ...objetosComprovantes].map((o) => o.chaveR2);
  for (let i = 0; i < chaves.length; i += 1000) await bucket.delete(chaves.slice(i, i + 1000));

  const comandos: Comando[] = [];
  if (idsComentarios.length) {
    comandos.push(db.delete(comentarios).where(inArray(comentarios.id, idsComentarios)));
  }
  if (idsArquivos.length) {
    comandos.push(db.delete(arquivos).where(inArray(arquivos.id, idsArquivos)));
  }
  if (idsTransferencias.length) {
    const idsConf = conferenciasIds.map((c) => c.id);
    comandos.push(
      db.delete(comprovantes).where(inArray(comprovantes.transferenciaId, idsTransferencias)),
      ...(idsConf.length
        ? [
            db
              .delete(conferenciasLeituras)
              .where(inArray(conferenciasLeituras.conferenciaId, idsConf)),
            db.delete(conferencias).where(inArray(conferencias.id, idsConf)),
          ]
        : []),
      db
        .update(emails)
        .set({ transferenciaId: null })
        .where(inArray(emails.transferenciaId, idsTransferencias)),
      db
        .delete(comentarios)
        .where(
          and(
            eq(comentarios.entidade, 'transferencia'),
            inArray(comentarios.entidadeId, idsTransferencias),
          ),
        ),
      db
        .delete(confirmacoesFilial)
        .where(inArray(confirmacoesFilial.transferenciaId, idsTransferencias)),
      db.delete(linksFilial).where(inArray(linksFilial.transferenciaId, idsTransferencias)),
      db
        .delete(transferenciasNotas)
        .where(inArray(transferenciasNotas.transferenciaId, idsTransferencias)),
      db.delete(transferencias).where(inArray(transferencias.id, idsTransferencias)),
    );
  }
  if (idsNotas.length) {
    comandos.push(
      db.delete(arquivos).where(inArray(arquivos.notaId, idsNotas)),
      db.delete(emailsNotas).where(inArray(emailsNotas.notaId, idsNotas)),
      db.delete(transferenciasNotas).where(inArray(transferenciasNotas.notaId, idsNotas)),
      db
        .update(conferenciasLeituras)
        .set({ notaId: null })
        .where(inArray(conferenciasLeituras.notaId, idsNotas)),
      db
        .delete(comentarios)
        .where(and(eq(comentarios.entidade, 'nota'), inArray(comentarios.entidadeId, idsNotas))),
      db.delete(notas).where(inArray(notas.id, idsNotas)),
    );
  }
  const apagados: [TipoLixeira, number[]][] = [
    ['nota', idsNotas],
    ['transferencia', idsTransferencias],
    ['arquivo', idsArquivos],
    ['comentario', idsComentarios],
  ];
  // Um registro por tipo, com os ids (o D1 limita os parâmetros de cada comando).
  for (const [tipo, ids] of apagados) {
    if (!ids.length) continue;
    comandos.push(
      registrarAuditoria(db, {
        ...quem(autor, ip),
        acao: 'lixeira.apagado',
        entidade: tipo,
        depois: { origem, ids },
      }),
    );
  }
  await db.batch(comandos as [Comando, ...Comando[]]);
  return total;
}

function sqlOu(...condicoes: (SQL | undefined)[]) {
  const validas = condicoes.filter((c): c is SQL => Boolean(c));
  return validas.length === 1
    ? validas[0]
    : sql.join(
        validas.map((c) => sql`(${c})`),
        sql` or `,
      );
}
