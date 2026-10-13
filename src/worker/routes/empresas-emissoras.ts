import { and, asc, eq, ne } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import {
  empresaEmissoraSchema,
  empresasEmUso,
  type DadosEmpresaEmissora,
} from '@/shared/empresas-emissoras';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { empresasEmissoras } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

const ERRO_CNPJ = 'Já existe uma empresa com este CNPJ.';

const campos = {
  id: empresasEmissoras.id,
  razaoSocial: empresasEmissoras.razaoSocial,
  papel: empresasEmissoras.papel,
  cnpj: empresasEmissoras.cnpj,
  inscricaoEstadual: empresasEmissoras.inscricaoEstadual,
  endereco: empresasEmissoras.endereco,
  cidade: empresasEmissoras.cidade,
  uf: empresasEmissoras.uf,
  telefone: empresasEmissoras.telefone,
  email: empresasEmissoras.email,
};

/** Empresas emissoras (requisitos §6.7; rodada 3b). Exige "Painel Admin (configurações)". */
export const rotasEmpresasEmissoras = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))

  .get('/', async (c) => {
    const lista = await criarDb(c.env.DB)
      .select(campos)
      .from(empresasEmissoras)
      .orderBy(asc(empresasEmissoras.id));
    return c.json({ empresas: lista });
  })

  .post('/', validarJson(empresaEmissoraSchema), async (c) => {
    const dados = c.req.valid('json');
    const db = criarDb(c.env.DB);
    if (await cnpjEmUso(db, dados.cnpj)) return c.json({ erro: ERRO_CNPJ }, 409);
    const criada = await db
      .insert(empresasEmissoras)
      .values(dados)
      .returning({ id: empresasEmissoras.id })
      .get();
    await auditar(c, db, 'empresa-emissora.criada', criada.id, null, dados);
    return c.json({ id: criada.id }, 201);
  })

  .patch('/:id', validarJson(empresaEmissoraSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id
      ? await db.select(campos).from(empresasEmissoras).where(eq(empresasEmissoras.id, id)).get()
      : undefined;
    if (!id || !atual) return c.json({ erro: 'Empresa não encontrada.' }, 404);
    const dados = c.req.valid('json');
    if (await cnpjEmUso(db, dados.cnpj, id)) return c.json({ erro: ERRO_CNPJ }, 409);
    await db.batch([
      db
        .update(empresasEmissoras)
        .set({ ...dados, atualizadoEm: new Date() })
        .where(eq(empresasEmissoras.id, id)),
      auditar(c, db, 'empresa-emissora.alterada', id, atual, dados),
    ]);
    return c.json({ ok: true });
  })

  .delete('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id
      ? await db.select(campos).from(empresasEmissoras).where(eq(empresasEmissoras.id, id)).get()
      : undefined;
    if (!id || !atual) return c.json({ erro: 'Empresa não encontrada.' }, 404);
    const uso = await lerConfiguracao(db, 'documentosEmpresas');
    if (empresasEmUso(uso).includes(id)) {
      return c.json(
        { erro: 'Esta empresa aparece em documentos. Troque-a em "Uso em cada documento" antes.' },
        409,
      );
    }
    await db.batch([
      db.delete(empresasEmissoras).where(eq(empresasEmissoras.id, id)),
      auditar(c, db, 'empresa-emissora.excluida', id, atual, null),
    ]);
    return c.json({ ok: true });
  });

async function cnpjEmUso(db: Db, cnpj: string, excetoId?: number) {
  const repetida = await db
    .select({ id: empresasEmissoras.id })
    .from(empresasEmissoras)
    .where(
      and(
        eq(empresasEmissoras.cnpj, cnpj),
        excetoId ? ne(empresasEmissoras.id, excetoId) : undefined,
      ),
    )
    .get();
  return Boolean(repetida);
}

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: (DadosEmpresaEmissora & { id?: number }) | Record<string, unknown> | null,
  depois: DadosEmpresaEmissora | null,
) {
  const quem = c.get('usuario')!;
  return registrarAuditoria(db, {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    acao,
    entidade: 'empresa-emissora',
    entidadeId: String(id),
    antes,
    depois,
    ip: c.req.header('cf-connecting-ip') ?? null,
  });
}
