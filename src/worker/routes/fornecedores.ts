import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { raizCnpj } from '@/shared/cnpj';
import {
  alteracaoFornecedorSchema,
  cadastroIncompleto,
  novoFornecedorSchema,
} from '@/shared/fornecedores';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { comerciais, filiais, fornecedores, fornecedoresComerciais } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { emitirWebhook } from '../services/webhooks';
import type { AppEnv } from '../tipos';
import { validarCampos } from '../services/campos-personalizados';
import { lerId, validarJson } from '../validacao';

const camposLista = {
  id: fornecedores.id,
  cnpj: fornecedores.cnpj,
  raizCnpj: fornecedores.raizCnpj,
  razaoSocial: fornecedores.razaoSocial,
  inscricaoEstadual: fornecedores.inscricaoEstadual,
  endereco: fornecedores.endereco,
  cidade: fornecedores.cidade,
  uf: fornecedores.uf,
  codigoHavan: fornecedores.codigoHavan,
  filialId: fornecedores.filialId,
  emails: fornecedores.emails,
  copiaContatos: fornecedores.copiaContatos,
  freetimeDias: fornecedores.freetimeDias,
  alerta: fornecedores.alerta,
  ativo: fornecedores.ativo,
  origem: fornecedores.origem,
  criadoPorNfd: fornecedores.criadoPorNfd,
  dadosDoXml: fornecedores.dadosDoXml,
  camposPersonalizados: fornecedores.camposPersonalizados,
  criadoEm: fornecedores.criadoEm,
};

/**
 * Fornecedores (requisitos §6.3; rodada 3b). Consulta com "Consultar" ou "Cadastrar
 * fornecedores"; cadastro e edição só com esta última.
 */
export const rotasFornecedores = new Hono<AppEnv>()
  .get('/', exigirPermissao('consultar', 'cadastrarFornecedores'), async (c) => {
    const db = criarDb(c.env.DB);
    const [lista, vinculos, padroes] = await Promise.all([
      db
        .select({ ...camposLista, filial: { codigo: filiais.codigo, cidade: filiais.cidade } })
        .from(fornecedores)
        .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
        .orderBy(asc(fornecedores.razaoSocial), asc(fornecedores.cnpj)),
      db
        .select({
          fornecedorId: fornecedoresComerciais.fornecedorId,
          id: comerciais.id,
          nome: comerciais.nome,
        })
        .from(fornecedoresComerciais)
        .innerJoin(comerciais, eq(comerciais.id, fornecedoresComerciais.comercialId))
        .orderBy(asc(comerciais.nome)),
      lerPadroes(db),
    ]);

    return c.json({
      padroes,
      fornecedores: lista.map((f) => ({
        ...f,
        criadoEm: f.criadoEm.getTime(),
        filial: f.filialId ? f.filial : null,
        comerciais: vinculos
          .filter((v) => v.fornecedorId === f.id)
          .map(({ id, nome }) => ({ id, nome })),
        incompleto: cadastroIncompleto(f),
      })),
    });
  })

  .get('/:id', exigirPermissao('consultar', 'cadastrarFornecedores'), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const fornecedor = id
      ? await db.select(camposLista).from(fornecedores).where(eq(fornecedores.id, id)).get()
      : undefined;
    if (!id || !fornecedor) return c.json({ erro: 'Fornecedor não encontrado.' }, 404);

    const [vinculos, outrasUnidades, padroes] = await Promise.all([
      db
        .select({ id: fornecedoresComerciais.comercialId })
        .from(fornecedoresComerciais)
        .where(eq(fornecedoresComerciais.fornecedorId, id)),
      db
        .select({
          id: fornecedores.id,
          razaoSocial: fornecedores.razaoSocial,
          cnpj: fornecedores.cnpj,
          cidade: fornecedores.cidade,
          uf: fornecedores.uf,
          filial: { codigo: filiais.codigo, nome: filiais.nome },
        })
        .from(fornecedores)
        .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
        .where(and(eq(fornecedores.raizCnpj, fornecedor.raizCnpj), ne(fornecedores.id, id)))
        .orderBy(asc(fornecedores.cnpj)),
      lerPadroes(db),
    ]);

    return c.json({
      padroes,
      fornecedor: {
        ...fornecedor,
        criadoEm: fornecedor.criadoEm.getTime(),
        comercialIds: vinculos.map((v) => v.id),
        incompleto: cadastroIncompleto(fornecedor),
      },
      outrasUnidades: outrasUnidades.map((u) => ({
        ...u,
        filial: u.filial?.codigo ? u.filial : null,
      })),
    });
  })

  .post(
    '/',
    exigirPermissao('cadastrarFornecedores'),
    validarJson(novoFornecedorSchema),
    async (c) => {
      const dados = c.req.valid('json');
      const db = criarDb(c.env.DB);
      const existente = await db
        .select({ id: fornecedores.id })
        .from(fornecedores)
        .where(eq(fornecedores.cnpj, dados.cnpj))
        .get();
      if (existente) {
        return c.json({ erro: 'Já existe um fornecedor com este CNPJ.', id: existente.id }, 409);
      }

      const { copiaContatosPadrao } = await lerConfiguracao(db, 'fornecedores');
      const criado = await db
        .insert(fornecedores)
        .values({
          ...dados,
          raizCnpj: raizCnpj(dados.cnpj),
          copiaContatos: copiaContatosPadrao,
          origem: 'manual',
        })
        .returning({ id: fornecedores.id })
        .get();
      await auditar(c, db, 'fornecedor.criado', criado.id, null, {
        ...dados,
        origem: 'manual',
      });
      await emitirWebhook(db, c.get('usuario'), [
        {
          evento: 'fornecedor.criado',
          dados: {
            id: criado.id,
            cnpj: dados.cnpj,
            razaoSocial: dados.razaoSocial,
            origem: 'manual',
          },
        },
      ]);
      return c.json({ id: criado.id }, 201);
    },
  )

  .patch(
    '/:id',
    exigirPermissao('cadastrarFornecedores'),
    validarJson(alteracaoFornecedorSchema),
    async (c) => {
      const id = lerId(c.req.param('id'));
      const db = criarDb(c.env.DB);
      const atual = id
        ? await db.select(camposLista).from(fornecedores).where(eq(fornecedores.id, id)).get()
        : undefined;
      if (!id || !atual) return c.json({ erro: 'Fornecedor não encontrado.' }, 404);

      const { dadosNota, comercialIds, camposPersonalizados, ...atendimento } = c.req.valid('json');
      if (dadosNota && atual.dadosDoXml) {
        return c.json(
          { erro: 'Os dados da nota fiscal vêm do XML e não podem ser alterados aqui.' },
          409,
        );
      }

      const problema = await conferirVinculos(
        db,
        id,
        atual.filialId,
        atendimento.filialId,
        comercialIds,
      );
      if (problema) return c.json({ erro: problema }, 400);
      const campos = camposPersonalizados
        ? await validarCampos(db, 'fornecedor', camposPersonalizados, atual.camposPersonalizados)
        : { ok: true as const, valores: atual.camposPersonalizados };
      if (!campos.ok) return c.json({ erro: campos.erro }, 400);

      const vinculosAntes = await db
        .select({ id: fornecedoresComerciais.comercialId })
        .from(fornecedoresComerciais)
        .where(eq(fornecedoresComerciais.fornecedorId, id));

      await db.batch([
        db
          .update(fornecedores)
          .set({
            ...atendimento,
            ...dadosNota,
            camposPersonalizados: campos.valores,
            atualizadoEm: new Date(),
          })
          .where(eq(fornecedores.id, id)),
        db.delete(fornecedoresComerciais).where(eq(fornecedoresComerciais.fornecedorId, id)),
        ...comercialIds.map((comercialId) =>
          db.insert(fornecedoresComerciais).values({ fornecedorId: id, comercialId }),
        ),
        auditar(
          c,
          db,
          'fornecedor.alterado',
          id,
          { ...atual, comercialIds: vinculosAntes.map((v) => v.id) },
          {
            ...atual,
            ...atendimento,
            ...dadosNota,
            comercialIds,
            camposPersonalizados: campos.valores,
          },
        ),
      ]);
      return c.json({ ok: true });
    },
  );

