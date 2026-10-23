import { and, desc, eq, gt, lt } from 'drizzle-orm';
import type { Configuracao } from '@/shared/configuracoes';
import { TODAS_PERMISSOES, type Permissao } from '@/shared/permissoes';
import {
  resolverPreferencias,
  type PadroesPreferencias,
  type Preferencias,
} from '@/shared/preferencias';
import type { Db } from '../db/cliente';
import { cargos, sessoes, usuarios } from '../db/schema';
import { gerarToken, hashToken } from './token';

const MINUTO = 60_000;
const DIA = 24 * 60 * MINUTO;

/** Intervalo mínimo entre atualizações do "último uso", para poupar gravações no D1. */
const INTERVALO_TOQUE = MINUTO;

export type UsuarioLogado = {
  id: number;
  nome: string;
  email: string;
  fotoUrl: string | null;
  cargo: { id: number; nome: string };
  permissoes: Permissao[];
  preferencias: Preferencias;
  /** Tem imagem de assinatura para os e-mails (requisitos §6.5). */
  temAssinatura: boolean;
};

type ConfigSessao = Configuracao<'sessao'>;

/**
 * Regras de validade:
 * - sem "manter conectado": vale enquanto houver uso; cada uso empurra a expiração
 *   para `inatividadeMinutos` adiante;
 * - com "manter conectado": vale `manterConectadoDias` a partir da criação.
 */
export function calcularExpiracao(
  agora: number,
  manterConectado: boolean,
  config: ConfigSessao,
): number {
  return manterConectado
    ? agora + config.manterConectadoDias * DIA
    : agora + config.inatividadeMinutos * MINUTO;
}

/** Cria a sessão e devolve o token (que vai só para o cookie). */
export async function criarSessao(
  db: Db,
  dados: { usuarioId: number; manterConectado: boolean; userAgent?: string | null },
  config: ConfigSessao,
  agora = Date.now(),
): Promise<{ token: string; expiraEm: number }> {
  const token = gerarToken();
  const expiraEm = calcularExpiracao(agora, dados.manterConectado, config);
  await db.insert(sessoes).values({
    tokenHash: await hashToken(token),
    usuarioId: dados.usuarioId,
    manterConectado: dados.manterConectado,
    criadaEm: new Date(agora),
    ultimoUsoEm: new Date(agora),
    expiraEm: new Date(expiraEm),
    userAgent: dados.userAgent?.slice(0, 300) ?? null,
  });
  return { token, expiraEm };
}

/**
 * Confere o token e devolve o usuário logado, ou `null` se a sessão não existe,
 * expirou ou o usuário foi desativado.
 */
export async function validarSessao(
  db: Db,
  token: string,
  config: ConfigSessao,
  agora = Date.now(),
  /** Padrões e travas do Admin (requisitos §16): valem no que a pessoa não escolheu. */
  padroes?: PadroesPreferencias,
): Promise<UsuarioLogado | null> {
  const tokenHash = await hashToken(token);
  const linha = await db
    .select({
      sessao: sessoes,
      usuario: {
        id: usuarios.id,
        nome: usuarios.nome,
        email: usuarios.email,
        fotoUrl: usuarios.fotoUrl,
        ativo: usuarios.ativo,
        preferencias: usuarios.preferencias,
        assinaturaArquivo: usuarios.assinaturaArquivo,
      },
      cargo: {
        id: cargos.id,
        nome: cargos.nome,
        permissoes: cargos.permissoes,
        protegido: cargos.protegido,
      },
    })
    .from(sessoes)
    .innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .innerJoin(cargos, eq(cargos.id, usuarios.cargoId))
    .where(eq(sessoes.tokenHash, tokenHash))
    .get();

  if (!linha) return null;
  const { sessao, usuario, cargo } = linha;

  if (!usuario.ativo || sessao.expiraEm.getTime() <= agora) {
    await db.delete(sessoes).where(eq(sessoes.tokenHash, tokenHash));
    return null;
  }

  if (agora - sessao.ultimoUsoEm.getTime() >= INTERVALO_TOQUE) {
    await db
      .update(sessoes)
      .set({
        ultimoUsoEm: new Date(agora),
        ...(sessao.manterConectado
          ? {}
          : { expiraEm: new Date(calcularExpiracao(agora, false, config)) }),
      })
      .where(eq(sessoes.tokenHash, tokenHash));
  }

  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    fotoUrl: usuario.fotoUrl,
    cargo: { id: cargo.id, nome: cargo.nome },
    permissoes: cargo.protegido
      ? TODAS_PERMISSOES
      : TODAS_PERMISSOES.filter((p) => cargo.permissoes.includes(p)),
    preferencias: resolverPreferencias(usuario.preferencias, padroes),
    temAssinatura: usuario.assinaturaArquivo != null,
  };
}

export async function encerrarSessao(db: Db, token: string) {
  await db.delete(sessoes).where(eq(sessoes.tokenHash, await hashToken(token)));
}

/** Encerra todas as sessões do usuário (ex.: ao desativá-lo; requisitos §5.1). */
export function encerrarSessoesDoUsuario(db: Db, usuarioId: number) {
  return db.delete(sessoes).where(eq(sessoes.usuarioId, usuarioId));
}

/** Apaga sessões vencidas de um usuário (feito a cada login, sem rotina agendada). */
export function limparSessoesVencidas(db: Db, usuarioId: number, agora = Date.now()) {
  return db
    .delete(sessoes)
    .where(and(eq(sessoes.usuarioId, usuarioId), lt(sessoes.expiraEm, new Date(agora))));
}

/** Sessões abertas da pessoa (Meu perfil), as usadas por último primeiro. */
export function listarSessoes(db: Db, usuarioId: number, agora = Date.now()) {
  return db
    .select({
      id: sessoes.tokenHash,
      userAgent: sessoes.userAgent,
      criadaEm: sessoes.criadaEm,
      ultimoUsoEm: sessoes.ultimoUsoEm,
    })
    .from(sessoes)
    .where(and(eq(sessoes.usuarioId, usuarioId), gt(sessoes.expiraEm, new Date(agora))))
    .orderBy(desc(sessoes.ultimoUsoEm))
    .all();
}

/** Encerra uma sessão da própria pessoa (ex.: celular perdido); a de outra pessoa não. */
export function encerrarSessaoDoUsuario(db: Db, usuarioId: number, id: string) {
  return db
    .delete(sessoes)
    .where(and(eq(sessoes.usuarioId, usuarioId), eq(sessoes.tokenHash, id)))
    .returning({ userAgent: sessoes.userAgent })
    .get();
}
