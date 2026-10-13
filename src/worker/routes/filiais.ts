import { and, asc, count, desc, eq, ne, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { filialSchema, type DadosFilial } from '@/shared/filiais';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { filiais, fornecedores } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

/**
 * Filiais (requisitos §6.1; rodada 3b). Consulta com "Consultar", "Filiais, comerciais e
 * e-mails fixos" ou "Cadastrar fornecedores" (escolhe a filial do fornecedor); alterações só
 * com "Filiais, comerciais e e-mails fixos". Não há exclusão: inativa-se.
 */
export const rotasFiliais = new Hono<AppEnv>()
  .get(
    '/',
    exigirPermissao('consultar', 'cadastrarFiliais', 'cadastrarFornecedores'),
    async (c) => {
      const lista = await criarDb(c.env.DB)
        .select({
          id: filiais.id,
          codigo: filiais.codigo,
          nome: filiais.nome,
          cnpj: filiais.cnpj,
          endereco: filiais.endereco,
          cidade: filiais.cidade,
          uf: filiais.uf,
          emails: filiais.emails,
          matriz: filiais.matriz,
          ativa: filiais.ativa,
          fornecedores: sql<number>`(select count(*) from ${fornecedores} where ${fornecedores.filialId} = ${filiais.id} and ${fornecedores.ativo} = 1)`,
        })
        .from(filiais)
        .orderBy(desc(filiais.matriz), desc(filiais.ativa), asc(filiais.codigo));
      return c.json({ filiais: lista });
    },
  )

  .post('/', exigirPermissao('cadastrarFiliais'), validarJson(filialSchema), async (c) => {
    const dados = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const conflito = await verificarConflitos(db, dados);
    if (conflito) return c.json({ erro: conflito }, 409);

    const insercao = db.insert(filiais).values(dados).returning({ id: filiais.id });
    // Só uma Matriz: a anterior é desmarcada antes, no mesmo lote.
    const [criada] = dados.matriz
      ? (await db.batch([desmarcarMatriz(db), insercao]))[1]
      : await insercao;
    await auditar(c, db, 'filial.criada', criada.id, null, dados);
    return c.json({ id: criada.id }, 201);
  })

  .patch('/:id', exigirPermissao('cadastrarFiliais'), validarJson(filialSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id ? await db.select().from(filiais).where(eq(filiais.id, id)).get() : undefined;
    if (!id || !atual) return c.json({ erro: 'Filial não encontrada.' }, 404);

    const dados = c.req.valid('json');
    if (atual.matriz && !dados.matriz) {
      return c.json(
        { erro: 'Esta é a Matriz. Para trocar, marque outra filial como Matriz.' },
        409,
      );
    }
    const conflito = await verificarConflitos(db, dados, id);
    if (conflito) return c.json({ erro: conflito }, 409);

    // Filial que atende fornecedores ativos não pode ser inativada (rodada 3b).
    if (atual.ativa && !dados.ativa) {
      const atendidos = await contarFornecedores(db, id);
      if (atendidos > 0) {
        const quantos =
          atendidos === 1 ? '1 fornecedor é atendido' : `${atendidos} fornecedores são atendidos`;
        return c.json(
          {
            erro: `${quantos} por esta filial. Para inativar, transfira-os antes para outra filial.`,
          },
          409,
        );
      }
    }

    await db.batch([
      auditar(c, db, 'filial.alterada', id, atual, dados),
      ...(dados.matriz && !atual.matriz ? [desmarcarMatriz(db)] : []),
      db
        .update(filiais)
        .set({ ...dados, atualizadoEm: new Date() })
        .where(eq(filiais.id, id)),
    ]);
    return c.json({ ok: true });
  });

async function contarFornecedores(db: Db, filialId: number) {
  const linha = await db
    .select({ total: count() })
    .from(fornecedores)
    .where(and(eq(fornecedores.filialId, filialId), eq(fornecedores.ativo, true)))
    .get();
  return linha?.total ?? 0;
}

function desmarcarMatriz(db: Db) {
  return db.update(filiais).set({ matriz: false }).where(eq(filiais.matriz, true));
}

async function verificarConflitos(db: Db, dados: DadosFilial, excetoId?: number) {
  const outra = excetoId ? ne(filiais.id, excetoId) : undefined;
  const mesmoCodigo = await db
    .select({ id: filiais.id })
    .from(filiais)
    .where(and(eq(sql`lower(${filiais.codigo})`, dados.codigo.toLowerCase()), outra))
    .get();
  if (mesmoCodigo) return 'Já existe uma filial com este código.';
  const mesmoCnpj = await db
    .select({ id: filiais.id })
    .from(filiais)
    .where(and(eq(filiais.cnpj, dados.cnpj), outra))
    .get();
  if (mesmoCnpj) return 'Já existe uma filial com este CNPJ.';
  return null;
}

type FilialAuditavel = Omit<DadosFilial, 'uf'> & { uf: string };

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: FilialAuditavel | null,
  depois: FilialAuditavel,
) {
  const quem = c.get('usuario')!;
  const campos = (f: FilialAuditavel) => ({
    codigo: f.codigo,
    nome: f.nome,
    cnpj: f.cnpj,
    endereco: f.endereco,
    cidade: f.cidade,
    uf: f.uf,
    emails: f.emails,
    matriz: f.matriz,
    ativa: f.ativa,
  });
  return registrarAuditoria(db, {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    acao,
    entidade: 'filial',
    entidadeId: String(id),
    antes: antes && campos(antes),
    depois: campos(depois),
    ip: c.req.header('cf-connecting-ip') ?? null,
  });
}
