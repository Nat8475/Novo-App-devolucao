import { eq } from 'drizzle-orm';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { registrarAuditoria } from '../db/auditoria';
import { cargos, usuarios } from '../db/schema';
import { criarSessao, limparSessoesVencidas } from './sessoes';

export type PerfilLogin = { email: string; nome: string; fotoUrl: string | null };

export type MotivoNegado = 'nao-cadastrado' | 'desativado';

export type ResultadoLogin =
  | { tipo: 'ok'; token: string; expiraEm: number; manterConectado: boolean }
  | { tipo: 'negado'; motivo: MotivoNegado };

/**
 * Regras do login (requisitos §5.1), iguais para o Google e para o modo simulado:
 * - entra só quem tem e-mail cadastrado e ativo;
 * - o e-mail do primeiro administrador (ADMIN_INICIAL_EMAIL) é cadastrado como
 *   Administrador no primeiro login;
 * - tentativa negada fica na auditoria.
 */
export async function concluirLogin(
  db: Db,
  perfil: PerfilLogin,
  contexto: {
    adminInicialEmail?: string;
    manterConectado: boolean;
    userAgent?: string | null;
    ip?: string | null;
  },
): Promise<ResultadoLogin> {
  const email = perfil.email.trim().toLowerCase();
  const nome = perfil.nome.trim() || email;
  const ip = contexto.ip ?? null;

  let usuario = await db
    .select({ id: usuarios.id, ativo: usuarios.ativo })
    .from(usuarios)
    .where(eq(usuarios.email, email))
    .get();

  if (!usuario && email === contexto.adminInicialEmail?.trim().toLowerCase()) {
    usuario = await cadastrarAdminInicial(db, { email, nome, fotoUrl: perfil.fotoUrl, ip });
  }

  if (!usuario || !usuario.ativo) {
    const motivo: MotivoNegado = usuario ? 'desativado' : 'nao-cadastrado';
    await registrarAuditoria(db, {
      usuarioId: usuario?.id ?? null,
      usuarioEmail: email,
      usuarioNome: nome,
      acao: 'acesso.negado',
      depois: { motivo },
      ip,
    });
    return { tipo: 'negado', motivo };
  }

  const config = await lerConfiguracao(db, 'sessao');
  const manterConectado = contexto.manterConectado && config.permitirManterConectado;
  const sessao = await criarSessao(
    db,
    { usuarioId: usuario.id, manterConectado, userAgent: contexto.userAgent },
    config,
  );

  await db.batch([
    db
      .update(usuarios)
      .set({ nome, fotoUrl: perfil.fotoUrl, ultimoAcessoEm: new Date() })
      .where(eq(usuarios.id, usuario.id)),
    limparSessoesVencidas(db, usuario.id),
    registrarAuditoria(db, {
      usuarioId: usuario.id,
      usuarioEmail: email,
      usuarioNome: nome,
      acao: 'acesso.entrada',
      depois: { manterConectado },
      ip,
    }),
  ]);

  return { tipo: 'ok', ...sessao, manterConectado };
}

async function cadastrarAdminInicial(
  db: Db,
  dados: { email: string; nome: string; fotoUrl: string | null; ip: string | null },
) {
  const cargoAdmin = await db
    .select({ id: cargos.id })
    .from(cargos)
    .where(eq(cargos.protegido, true))
    .get();
  if (!cargoAdmin) throw new Error('Cargo Administrador não existe: aplique as migrações.');

  const criado = await db
    .insert(usuarios)
    .values({
      email: dados.email,
      nome: dados.nome,
      fotoUrl: dados.fotoUrl,
      cargoId: cargoAdmin.id,
    })
    .returning({ id: usuarios.id, ativo: usuarios.ativo })
    .get();

  await registrarAuditoria(db, {
    usuarioId: criado.id,
    usuarioEmail: dados.email,
    usuarioNome: dados.nome,
    acao: 'usuario.criado',
    entidade: 'usuario',
    entidadeId: String(criado.id),
    depois: { email: dados.email, cargo: 'Administrador', origem: 'administrador inicial' },
    ip: dados.ip,
  });
  return criado;
}
