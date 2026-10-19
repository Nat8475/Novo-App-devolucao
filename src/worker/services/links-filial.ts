import { and, asc, count, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import {
  diasParaExpirar,
  estadoDoLink,
  expiracaoDoLink,
  MAXIMO_CONFIRMACOES_POR_LINK,
  type EstadoLink,
} from '@/shared/filial';
import {
  codigoTransferencia,
  diaCurto,
  diaParaMs,
  msParaDia,
  type DadosEntrega,
  type SituacaoConfirmacao,
} from '@/shared/transferencias';
import type { Configuracao } from '@/shared/configuracoes';
import { hashToken, gerarToken } from '../auth/token';
import type { UsuarioLogado } from '../auth/sessoes';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  comprovantes,
  confirmacoesFilial,
  filiais,
  fornecedores,
  linksFilial,
  notas,
  transferencias,
  transferenciasNotas,
  usuarios,
} from '../db/schema';
import {
  registrarEntrega,
  type Autor,
  type ComprovanteNovo,
  type Resultado,
} from './transferencias';

const falha = (status: 400 | 404 | 409 | 422, erro: string) => ({
  ok: false as const,
  status,
  erro,
});

/** Intervalo mínimo entre dois registros de "Link da filial aberto" na linha do tempo. */
const INTERVALO_ABERTURA = 60 * 60 * 1000;

async function autorDoUsuario(db: Db, usuarioId: number, ip: string | null = null): Promise<Autor> {
  const u = await db
    .select({ email: usuarios.email, nome: usuarios.nome })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    .get();
  return { usuarioId, usuarioEmail: u?.email ?? null, usuarioNome: u?.nome ?? null, ip };
}

/** Revoga os links ainda não revogados da transferência (um ativo por transferência). */
function revogarAtivos(db: Db, transferenciaId: number, usuarioId: number, momento: Date) {
  return db
    .update(linksFilial)
    .set({ revogadoEm: momento, revogadoPor: usuarioId })
    .where(and(eq(linksFilial.transferenciaId, transferenciaId), isNull(linksFilial.revogadoEm)));
}

/**
 * Cria o link exclusivo da transferência para a filial (requisitos §9.4) e devolve o endereço
 * completo, ou null quando a confirmação pela filial está desligada no Admin. Só o hash do token
 * fica no banco: o endereço só existe nesta resposta (e no e-mail). Revoga o link anterior.
 */
export async function criarLinkFilial(
  db: Db,
  dados: { transferenciaId: number; usuarioId: number; origem: string },
  agora = Date.now(),
): Promise<{ url: string; expiraEm: number } | null> {
  const config = await lerConfiguracao(db, 'confirmacaoFilial');
  if (!config.ligado) return null;
  const token = gerarToken();
  const expiraEm = expiracaoDoLink(agora, config.expiraDias);
  const momento = new Date(agora);
  const autor = await autorDoUsuario(db, dados.usuarioId);
  await db.batch([
    revogarAtivos(db, dados.transferenciaId, dados.usuarioId, momento),
    db.insert(linksFilial).values({
      transferenciaId: dados.transferenciaId,
      tokenHash: await hashToken(token),
      expiraEm: new Date(expiraEm),
      criadoPor: dados.usuarioId,
      criadoEm: momento,
    }),
    registrarAuditoria(db, {
      ...autor,
      acao: 'link-filial.criado',
      entidade: 'transferencia',
      entidadeId: String(dados.transferenciaId),
      depois: {
        expiraEm,
        detalhe: `válido até ${diaCurto(msParaDia(expiraEm))}`,
      },
    }),
  ]);
  return { url: `${dados.origem.replace(/\/+$/, '')}/f/${token}`, expiraEm };
}

// --- Página da filial (sem login) -----------------------------------------------------------

export async function linkDoToken(db: Db, token: string) {
  return db
    .select({
      id: linksFilial.id,
      transferenciaId: linksFilial.transferenciaId,
      expiraEm: linksFilial.expiraEm,
      revogadoEm: linksFilial.revogadoEm,
      abertoEm: linksFilial.abertoEm,
      status: transferencias.status,
      excluidoEm: transferencias.excluidoEm,
    })
    .from(linksFilial)
    .innerJoin(transferencias, eq(transferencias.id, linksFilial.transferenciaId))
    .where(eq(linksFilial.tokenHash, await hashToken(token)))
    .get();
}

