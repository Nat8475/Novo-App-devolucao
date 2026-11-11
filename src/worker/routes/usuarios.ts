import { and, asc, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { alteracaoUsuarioSchema, novoUsuarioSchema, situacaoUsuario } from '@/shared/usuarios';
import { permissoesDoCargo, podeConceder } from '@/shared/permissoes';
import { encerrarSessoesDoUsuario } from '../auth/sessoes';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { cargos, usuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { enviarEmailAcesso } from '../services/email-acesso';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

const ERRO_CARGO_ACIMA =
  'Você só pode dar cargos com permissões que o seu cargo tem. Peça a um administrador.';
const ERRO_USUARIO_ACIMA =
  'Este usuário tem permissões que o seu cargo não tem. Só um administrador pode alterá-lo.';

/**
 * Usuários (requisitos §5; rodada 3c). Exige a permissão "Usuários e cargos".
 * Ninguém concede o que não tem: só dá um cargo (ou altera um usuário) quem tem todas as
 * permissões dele.
 */
export const rotasUsuarios = new Hono<AppEnv>()
  .use(exigirPermissao('gerenciarUsuarios'))

  .get('/', async (c) => {
    const linhas = await criarDb(c.env.DB)
      .select({
        id: usuarios.id,
        email: usuarios.email,
        nome: usuarios.nome,
        fotoUrl: usuarios.fotoUrl,
        ativo: usuarios.ativo,
        ultimoAcessoEm: usuarios.ultimoAcessoEm,
        cargo: { id: cargos.id, nome: cargos.nome, protegido: cargos.protegido },
      })
      .from(usuarios)
      .innerJoin(cargos, eq(cargos.id, usuarios.cargoId))
      .orderBy(asc(usuarios.nome), asc(usuarios.email));
    return c.json({
      usuarios: linhas.map((u) => ({
        ...u,
        ultimoAcessoEm: u.ultimoAcessoEm?.getTime() ?? null,
        situacao: situacaoUsuario(u),
      })),
    });
  })

  .post('/', validarJson(novoUsuarioSchema), async (c) => {
    const { email, cargoId } = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const quem = c.get('usuario')!;

    const cargo = await buscarCargo(db, cargoId);
    if (!cargo) return c.json({ erro: 'Cargo não encontrado.' }, 400);
    if (!podeConceder(quem.permissoes, permissoesDoCargo(cargo))) {
      return c.json({ erro: ERRO_CARGO_ACIMA }, 403);
    }

    const existente = await db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(eq(usuarios.email, email))
      .get();
    if (existente) return c.json({ erro: 'Este e-mail já está cadastrado.' }, 409);

    // Nome e foto chegam do Google no primeiro acesso.
    const criado = await db
      .insert(usuarios)
      .values({ email, nome: '', cargoId })
      .returning({ id: usuarios.id })
      .get();

    await registrarAuditoria(db, {
      usuarioId: quem.id,
      usuarioEmail: quem.email,
      usuarioNome: quem.nome,
      acao: 'usuario.criado',
      entidade: 'usuario',
      entidadeId: String(criado.id),
      depois: { email, cargo: cargo.nome },
      ip: c.req.header('cf-connecting-ip') ?? null,
    });
    // Avisa a pessoa que ela já pode entrar (rodada 6, "Acesso liberado").
    const envio = await enviarEmailAcesso(db, c.env, {
      email,
      cargo: cargo.nome,
      autor: quem,
      url: c.req.url,
    });
    return c.json({ id: criado.id, emailEnviado: envio?.situacao === 'enviado' }, 201);
  })

  .patch('/:id', validarJson(alteracaoUsuarioSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json({ erro: 'Usuário não encontrado.' }, 404);
    const alteracao = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const quem = c.get('usuario')!;

    const atual = await db
      .select({
        id: usuarios.id,
        email: usuarios.email,
        ativo: usuarios.ativo,
        cargoId: usuarios.cargoId,
        cargoNome: cargos.nome,
        cargoPermissoes: cargos.permissoes,
        assinaturaArquivo: usuarios.assinaturaArquivo,
        admin: cargos.protegido,
      })
      .from(usuarios)
      .innerJoin(cargos, eq(cargos.id, usuarios.cargoId))
      .where(eq(usuarios.id, id))
      .get();
    if (!atual) return c.json({ erro: 'Usuário não encontrado.' }, 404);
    const cargoAtual = { protegido: atual.admin, permissoes: atual.cargoPermissoes };
    if (!podeConceder(quem.permissoes, permissoesDoCargo(cargoAtual))) {
      return c.json({ erro: ERRO_USUARIO_ACIMA }, 403);
    }

    const novoCargo =
      alteracao.cargoId !== undefined && alteracao.cargoId !== atual.cargoId
        ? await buscarCargo(db, alteracao.cargoId)
        : null;
    if (alteracao.cargoId !== undefined && alteracao.cargoId !== atual.cargoId && !novoCargo) {
      return c.json({ erro: 'Cargo não encontrado.' }, 400);
    }
    if (novoCargo && !podeConceder(quem.permissoes, permissoesDoCargo(novoCargo))) {
      return c.json({ erro: ERRO_CARGO_ACIMA }, 403);
    }

    const ativoDepois = alteracao.ativo ?? atual.ativo;
    const adminDepois = novoCargo ? novoCargo.protegido : atual.admin;

    // Proteção (requisitos §5.2): nunca ficar sem administrador ativo.
    if (atual.ativo && atual.admin && (!ativoDepois || !adminDepois)) {
      const outro = await db
        .select({ id: usuarios.id })
        .from(usuarios)
        .innerJoin(cargos, eq(cargos.id, usuarios.cargoId))
        .where(and(eq(cargos.protegido, true), eq(usuarios.ativo, true), ne(usuarios.id, id)))
        .get();
      if (!outro) {
        return c.json(
          {
            erro: 'Este é o último administrador ativo. Cadastre ou promova outro administrador antes.',
          },
          409,
        );
      }
    }

    const desativando = atual.ativo && !ativoDepois;
    await db.batch([
      db
        .update(usuarios)
        .set({
          ativo: ativoDepois,
          cargoId: novoCargo?.id ?? atual.cargoId,
          atualizadoEm: new Date(),
          // Usuário desativado: foto e assinatura são apagadas (requisitos §19.4).
          ...(desativando ? { fotoUrl: null, assinaturaArquivo: null } : {}),
        })
        .where(eq(usuarios.id, id)),
      // Desativar encerra as sessões na hora (requisitos §5.1).
      ...(desativando ? [encerrarSessoesDoUsuario(db, id)] : []),
      registrarAuditoria(db, {
        usuarioId: quem.id,
        usuarioEmail: quem.email,
        usuarioNome: quem.nome,
        acao: desativando
          ? 'usuario.desativado'
          : !atual.ativo && ativoDepois
            ? 'usuario.reativado'
            : 'usuario.alterado',
        entidade: 'usuario',
        entidadeId: String(id),
        antes: { email: atual.email, cargo: atual.cargoNome, ativo: atual.ativo },
        depois: {
          email: atual.email,
          cargo: novoCargo?.nome ?? atual.cargoNome,
          ativo: ativoDepois,
        },
        ip: c.req.header('cf-connecting-ip') ?? null,
      }),
    ]);
    // A imagem da assinatura sai do R2 junto com a coluna (requisitos §19.4).
    if (desativando && atual.assinaturaArquivo)
      await c.env.ARQUIVOS.delete(atual.assinaturaArquivo);
    return c.json({ ok: true });
  });

function buscarCargo(db: Db, id: number) {
  return db
    .select({
      id: cargos.id,
      nome: cargos.nome,
      permissoes: cargos.permissoes,
      protegido: cargos.protegido,
    })
    .from(cargos)
    .where(eq(cargos.id, id))
    .get();
}
