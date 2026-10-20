import { and, asc, desc, eq, gte, inArray, isNull, lt, not, or, sql, type SQL } from 'drizzle-orm';
import { Hono } from 'hono';
import { validator } from 'hono/validator';
import {
  ACOES_ACESSO,
  AUDITORIA_MAXIMO_EXPORTACAO,
  AUDITORIA_POR_PAGINA,
  acoesPeloNome,
  diferencas,
  filtrosAuditoriaSchema,
  intervaloDoPeriodo,
  ocultarSegredos,
  rotuloAcao,
  rotuloEntidade,
  rotuloRegistro,
  SUFIXO_EXPORTACAO,
  tipoDaAcao,
  type FiltrosAuditoria,
} from '@/shared/auditoria';
import { gerarCsv } from '@/shared/csv';
import { formatarNumeroNota } from '@/shared/formatacao';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import {
  auditoria,
  cargos,
  comerciais,
  empresasEmissoras,
  filiais,
  fornecedores,
  notas,
  usuarios,
} from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import type { AppEnv } from '../tipos';

/** Condições do filtro (período, tipo, quem, registro e busca). */
function condicoes(f: FiltrosAuditoria): SQL | undefined {
  const lista: (SQL | undefined)[] = [];
  const { desde, ate } = intervaloDoPeriodo(f);
  if (desde != null) lista.push(gte(auditoria.ocorridoEm, new Date(desde)));
  if (ate != null) lista.push(lt(auditoria.ocorridoEm, new Date(ate)));

  const exportacao = sql`${auditoria.acao} like ${'%' + SUFIXO_EXPORTACAO}`;
  if (f.tipo === 'acessos') lista.push(inArray(auditoria.acao, [...ACOES_ACESSO]));
  if (f.tipo === 'exportacoes') lista.push(exportacao);
  if (f.tipo === 'alteracoes')
    lista.push(and(not(inArray(auditoria.acao, [...ACOES_ACESSO])), not(exportacao)));

  if (f.usuario === 'sistema') lista.push(isNull(auditoria.usuarioId));
  else if (f.usuario) lista.push(eq(auditoria.usuarioId, Number(f.usuario)));

  if (f.registro) lista.push(eq(auditoria.entidade, f.registro));

  if (f.busca) {
    const termo = f.busca.toLowerCase();
    const contem = (coluna: SQL) => sql`instr(lower(coalesce(${coluna}, '')), ${termo}) > 0`;
    const acoes = acoesPeloNome(f.busca);
    lista.push(
      or(
        contem(sql`${auditoria.usuarioNome}`),
        contem(sql`${auditoria.usuarioEmail}`),
        contem(sql`${auditoria.acao}`),
        contem(sql`${auditoria.entidade}`),
        contem(sql`${auditoria.entidadeId}`),
        // Nunca no "antes e depois": lá pode haver segredo, e a busca viraria um jeito de
        // adivinhá-lo letra por letra, mesmo com a tela escondendo o valor.
        acoes.length ? inArray(auditoria.acao, acoes) : undefined,
      ),
    );
  }
  return and(...lista);
}

type Linha = typeof auditoria.$inferSelect;

/** Tabelas com nome legível para cada tipo de registro (para "Registro" na tela e no CSV). */
async function nomesDosRegistros(db: Db, linhas: Linha[]) {
  const ids = (entidades: string[]) => [
    ...new Set(
      linhas
        .filter(
          (l) => l.entidade && entidades.includes(l.entidade) && /^\d+$/.test(l.entidadeId ?? ''),
        )
        .map((l) => Number(l.entidadeId)),
    ),
  ];
  const buscar = async (
    entidades: string[],
    consulta: (ids: number[]) => Promise<{ id: number; nome: string }[]>,
  ) => {
    // D1 aceita até 100 valores por consulta.
    const lista = ids(entidades);
    const achados: { id: number; nome: string }[] = [];
    for (let i = 0; i < lista.length; i += 90)
      achados.push(...(await consulta(lista.slice(i, i + 90))));
    return entidades.flatMap((e) => achados.map((a) => [`${e}:${a.id}`, a.nome] as const));
  };
  const pares = await Promise.all([
    buscar(['nota', 'nota-xml', 'nota-danfe'], async (lista) =>
      (
        await db
          .select({ id: notas.id, numero: notas.numero })
          .from(notas)
          .where(inArray(notas.id, lista))
      ).map((n) => ({ id: n.id, nome: formatarNumeroNota(n.numero) })),
    ),
    buscar(['fornecedor'], (lista) =>
      db
        .select({ id: fornecedores.id, nome: fornecedores.razaoSocial })
        .from(fornecedores)
        .where(inArray(fornecedores.id, lista)),
    ),
    buscar(['filial'], (lista) =>
      db
        .select({
          id: filiais.id,
          nome: sql<string>`${filiais.codigo} || ' · ' || ${filiais.nome}`,
        })
        .from(filiais)
        .where(inArray(filiais.id, lista)),
    ),
    buscar(['comercial'], (lista) =>
      db
        .select({ id: comerciais.id, nome: comerciais.nome })
        .from(comerciais)
        .where(inArray(comerciais.id, lista)),
    ),
    buscar(['usuario'], (lista) =>
      db
        .select({
          id: usuarios.id,
          nome: sql<string>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
        })
        .from(usuarios)
        .where(inArray(usuarios.id, lista)),
    ),
    buscar(['cargo'], (lista) =>
      db.select({ id: cargos.id, nome: cargos.nome }).from(cargos).where(inArray(cargos.id, lista)),
    ),
    buscar(['empresa-emissora'], (lista) =>
      db
        .select({ id: empresasEmissoras.id, nome: empresasEmissoras.razaoSocial })
        .from(empresasEmissoras)
        .where(inArray(empresasEmissoras.id, lista)),
    ),
  ]);
  return new Map(pares.flat());
}