async function ultimaConfirmacao(db: Db, transferenciaId: number) {
  return db
    .select()
    .from(confirmacoesFilial)
    .where(eq(confirmacoesFilial.transferenciaId, transferenciaId))
    .orderBy(desc(confirmacoesFilial.id))
    .get();
}

/** Autor da auditoria quando quem age é a filial (sem usuário). */
function autorFilial(filial: { codigo: string; nome: string } | null, ip: string | null): Autor {
  return {
    usuarioId: null,
    usuarioEmail: null,
    usuarioNome: filial ? `${filial.codigo} · ${filial.nome} (link)` : 'Filial (link)',
    ip,
  };
}

async function filialDaTransferencia(db: Db, transferenciaId: number) {
  return (
    (await db
      .select({ codigo: filiais.codigo, nome: filiais.nome, cidade: filiais.cidade })
      .from(transferencias)
      .innerJoin(filiais, eq(filiais.id, transferencias.filialId))
      .where(eq(transferencias.id, transferenciaId))
      .get()) ?? null
  );
}

export type PaginaFilialDados = {
  estado: EstadoLink;
  /** Validade do link (dia). */
  expiraEm: string;
  minimoFotos: number;
  hoje: string;
  transferencia: {
    codigo: string;
    status: string;
    agendadaPara: string;
    fornecedor: string;
    filial: { codigo: string; nome: string; cidade: string } | null;
    motorista: string;
    frota: string[];
    volumes: number;
    pallets: number | null;
    nfds: number[];
  } | null;
  /** Já confirmada: quando e por quem. */
  confirmacao: { entregueEm: string; recebedor: string; enviadaEm: number } | null;
};

/**
 * Abre a página da filial: devolve o estado do link e, se puder confirmar, só os dados
 * necessários da transferência (LGPD, requisitos §19.4). Registra "Link da filial aberto" na
 * linha do tempo (no máximo uma vez por hora). null = token desconhecido.
 */