/** Padrões gerais usados nos resumos ("Padrão · 15 d"). */
async function lerPadroes(db: Db) {
  const [fornecedoresPadrao, alerta] = await Promise.all([
    lerConfiguracao(db, 'fornecedores'),
    lerConfiguracao(db, 'alertaNotaParada'),
  ]);
  return {
    freetimeDias: fornecedoresPadrao.freetimeDias,
    alertaPrazoDias: alerta.prazoDias,
    alertaFrequencia: alerta.frequencia,
  };
}

/** Filial nova precisa estar ativa; comerciais novos precisam existir e estar ativos. */
async function conferirVinculos(
  db: Db,
  fornecedorId: number,
  filialAtual: number | null,
  filialNova: number | null,
  comercialIds: number[],
) {
  if (filialNova != null && filialNova !== filialAtual) {
    const filial = await db
      .select({ ativa: filiais.ativa })
      .from(filiais)
      .where(eq(filiais.id, filialNova))
      .get();
    if (!filial) return 'Filial não encontrada.';
    if (!filial.ativa) return 'Esta filial está inativa. Escolha uma filial ativa.';
  }
  if (comercialIds.length) {
    const atuais = await db
      .select({ id: fornecedoresComerciais.comercialId })
      .from(fornecedoresComerciais)
      .where(eq(fornecedoresComerciais.fornecedorId, fornecedorId));
    const novos = comercialIds.filter((c) => !atuais.some((a) => a.id === c));
    if (novos.length) {
      const ativos = await db
        .select({ id: comerciais.id })
        .from(comerciais)
        .where(and(inArray(comerciais.id, novos), eq(comerciais.ativo, true)));
      if (ativos.length !== novos.length) return 'Escolha apenas comerciais ativos.';
    }
  }
  return null;
}

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: Record<string, unknown> | null,
  depois: Record<string, unknown>,
) {
  const quem = c.get('usuario')!;
  const campos = (f: Record<string, unknown>) => ({
    cnpj: f.cnpj,
    razaoSocial: f.razaoSocial,
    inscricaoEstadual: f.inscricaoEstadual,
    endereco: f.endereco,
    cidade: f.cidade,
    uf: f.uf,
    codigoHavan: f.codigoHavan,
    filialId: f.filialId,
    comercialIds: f.comercialIds,
    emails: f.emails,
    copiaContatos: f.copiaContatos,
    freetimeDias: f.freetimeDias,
    alerta: f.alerta,
    ativo: f.ativo,
    origem: f.origem,
    camposPersonalizados: f.camposPersonalizados,
  });
  return registrarAuditoria(db, {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    acao,
    entidade: 'fornecedor',
    entidadeId: String(id),
    antes: antes && campos(antes),
    depois: campos(depois),
    ip: c.req.header('cf-connecting-ip') ?? null,
  });
}
