import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { alteracaoComercialSchema, type DadosComercial } from '@/shared/filiais';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, naLista, type Db } from '../db/cliente';
import { comerciais, filiais, fornecedores, fornecedoresComerciais } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

const ERRO_EMAIL_REPETIDO = 'Já existe um comercial com este e-mail.';

/** Comerciais (requisitos §6.2; rodada 3b). Mesmas permissões das filiais. */
export const rotasComerciais = new Hono<AppEnv>()
  .get(
    '/',
    exigirPermissao('consultar', 'cadastrarFiliais', 'cadastrarFornecedores'),
    async (c) => {
      const db = criarDb(c.env.DB);
      const [lista, atendidos] = await Promise.all([
        db
          .select({
            id: comerciais.id,
            nome: comerciais.nome,
            email: comerciais.email,
            ativo: comerciais.ativo,
          })
          .from(comerciais)
          .orderBy(desc(comerciais.ativo), asc(comerciais.nome)),
        db
          .select({
            comercialId: fornecedoresComerciais.comercialId,
            id: fornecedores.id,
            razaoSocial: fornecedores.razaoSocial,
            cnpj: fornecedores.cnpj,
            filial: filiais.codigo,
          })
          .from(fornecedoresComerciais)
          .innerJoin(fornecedores, eq(fornecedores.id, fornecedoresComerciais.fornecedorId))
          .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
          .orderBy(asc(fornecedores.razaoSocial)),
      ]);
      return c.json({
        comerciais: lista.map((comercial) => ({
          ...comercial,
          fornecedores: atendidos
            .filter((f) => f.comercialId === comercial.id)
            .map(({ comercialId: _, ...f }) => f),
        })),
      });
    },
  )

  .post(
    '/',
    exigirPermissao('cadastrarFiliais'),
    validarJson(alteracaoComercialSchema),
    async (c) => {
      const { fornecedorIds = [], substitutoId: _, ...dados } = c.req.valid('json');
      const db = criarDb(c.env.DB);
      if (await emailEmUso(db, dados.email)) return c.json({ erro: ERRO_EMAIL_REPETIDO }, 409);
      if (!(await fornecedoresExistem(db, fornecedorIds))) {
        return c.json({ erro: 'Fornecedor não encontrado.' }, 400);
      }

      const criado = await db
        .insert(comerciais)
        .values(dados)
        .returning({ id: comerciais.id })
        .get();
      if (fornecedorIds.length) {
        await db
          .insert(fornecedoresComerciais)
          .values(fornecedorIds.map((fornecedorId) => ({ fornecedorId, comercialId: criado.id })));
      }
      await auditar(c, db, 'comercial.criado', criado.id, null, { ...dados, fornecedorIds });
      return c.json({ id: criado.id }, 201);
    },
  )

  .patch(
    '/:id',
    exigirPermissao('cadastrarFiliais'),
    validarJson(alteracaoComercialSchema),
    async (c) => {
      const id = lerId(c.req.param('id'));
      const db = criarDb(c.env.DB);
      const atual = id
        ? await db
            .select({ nome: comerciais.nome, email: comerciais.email, ativo: comerciais.ativo })
            .from(comerciais)
            .where(eq(comerciais.id, id))
            .get()
        : undefined;
      if (!id || !atual) return c.json({ erro: 'Comercial não encontrado.' }, 404);

      const { fornecedorIds, substitutoId, ...dados } = c.req.valid('json');
      if (await emailEmUso(db, dados.email, id)) return c.json({ erro: ERRO_EMAIL_REPETIDO }, 409);
      if (fornecedorIds && !(await fornecedoresExistem(db, fornecedorIds))) {
        return c.json({ erro: 'Fornecedor não encontrado.' }, 400);
      }

      const vinculosAntes = (
        await db
          .select({ id: fornecedoresComerciais.fornecedorId })
          .from(fornecedoresComerciais)
          .where(eq(fornecedoresComerciais.comercialId, id))
      ).map((v) => v.id);
      const vinculos = fornecedorIds ?? vinculosAntes;

      // Ao inativar quem atende fornecedores, alguém assume (rodada 3b).
      const inativando = atual.ativo && !dados.ativo;
      if (inativando && vinculos.length && substitutoId === undefined) {
        return c.json(
          { erro: 'Escolha quem assume os fornecedores deste comercial antes de inativar.' },
          409,
        );
      }
      if (inativando && substitutoId != null) {
        const substituto = await db
          .select({ ativo: comerciais.ativo })
          .from(comerciais)
          .where(and(eq(comerciais.id, substitutoId), ne(comerciais.id, id)))
          .get();
        if (!substituto?.ativo) return c.json({ erro: 'Escolha um comercial ativo.' }, 400);
      }

      const novosVinculos = inativando ? [] : vinculos;
      await db.batch([
        db
          .update(comerciais)
          .set({ ...dados, atualizadoEm: new Date() })
          .where(eq(comerciais.id, id)),
        db.delete(fornecedoresComerciais).where(eq(fornecedoresComerciais.comercialId, id)),
        ...novosVinculos.map((fornecedorId) =>
          db.insert(fornecedoresComerciais).values({ fornecedorId, comercialId: id }),
        ),
        ...(inativando && substitutoId != null
          ? vinculos.map((fornecedorId) =>
              db
                .insert(fornecedoresComerciais)
                .values({ fornecedorId, comercialId: substitutoId })
                .onConflictDoNothing(),
            )
          : []),
        auditar(
          c,
          db,
          'comercial.alterado',
          id,
          { ...atual, fornecedorIds: vinculosAntes },
          {
            ...dados,
            fornecedorIds: novosVinculos,
            ...(inativando ? { fornecedoresPassadosPara: substitutoId ?? null } : {}),
          },
        ),
      ]);
      return c.json({ ok: true });
    },
  );

async function emailEmUso(db: Db, email: string, excetoId?: number) {
  const repetido = await db
    .select({ id: comerciais.id })
    .from(comerciais)
    .where(and(eq(comerciais.email, email), excetoId ? ne(comerciais.id, excetoId) : undefined))
    .get();
  return Boolean(repetido);
}

async function fornecedoresExistem(db: Db, ids: number[]) {
  if (!ids.length) return true;
  const encontrados = await db
    .select({ id: fornecedores.id })
    .from(fornecedores)
    .where(naLista(fornecedores.id, ids));
  return encontrados.length === ids.length;
}

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: (DadosComercial & Record<string, unknown>) | null,
  depois: DadosComercial & Record<string, unknown>,
) {
  const quem = c.get('usuario')!;
  return registrarAuditoria(db, {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    acao,
    entidade: 'comercial',
    entidadeId: String(id),
    antes,
    depois,
    ip: c.req.header('cf-connecting-ip') ?? null,
  });
}