/** Linha pronta para a tela: segredos fora, nome da ação e do registro. */
function paraTela(l: Linha, nomes: Map<string, string>) {
  const antes = ocultarSegredos(l.antes) ?? null;
  const depois = ocultarSegredos(l.depois) ?? null;
  return {
    id: l.id,
    ocorridoEm: l.ocorridoEm.getTime(),
    quem:
      l.usuarioId == null && !l.usuarioNome
        ? '(sistema)'
        : l.usuarioNome || l.usuarioEmail || '(sistema)',
    email: l.usuarioEmail,
    semUsuario: l.usuarioId == null,
    acao: l.acao,
    acaoTexto: rotuloAcao(l.acao),
    tipo: tipoDaAcao(l.acao),
    entidade: l.entidade,
    entidadeId: l.entidadeId,
    registro: rotuloRegistro({
      acao: l.acao,
      entidade: l.entidade,
      entidadeId: l.entidadeId,
      nome: nomes.get(`${l.entidade}:${l.entidadeId}`),
      antes,
      depois,
    }),
    antes: antes as Record<string, unknown> | null,
    depois: depois as Record<string, unknown> | null,
    ip: l.ip,
  };
}

const FUSO = { timeZone: 'America/Sao_Paulo' } as const;

function dataHora(ms: number) {
  const d = new Date(ms);
  return `${d.toLocaleDateString('pt-BR', FUSO)} ${d.toLocaleTimeString('pt-BR', { ...FUSO, hour: '2-digit', minute: '2-digit' })}`;
}

/**
 * Auditoria (requisitos §14 e §19.4; rodada 3c, tela 1): quem fez o quê, quando, e o valor antes
 * e depois. Acessos, exportações e alterações, com filtros, detalhe e exportação em CSV (que
 * também fica registrada). Segredos nunca saem daqui.
 */
export const rotasAuditoria = new Hono<AppEnv>()
  .use(exigirPermissao('auditoria'))

  .get(
    '/',
    validator('query', (valor) => filtrosAuditoriaSchema.parse(valor)),
    async (c) => {
      const filtros = c.req.valid('query');
      const db = criarDb(c.env.DB);
      const onde = condicoes(filtros);
      const [linhas, [{ total }], pessoas, entidades] = await Promise.all([
        db
          .select()
          .from(auditoria)
          .where(onde)
          .orderBy(desc(auditoria.ocorridoEm), desc(auditoria.id))
          .limit(AUDITORIA_POR_PAGINA)
          .offset((filtros.pagina - 1) * AUDITORIA_POR_PAGINA)
          .all(),
        db
          .select({ total: sql<number>`count(*)` })
          .from(auditoria)
          .where(onde),
        db
          .select({
            id: usuarios.id,
            nome: sql<string>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
          })
          .from(usuarios)
          .orderBy(asc(sql`lower(coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email}))`)),
        db
          .selectDistinct({ entidade: auditoria.entidade })
          .from(auditoria)
          .where(sql`${auditoria.entidade} is not null and ${auditoria.entidade} != ''`),
      ]);
      const nomes = await nomesDosRegistros(db, linhas);
      return c.json({
        registros: linhas.map((l) => paraTela(l, nomes)),
        total,
        porPagina: AUDITORIA_POR_PAGINA,
        usuarios: pessoas,
        registrosTipos: entidades
          .map((e) => ({ valor: e.entidade!, nome: rotuloEntidade(e.entidade) }))
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      });
    },
  )

  /**
   * Exporta o que o filtro mostra (até `AUDITORIA_MAXIMO_EXPORTACAO` registros) em CSV, uma linha
   * por campo alterado. Exige também a permissão `exportar`, e a exportação fica na auditoria.
   */
  .get(
    '/exportar',
    exigirPermissao('exportar'),
    validator('query', (valor) => filtrosAuditoriaSchema.parse(valor)),
    async (c) => {
      const { pagina: _pagina, ...filtros } = c.req.valid('query');
      const db = criarDb(c.env.DB);
      const linhas = await db
        .select()
        .from(auditoria)
        .where(condicoes({ ...filtros, pagina: 1 }))
        .orderBy(desc(auditoria.ocorridoEm), desc(auditoria.id))
        .limit(AUDITORIA_MAXIMO_EXPORTACAO)
        .all();
      const nomes = await nomesDosRegistros(db, linhas);
      const csv = gerarCsv(
        ['Quando', 'Quem', 'E-mail', 'Ação', 'Registro', 'Campo', 'De', 'Para', 'IP'],
        linhas.flatMap((l) => {
          const r = paraTela(l, nomes);
          const base = [dataHora(r.ocorridoEm), r.quem, r.email ?? '', r.acaoTexto, r.registro];
          const mudancas = diferencas(r.antes, r.depois);
          if (!mudancas.length) return [[...base, '', '', '', r.ip ?? '']];
          return mudancas.map((m) => [...base, m.campo, m.de, m.para, r.ip ?? '']);
        }),
      );
      const quem = c.get('usuario')!;
      await registrarAuditoria(db, {
        usuarioId: quem.id,
        usuarioEmail: quem.email,
        usuarioNome: quem.nome,
        acao: 'dados.exportou',
        entidade: 'auditoria',
        entidadeId: null,
        depois: { formato: 'csv', linhas: linhas.length, filtros },
        ip: c.req.header('cf-connecting-ip') ?? null,
      });
      return c.body(csv, 200, {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="auditoria-${new Date().toISOString().slice(0, 10)}.csv"`,
        'cache-control': 'no-store',
      });
    },
  );