export async function abrirLinkFilial(
  db: Db,
  token: string,
  opcoes: { ip: string | null; hoje: string },
  agora = Date.now(),
): Promise<PaginaFilialDados | null> {
  const link = await linkDoToken(db, token);
  if (!link) return null;
  const [ultima, config] = await Promise.all([
    ultimaConfirmacao(db, link.transferenciaId),
    lerConfiguracao(db, 'confirmacaoFilial'),
  ]);
  const estado = estadoDoLink(
    {
      expiraEm: link.expiraEm.getTime(),
      revogadoEm: link.revogadoEm?.getTime() ?? null,
      statusTransferencia: link.status,
      transferenciaExcluida: Boolean(link.excluidoEm),
      confirmacao: (ultima?.situacao as SituacaoConfirmacao | undefined) ?? null,
    },
    agora,
  );
  const base = {
    estado,
    expiraEm: msParaDia(link.expiraEm.getTime()),
    minimoFotos: config.minimoFotos,
    hoje: opcoes.hoje,
  };

  if (estado === 'confirmado') {
    const tr = await db
      .select({ entregueEm: transferencias.entregueEm, recebedor: transferencias.recebedor })
      .from(transferencias)
      .where(eq(transferencias.id, link.transferenciaId))
      .get();
    const daFilial = ultima && ultima.situacao !== 'recusada' ? ultima : null;
    return {
      ...base,
      transferencia: null,
      confirmacao: daFilial
        ? {
            entregueEm: msParaDia(daFilial.entregueEm.getTime()),
            recebedor: daFilial.recebedor,
            enviadaEm: daFilial.criadoEm.getTime(),
          }
        : tr?.entregueEm
          ? {
              entregueEm: msParaDia(tr.entregueEm.getTime()),
              recebedor: tr.recebedor ?? '',
              enviadaEm: tr.entregueEm.getTime(),
            }
          : null,
    };
  }
  if (estado !== 'ativo') return { ...base, transferencia: null, confirmacao: null };

  const [dados, nfds, filial] = await Promise.all([
    db
      .select({
        agendadaPara: transferencias.agendadaPara,
        status: transferencias.status,
        motorista: transferencias.motorista,
        frota: transferencias.frota,
        pallets: transferencias.pallets,
        fornecedor: fornecedores.razaoSocial,
      })
      .from(transferencias)
      .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
      .where(eq(transferencias.id, link.transferenciaId))
      .get(),
    db
      .select({ numero: notas.numero, volumes: notas.volumes })
      .from(transferenciasNotas)
      .innerJoin(notas, eq(notas.id, transferenciasNotas.notaId))
      .where(eq(transferenciasNotas.transferenciaId, link.transferenciaId))
      .orderBy(asc(notas.numero)),
    filialDaTransferencia(db, link.transferenciaId),
  ]);

  if (!link.abertoEm || agora - link.abertoEm.getTime() >= INTERVALO_ABERTURA) {
    await db.batch([
      db
        .update(linksFilial)
        .set({ abertoEm: new Date(agora) })
        .where(eq(linksFilial.id, link.id)),
      registrarAuditoria(db, {
        ...autorFilial(filial, opcoes.ip),
        acao: 'link-filial.aberto',
        entidade: 'transferencia',
        entidadeId: String(link.transferenciaId),
        depois: { linkId: link.id, detalhe: filial ? `${filial.codigo} · ${filial.cidade}` : '' },
      }),
    ]);
  }

  return {
    ...base,
    transferencia: dados
      ? {
          codigo: codigoTransferencia(link.transferenciaId),
          status: dados.status,
          agendadaPara: msParaDia(dados.agendadaPara.getTime()),
          fornecedor: dados.fornecedor,
          filial,
          motorista: dados.motorista,
          frota: dados.frota,
          volumes: nfds.reduce((s, n) => s + n.volumes, 0),
          pallets: dados.pallets,
          nfds: nfds.map((n) => n.numero),
        }
      : null,
    confirmacao: null,
  };
}

/** Confere o link antes de guardar os arquivos da confirmação. */
export async function conferirLinkParaConfirmar(
  db: Db,
  token: string,
  agora = Date.now(),
): Promise<Resultado<{ linkId: number; transferenciaId: number; minimoFotos: number }>> {
  const link = await linkDoToken(db, token);
  if (!link) return falha(404, 'Link não encontrado. Confira o endereço ou peça um novo à Matriz.');
  const [ultima, config, enviadas] = await Promise.all([
    ultimaConfirmacao(db, link.transferenciaId),
    lerConfiguracao(db, 'confirmacaoFilial'),
    db
      .select({ n: count() })
      .from(confirmacoesFilial)
      .where(eq(confirmacoesFilial.linkId, link.id))
      .get(),
  ]);
  const estado = estadoDoLink(
    {
      expiraEm: link.expiraEm.getTime(),
      revogadoEm: link.revogadoEm?.getTime() ?? null,
      statusTransferencia: link.status,
      transferenciaExcluida: Boolean(link.excluidoEm),
      confirmacao: (ultima?.situacao as SituacaoConfirmacao | undefined) ?? null,
    },
    agora,
  );
  if (estado === 'confirmado') return falha(409, 'Esta entrega já foi informada.');
  if (estado === 'revogado') return falha(409, 'A Matriz cancelou este link.');
  if (estado === 'expirado') return falha(409, 'Este link expirou. Peça um novo à Matriz.');
  if ((enviadas?.n ?? 0) >= MAXIMO_CONFIRMACOES_POR_LINK) {
    return falha(409, 'Este link já recebeu confirmações demais. Fale com a Matriz.');
  }
  return {
    ok: true,
    linkId: link.id,
    transferenciaId: link.transferenciaId,
    minimoFotos: config.minimoFotos,
  };
}

/**
 * Grava a confirmação da filial (requisitos §9.4): os comprovantes (já no R2) ficam ligados a
 * ela; registra "Entrega confirmada pela filial via link". Sem `exigeValidacao`, registra a
 * entrega na hora; senão fica aguardando a validação da Matriz.
 */
