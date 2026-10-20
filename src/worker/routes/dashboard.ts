import { asc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { validator } from 'hono/validator';
import {
  blocoPorId,
  intervaloDoPeriodo,
  IDS_BLOCOS,
  pedidoDashboardSchema,
  PERIODOS_DASHBOARD,
  periodoDoUsuario,
  type IdBloco,
  type PeriodoDashboard,
} from '@/shared/dashboard';
import { criarDb } from '../db/cliente';
import { filiais, fornecedores } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { CALCULOS_SITUACAO, criarContexto } from '../services/dashboard';
import { consumo, produtividade } from '../services/dashboard-admin';
import { CALCULOS_ANALISE } from '../services/dashboard-analise';
import { fichaDoFornecedor } from '../services/dashboard-fornecedor';
import type { AppEnv } from '../tipos';

type ContextoCompleto = Awaited<ReturnType<typeof criarContexto>> & {
  intervalo: ReturnType<typeof intervaloDoPeriodo>;
};

const CALCULOS = { ...CALCULOS_SITUACAO, ...CALCULOS_ANALISE } as Record<
  IdBloco,
  (ctx: ContextoCompleto) => Promise<unknown>
>;

const periodoDaQuery = (valor: string | undefined): PeriodoDashboard =>
  (PERIODOS_DASHBOARD as readonly string[]).includes(valor ?? '')
    ? (valor as PeriodoDashboard)
    : 'mes-atual';

/** Dashboard, ficha do fornecedor, produtividade e consumo (requisitos §13). */
export const rotasDashboard = new Hono<AppEnv>()
  /**
   * Blocos de uma visão (situação agora ou análise do período), com os filtros. Só os blocos
   * pedidos são calculados; sem lista, todos os da visão. Sem período, vale o padrão do usuário.
   */
  .get(
    '/',
    exigirPermissao('consultar'),
    validator('query', (valor) => pedidoDashboardSchema.parse(valor)),
    async (c) => {
      const { visao, periodo: pedido, blocos, ...filtros } = c.req.valid('query');
      const periodo = pedido ?? periodoDoUsuario(c.get('usuario')?.preferencias.dashboard.periodo);
      const intervalo = intervaloDoPeriodo(periodo);
      const ctx = { ...(await criarContexto(criarDb(c.env.DB), filtros)), intervalo };
      const ids = (blocos.length ? blocos : IDS_BLOCOS).filter(
        (id) => blocoPorId(id).visao === visao,
      );
      const resultados = await Promise.all(ids.map((id) => CALCULOS[id](ctx)));
      return c.json({
        visao,
        periodo,
        intervalo: { rotulo: intervalo.rotulo, rotuloAnterior: intervalo.rotuloAnterior },
        atualizadoEm: ctx.agora,
        // Formato de cada bloco: ver `src/client/features/dashboard/tipos.ts`.
        blocos: Object.fromEntries(ids.map((id, i) => [id, resultados[i]])) as Record<
          string,
          unknown
        >,
      });
    },
  )

  /** Opções dos filtros: filiais, fornecedores e empresas (raiz do CNPJ com mais de uma unidade). */
  .get('/opcoes', exigirPermissao('consultar'), async (c) => {
    const db = criarDb(c.env.DB);
    const [listaFiliais, listaFornecedores] = await Promise.all([
      db
        .select({ id: filiais.id, codigo: filiais.codigo, nome: filiais.nome })
        .from(filiais)
        .where(eq(filiais.ativa, true))
        .orderBy(asc(filiais.codigo))
        .all(),
      db
        .select({
          id: fornecedores.id,
          razaoSocial: fornecedores.razaoSocial,
          raizCnpj: fornecedores.raizCnpj,
        })
        .from(fornecedores)
        .where(eq(fornecedores.ativo, true))
        .orderBy(asc(fornecedores.razaoSocial))
        .all(),
    ]);
    const porRaiz = new Map<string, string[]>();
    for (const f of listaFornecedores) {
      porRaiz.set(f.raizCnpj, [...(porRaiz.get(f.raizCnpj) ?? []), f.razaoSocial]);
    }
    return c.json({
      filiais: listaFiliais,
      fornecedores: listaFornecedores,
      empresas: [...porRaiz]
        .filter(([, nomes]) => nomes.length > 1)
        .map(([raiz, nomes]) => ({ raiz, nome: nomes[0], unidades: nomes.length })),
    });
  })

  /** Ficha do fornecedor (requisitos §13.3). */
  .get('/fornecedores/:id', exigirPermissao('consultar', 'cadastrarFornecedores'), async (c) => {
    const id = Number(c.req.param('id'));
    const ficha =
      Number.isInteger(id) && id > 0 ? await fichaDoFornecedor(criarDb(c.env.DB), id) : null;
    if (!ficha) {
      return c.json({ erro: 'Fornecedor não encontrado. Confira o endereço da página.' }, 404);
    }
    return c.json(ficha);
  })

  /** Painel Admin › Produtividade (requisitos §13.5). */
  .get('/produtividade', exigirPermissao('painelAdmin'), async (c) =>
    c.json(await produtividade(criarDb(c.env.DB), periodoDaQuery(c.req.query('periodo')))),
  )

  /** Painel Admin › Consumo dos serviços (requisitos §13.5). */
  .get('/consumo', exigirPermissao('painelAdmin'), async (c) =>
    c.json(await consumo(criarDb(c.env.DB))),
  );
