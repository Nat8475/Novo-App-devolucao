import { and, eq, isNull } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { validator } from 'hono/validator';
import { z } from 'zod';
import {
  alteracaoCampoSchema,
  ENTIDADES_CAMPO,
  erroOpcoes,
  nomeRepetido,
  novoCampoSchema,
  ordemCamposSchema,
  valoresCamposSchema,
  type EntidadeCampo,
} from '@/shared/campos-personalizados';
import type { Permissao } from '@/shared/permissoes';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { camposPersonalizados, fornecedores, notas, transferencias } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { colunasCampo, lerDefinicoes, validarCampos } from '../services/campos-personalizados';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

const ERRO_NOME = 'Já existe um campo com este nome aqui.';

/** Quem grava os valores em cada entidade (a mesma permissão de quem altera a entidade). */
const PERMISSAO_VALORES: Record<EntidadeCampo, Permissao[]> = {
  nota: ['lancarNfd', 'lancamentoManual'],
  fornecedor: ['cadastrarFornecedores'],
  transferencia: ['gerenciarTransferencias'],
};

const entidadeSchema = z.object({ entidade: z.enum(ENTIDADES_CAMPO) });

/**
 * Campos personalizados (requisitos §17; rodada 3c, "Listas e campos"). Ler as definições vale
 * para todos (as telas de cada entidade montam os campos); alterar exige "Painel Admin".
 * Campo não se exclui: é desativado, e os valores antigos continuam legíveis.
 */