export async function confirmarPelaFilial(
  db: Db,
  pedido: DadosEntrega & {
    linkId: number;
    transferenciaId: number;
    comprovantes: ComprovanteNovo[];
    ip: string | null;
  },
  agora = Date.now(),
): Promise<Resultado<{ situacao: SituacaoConfirmacao; confirmacaoId: number }>> {
  const config = await lerConfiguracao(db, 'confirmacaoFilial');
  const filial = await filialDaTransferencia(db, pedido.transferenciaId);
  const autor = autorFilial(filial, pedido.ip);
  const momento = new Date(agora);
  const fotos = pedido.comprovantes.length;
  const detalhe = [
    `recebido por ${pedido.recebedor} em ${diaCurto(pedido.entregueEm)}`,
    fotos ? `${fotos} ${fotos === 1 ? 'arquivo' : 'arquivos'}` : null,
    config.exigeValidacao ? 'aguardando validação' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Reconfere o link na gravação: só insere se ele seguir válido e sem outra confirmação.
  const inseridas = await db.all<{ id: number }>(sql`
    insert into confirmacoes_filial
      (transferencia_id, link_id, entregue_em, recebedor, observacoes, situacao, criado_em)
    select ${pedido.transferenciaId}, ${pedido.linkId}, ${diaParaMs(pedido.entregueEm)},
      ${pedido.recebedor}, ${pedido.observacao}, 'aguardando', ${agora}
    where exists (
      select 1 from links_filial l
      where l.id = ${pedido.linkId} and l.transferencia_id = ${pedido.transferenciaId}
        and l.revogado_em is null and l.expira_em > ${agora}
    )
    and not exists (
      select 1 from confirmacoes_filial c
      where c.transferencia_id = ${pedido.transferenciaId}
        and c.situacao in ('aguardando', 'validada')
    )
    returning id`);
  const confirmacao = inseridas[0];
  if (!confirmacao) {
    return falha(409, 'Este link não aceita mais confirmação. Fale com a Matriz.');
  }

  await db.batch([
    registrarAuditoria(db, {
      ...autor,
      acao: 'filial.confirmou',
      entidade: 'transferencia',
      entidadeId: String(pedido.transferenciaId),
      depois: { confirmacaoId: confirmacao.id, comprovantes: fotos, detalhe },
    }),
    ...(fotos
      ? [
          db.insert(comprovantes).values(
            pedido.comprovantes.map((c) => ({
              ...c,
              transferenciaId: pedido.transferenciaId,
              confirmacaoId: confirmacao.id,
              enviadoPor: null,
              enviadoEm: momento,
            })),
          ),
        ]
      : []),
  ]);

  if (config.exigeValidacao) {
    return { ok: true, situacao: 'aguardando', confirmacaoId: confirmacao.id };
  }

  const entrega = await registrarEntrega(
    db,
    {
      entregueEm: pedido.entregueEm,
      recebedor: pedido.recebedor,
      observacao: pedido.observacao,
      transferenciaId: pedido.transferenciaId,
      comprovantes: [],
      autor,
      confirmacaoId: confirmacao.id,
      detalhe: `confirmada pela filial via link · recebido por ${pedido.recebedor} em ${diaCurto(pedido.entregueEm)}`,
    },
    agora,
  );
  if (!entrega.ok) {
    // Não registrou: desfaz a confirmação (os arquivos são apagados por quem chamou).
    await db.batch([
      db.delete(comprovantes).where(eq(comprovantes.confirmacaoId, confirmacao.id)),
      db.delete(confirmacoesFilial).where(eq(confirmacoesFilial.id, confirmacao.id)),
    ]);
    return entrega;
  }
  await db
    .update(confirmacoesFilial)
    .set({ situacao: 'validada', validadoEm: momento })
    .where(eq(confirmacoesFilial.id, confirmacao.id));
  return { ok: true, situacao: 'validada', confirmacaoId: confirmacao.id };
}

// --- Matriz (com login) ---------------------------------------------------------------------

/**
 * Quem valida a confirmação (configuração `confirmacaoFilial.cargosValidam`): os cargos da lista;
 * vazia, quem tem a permissão "Registrar entrega".
 */
export function podeValidarConfirmacao(
  usuario: Pick<UsuarioLogado, 'cargo' | 'permissoes'>,
  config: Pick<Configuracao<'confirmacaoFilial'>, 'cargosValidam'>,
): boolean {
  if (config.cargosValidam.length) return config.cargosValidam.includes(usuario.cargo.id);
  return usuario.permissoes.includes('registrarEntrega');
}

/** Cartão "Link da filial" no detalhe da transferência. */
export async function situacaoLinkFilial(
  db: Db,
  transferenciaId: number,
  usuario: Pick<UsuarioLogado, 'cargo' | 'permissoes'>,
  agora = Date.now(),
) {
  const [config, link, aguardando] = await Promise.all([
    lerConfiguracao(db, 'confirmacaoFilial'),
    db
      .select()
      .from(linksFilial)
      .where(
        and(
          eq(linksFilial.transferenciaId, transferenciaId),
          isNull(linksFilial.revogadoEm),
          gt(linksFilial.expiraEm, new Date(agora)),
        ),
      )
      .orderBy(desc(linksFilial.id))
      .get(),
    db
      .select()
      .from(confirmacoesFilial)
      .where(
        and(
          eq(confirmacoesFilial.transferenciaId, transferenciaId),
          eq(confirmacoesFilial.situacao, 'aguardando'),
        ),
      )
      .orderBy(desc(confirmacoesFilial.id))
      .get(),
  ]);
  const arquivos = aguardando
    ? await db
        .select({ id: comprovantes.id, tipo: comprovantes.tipo, nome: comprovantes.nome })
        .from(comprovantes)
        .where(eq(comprovantes.confirmacaoId, aguardando.id))
        .orderBy(asc(comprovantes.id))
    : [];
  return {
    ligado: config.ligado,
    exigeValidacao: config.exigeValidacao,
    podeValidar: podeValidarConfirmacao(usuario, config),
    link: link
      ? {
          id: link.id,
          expiraEm: link.expiraEm.getTime(),
          diasParaExpirar: diasParaExpirar(link.expiraEm.getTime(), agora),
          abertoEm: link.abertoEm?.getTime() ?? null,
          criadoEm: link.criadoEm.getTime(),
        }
      : null,
    aguardando: aguardando
      ? {
          id: aguardando.id,
          entregueEm: msParaDia(aguardando.entregueEm.getTime()),
          recebedor: aguardando.recebedor,
          observacoes: aguardando.observacoes,
          enviadaEm: aguardando.criadoEm.getTime(),
          comprovantes: arquivos,
        }
      : null,
  };
}

export type SituacaoLinkFilial = Awaited<ReturnType<typeof situacaoLinkFilial>>;

/** Cria o link pela tela (detalhe da transferência): só com a transferência em andamento. */
export async function criarLinkPelaTela(
  db: Db,
  dados: { transferenciaId: number; usuarioId: number; origem: string },
): Promise<Resultado<{ url: string; expiraEm: number }>> {
  const tr = await db
    .select({ status: transferencias.status, excluidoEm: transferencias.excluidoEm })
    .from(transferencias)
    .where(eq(transferencias.id, dados.transferenciaId))
    .get();
  if (!tr || tr.excluidoEm) return falha(404, 'Transferência não encontrada.');
  if (tr.status !== 'em-transferencia') {
    return falha(409, 'Só dá para criar o link de uma transferência em andamento.');
  }
  const criado = await criarLinkFilial(db, dados);
  if (!criado) {
    return falha(409, 'A confirmação pela filial está desligada no Painel Admin.');
  }
  return { ok: true, ...criado };
}

export async function revogarLinkFilial(
  db: Db,
  transferenciaId: number,
  autor: Autor & { usuarioId: number },
  agora = Date.now(),
): Promise<Resultado> {
  const ativos = await db
    .select({ id: linksFilial.id })
    .from(linksFilial)
    .where(and(eq(linksFilial.transferenciaId, transferenciaId), isNull(linksFilial.revogadoEm)))
    .all();
  if (!ativos.length) return falha(404, 'Esta transferência não tem link ativo.');
  await db.batch([
    revogarAtivos(db, transferenciaId, autor.usuarioId, new Date(agora)),
    registrarAuditoria(db, {
      ...autor,
      acao: 'link-filial.revogado',
      entidade: 'transferencia',
      entidadeId: String(transferenciaId),
      depois: { links: ativos.map((l) => l.id), detalhe: '' },
    }),
  ]);
  return { ok: true };
}

async function confirmacaoAguardando(db: Db, id: number) {
  return db
    .select()
    .from(confirmacoesFilial)
    .where(and(eq(confirmacoesFilial.id, id), eq(confirmacoesFilial.situacao, 'aguardando')))
    .get();
}

/**
 * Valida a confirmação da filial: registra a entrega com os dados dela (a Matriz pode corrigir
 * a data e quem recebeu); os comprovantes já estão guardados.
 */
export async function validarConfirmacao(
  db: Db,
  id: number,
  correcao: Partial<DadosEntrega>,
  autor: Autor & { usuarioId: number },
  agora = Date.now(),
): Promise<Resultado<{ notas: number }>> {
  const c = await confirmacaoAguardando(db, id);
  if (!c) return falha(404, 'Confirmação não encontrada ou já resolvida.');
  const dados: DadosEntrega = {
    entregueEm: correcao.entregueEm ?? msParaDia(c.entregueEm.getTime()),
    recebedor: correcao.recebedor ?? c.recebedor,
    observacao: correcao.observacao ?? c.observacoes,
  };
  const entrega = await registrarEntrega(
    db,
    {
      ...dados,
      transferenciaId: c.transferenciaId,
      comprovantes: [],
      autor,
      confirmacaoId: c.id,
      detalhe: `confirmada pela filial via link · recebido por ${dados.recebedor} em ${diaCurto(dados.entregueEm)}`,
    },
    agora,
  );
  if (!entrega.ok) return entrega;
  await db.batch([
    db
      .update(confirmacoesFilial)
      .set({ situacao: 'validada', validadoPor: autor.usuarioId, validadoEm: new Date(agora) })
      .where(eq(confirmacoesFilial.id, c.id)),
    registrarAuditoria(db, {
      ...autor,
      acao: 'filial.confirmacao-validada',
      entidade: 'transferencia',
      entidadeId: String(c.transferenciaId),
      depois: { confirmacaoId: c.id, detalhe: `recebido por ${dados.recebedor}` },
    }),
  ]);
  return entrega;
}

/**
 * Recusa a confirmação: apaga os comprovantes enviados com ela (devolve as chaves do R2 para
 * quem chamou apagar) e o link volta a aceitar uma nova confirmação, se ainda valer.
 */
export async function recusarConfirmacao(
  db: Db,
  id: number,
  motivo: string,
  autor: Autor & { usuarioId: number },
  agora = Date.now(),
): Promise<Resultado<{ chavesR2: string[] }>> {
  const c = await confirmacaoAguardando(db, id);
  if (!c) return falha(404, 'Confirmação não encontrada ou já resolvida.');
  const arquivos = await db
    .select({ chaveR2: comprovantes.chaveR2 })
    .from(comprovantes)
    .where(eq(comprovantes.confirmacaoId, c.id))
    .all();
  await db.batch([
    db.delete(comprovantes).where(eq(comprovantes.confirmacaoId, c.id)),
    db
      .update(confirmacoesFilial)
      .set({
        situacao: 'recusada',
        motivoRecusa: motivo,
        validadoPor: autor.usuarioId,
        validadoEm: new Date(agora),
      })
      .where(eq(confirmacoesFilial.id, c.id)),
    registrarAuditoria(db, {
      ...autor,
      acao: 'filial.confirmacao-recusada',
      entidade: 'transferencia',
      entidadeId: String(c.transferenciaId),
      depois: { confirmacaoId: c.id, detalhe: `motivo: ${motivo}` },
    }),
  ]);
  return { ok: true, chavesR2: arquivos.map((a) => a.chaveR2) };
}