export const rotasCamposPersonalizados = new Hono<AppEnv>()
  .get(
    '/',
    validator('query', (v, c) => {
      const r = entidadeSchema.safeParse(v);
      return r.success ? r.data : c.json({ erro: 'Escolha a entidade.' }, 400);
    }),
    async (c) =>
      c.json({ campos: await lerDefinicoes(criarDb(c.env.DB), c.req.valid('query').entidade) }),
  )

  .post('/', exigirPermissao('painelAdmin'), validarJson(novoCampoSchema), async (c) => {
    const dados = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const existentes = await lerDefinicoes(db, dados.entidade);
    if (nomeRepetido(dados.nome, existentes)) return c.json({ erro: ERRO_NOME }, 409);
    const valores = {
      ...dados,
      opcoes: dados.tipo === 'lista' ? dados.opcoes : [],
      ordem: Math.max(0, ...existentes.map((e) => e.ordem)) + 1,
    };
    const criado = await db
      .insert(camposPersonalizados)
      .values(valores)
      .returning({ id: camposPersonalizados.id })
      .get();
    await auditar(c, db, 'campo-personalizado.criado', String(criado.id), null, valores);
    return c.json({ id: criado.id }, 201);
  })

  .put('/ordem', exigirPermissao('painelAdmin'), validarJson(ordemCamposSchema), async (c) => {
    const { entidade, ids } = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const existentes = await lerDefinicoes(db, entidade);
    const conhecidos = new Set(existentes.map((e) => e.id));
    if (new Set(ids).size !== conhecidos.size || ids.some((id) => !conhecidos.has(id))) {
      return c.json({ erro: 'A lista mudou em outra tela. Atualize e tente de novo.' }, 409);
    }
    await db.batch([
      auditar(
        c,
        db,
        'campo-personalizado.reordenado',
        entidade,
        { ids: existentes.map((e) => e.id) },
        { ids },
      ),
      ...ids.map((id, i) =>
        db
          .update(camposPersonalizados)
          .set({ ordem: i + 1, atualizadoEm: new Date() })
          .where(eq(camposPersonalizados.id, id)),
      ),
    ]);
    return c.json({ ok: true });
  })

  .patch('/:id', exigirPermissao('painelAdmin'), validarJson(alteracaoCampoSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id
      ? await db
          .select(colunasCampo)
          .from(camposPersonalizados)
          .where(eq(camposPersonalizados.id, id))
          .get()
      : undefined;
    if (!id || !atual) return c.json({ erro: 'Campo não encontrado.' }, 404);
    const dados = c.req.valid('json');
    const erro = erroOpcoes(atual.tipo, dados.opcoes);
    if (erro) return c.json({ erro }, 400);
    if (nomeRepetido(dados.nome, await lerDefinicoes(db, atual.entidade), id)) {
      return c.json({ erro: ERRO_NOME }, 409);
    }
    const valores = { ...dados, opcoes: atual.tipo === 'lista' ? dados.opcoes : [] };
    const acao =
      atual.ativo === dados.ativo
        ? 'campo-personalizado.alterado'
        : dados.ativo
          ? 'campo-personalizado.reativado'
          : 'campo-personalizado.desativado';
    await db.batch([
      db
        .update(camposPersonalizados)
        .set({ ...valores, atualizadoEm: new Date() })
        .where(eq(camposPersonalizados.id, id)),
      auditar(c, db, acao, String(id), atual, valores),
    ]);
    return c.json({ ok: true });
  })

  /** Valores de um registro (detalhe da nota e da transferência). */
  .put(
    '/valores/:entidade/:id',
    validarJson(z.object({ valores: valoresCamposSchema })),
    async (c) => {
      const entidade = entidadeSchema.safeParse(c.req.param()).data?.entidade;
      const id = lerId(c.req.param('id'));
      if (!entidade || !id) return c.json({ erro: 'Registro não encontrado.' }, 404);
      const doUsuario = c.get('usuario')?.permissoes ?? [];
      if (!PERMISSAO_VALORES[entidade].some((p) => doUsuario.includes(p))) {
        return c.json(
          { erro: 'Você não tem permissão para esta ação. Fale com o administrador.' },
          403,
        );
      }
      const db = criarDb(c.env.DB);
      const anteriores = await lerValores(db, entidade, id);
      if (!anteriores) return c.json({ erro: 'Registro não encontrado.' }, 404);
      const r = await validarCampos(db, entidade, c.req.valid('json').valores, anteriores);
      if (!r.ok) return c.json({ erro: r.erro }, 400);
      const quando = { camposPersonalizados: r.valores, atualizadoEm: new Date() };
      await db.batch([
        entidade === 'nota'
          ? db.update(notas).set(quando).where(eq(notas.id, id))
          : entidade === 'fornecedor'
            ? db.update(fornecedores).set(quando).where(eq(fornecedores.id, id))
            : db.update(transferencias).set(quando).where(eq(transferencias.id, id)),
        registrarAuditoria(db, {
          ...autor(c),
          acao: `${entidade}.campos-alterados`,
          entidade,
          entidadeId: String(id),
          antes: { camposPersonalizados: anteriores },
          depois: { camposPersonalizados: r.valores },
        }),
      ]);
      return c.json({ ok: true, valores: r.valores });
    },
  );

/** Valores gravados no registro; `null` se não existe (ou está na lixeira). */
async function lerValores(db: Db, entidade: EntidadeCampo, id: number) {
  const r =
    entidade === 'nota'
      ? await db
          .select({ v: notas.camposPersonalizados })
          .from(notas)
          .where(and(eq(notas.id, id), isNull(notas.excluidoEm)))
          .get()
      : entidade === 'fornecedor'
        ? await db
            .select({ v: fornecedores.camposPersonalizados })
            .from(fornecedores)
            .where(eq(fornecedores.id, id))
            .get()
        : await db
            .select({ v: transferencias.camposPersonalizados })
            .from(transferencias)
            .where(and(eq(transferencias.id, id), isNull(transferencias.excluidoEm)))
            .get();
  return r ? r.v : null;
}

function autor(c: Context<AppEnv>) {
  const quem = c.get('usuario')!;
  return {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    ip: c.req.header('cf-connecting-ip') ?? null,
  };
}

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  entidadeId: string,
  antes: Record<string, unknown> | null,
  depois: Record<string, unknown>,
) {
  return registrarAuditoria(db, {
    ...autor(c),
    acao,
    entidade: 'campo-personalizado',
    entidadeId,
    antes,
    depois,
  });
}
