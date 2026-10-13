import { and, asc, count, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import {
  ajustesVisaoSchema,
  atualizarVisaoSchema,
  filtrosVisaoSchema,
  LIMITE_CONTADORES_VISOES,
  LIMITE_VISOES_POR_USUARIO,
  novaVisaoSchema,
  ordemVisoesSchema,
  renomearVisaoSchema,
} from '@/shared/visoes';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { cargos, usuarios, visoes, visoesUsuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { contarNotasPorFiltros } from '../services/notas';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

const SEM_PERMISSAO_PUBLICAR =
  'Publicar para um cargo ou para todos exige a permissão "Publicar visões". Fale com o administrador.';
const NAO_ENCONTRADA = 'Visão não encontrada.';

type Usuario = NonNullable<AppEnv['Variables']['usuario']>;

/** Visões que a pessoa vê: as dela, as publicadas para todos e as do cargo dela. */
function visiveis(usuario: Usuario) {
  return or(
    eq(visoes.donoId, usuario.id),
    eq(visoes.alcance, 'todos'),
    and(eq(visoes.alcance, 'cargo'), eq(visoes.cargoId, usuario.cargo.id)),
  );
}

/**
 * Visões salvas da lista de notas (requisitos §16.2; rodada 8). Quem pode ver as notas cria as
 * suas; publicar para um cargo ou para todos exige "Publicar visões" (§5.2).
 */
export const rotasVisoes = new Hono<AppEnv>()
  .use(exigirPermissao('consultar', 'lancarNfd', 'lancamentoManual'))

  /** As visões que a pessoa vê, na ordem dela, e os cargos (para quem pode publicar). */
  .get('/', async (c) => {
    const usuario = c.get('usuario')!;
    const db = criarDb(c.env.DB);
    const linhas = await db
      .select({
        id: visoes.id,
        nome: visoes.nome,
        filtros: visoes.filtros,
        layout: visoes.layout,
        alcance: visoes.alcance,
        cargoId: visoes.cargoId,
        cargo: cargos.nome,
        donoId: visoes.donoId,
        dono: usuarios.nome,
        mostrarComoAba: visoesUsuarios.mostrarComoAba,
        favorito: visoesUsuarios.favorito,
        inicial: visoesUsuarios.inicial,
      })
      .from(visoes)
      .innerJoin(usuarios, eq(usuarios.id, visoes.donoId))
      .leftJoin(cargos, eq(cargos.id, visoes.cargoId))
      .leftJoin(
        visoesUsuarios,
        and(eq(visoesUsuarios.visaoId, visoes.id), eq(visoesUsuarios.usuarioId, usuario.id)),
      )
      .where(and(eq(visoes.tela, 'notas'), visiveis(usuario)))
      .orderBy(
        sql`${visoesUsuarios.ordem} is null`,
        asc(visoesUsuarios.ordem),
        asc(visoes.criadoEm),
        asc(visoes.id),
      );

    const podePublicar = usuario.permissoes.includes('publicarVisoes');
    const listaCargos = podePublicar
      ? await db.select({ id: cargos.id, nome: cargos.nome }).from(cargos).orderBy(asc(cargos.nome))
      : [];

    return c.json({
      visoes: linhas.map(({ donoId, ...v }) => ({
        ...v,
        filtros: filtrosVisaoSchema.parse(v.filtros ?? {}),
        minha: donoId === usuario.id,
        mostrarComoAba: v.mostrarComoAba ?? true,
        favorito: v.favorito ?? false,
        inicial: v.inicial ?? false,
      })),
      podePublicar,
      cargos: listaCargos,
    });
  })

  /**
   * Quantas notas cada aba de visão mostra (rodada 8: contador nas abas), numa só consulta. Só as
   * que aparecem como aba, até `LIMITE_CONTADORES_VISOES`.
   */
  .get('/contadores', async (c) => {
    const usuario = c.get('usuario')!;
    const db = criarDb(c.env.DB);
    const linhas = await db
      .select({ id: visoes.id, filtros: visoes.filtros })
      .from(visoes)
      .leftJoin(
        visoesUsuarios,
        and(eq(visoesUsuarios.visaoId, visoes.id), eq(visoesUsuarios.usuarioId, usuario.id)),
      )
      .where(
        and(
          eq(visoes.tela, 'notas'),
          visiveis(usuario),
          or(isNull(visoesUsuarios.mostrarComoAba), eq(visoesUsuarios.mostrarComoAba, true)),
        ),
      )
      .orderBy(
        sql`${visoesUsuarios.ordem} is null`,
        asc(visoesUsuarios.ordem),
        asc(visoes.criadoEm),
        asc(visoes.id),
      )
      .limit(LIMITE_CONTADORES_VISOES);
    const contadores = await contarNotasPorFiltros(
      db,
      linhas.map((v) => ({ id: v.id, filtros: filtrosVisaoSchema.parse(v.filtros ?? {}) })),
    );
    return c.json({ contadores });
  })

  /** Visões publicadas por todos (Painel Admin › Visões publicadas). */
  .get('/publicadas', exigirPermissao('publicarVisoes'), async (c) => {
    const lista = await criarDb(c.env.DB)
      .select({
        id: visoes.id,
        nome: visoes.nome,
        tela: visoes.tela,
        alcance: visoes.alcance,
        cargo: cargos.nome,
        dono: usuarios.nome,
        atualizadoEm: visoes.atualizadoEm,
      })
      .from(visoes)
      .innerJoin(usuarios, eq(usuarios.id, visoes.donoId))
      .leftJoin(cargos, eq(cargos.id, visoes.cargoId))
      .where(ne(visoes.alcance, 'eu'))
      .orderBy(asc(visoes.tela), asc(visoes.nome));
    return c.json({ visoes: lista });
  })

  .post('/', validarJson(novaVisaoSchema), async (c) => {
    const usuario = c.get('usuario')!;
    const dados = c.req.valid('json');
    const db = criarDb(c.env.DB);
    if (dados.alcance !== 'eu' && !usuario.permissoes.includes('publicarVisoes')) {
      return c.json({ erro: SEM_PERMISSAO_PUBLICAR }, 403);
    }
    const cargoId = dados.alcance === 'cargo' ? (dados.cargoId ?? null) : null;
    if (cargoId) {
      const cargo = await db.select({ id: cargos.id }).from(cargos).where(eq(cargos.id, cargoId));
      if (!cargo.length) return c.json({ erro: 'Cargo não encontrado.' }, 400);
    }
    const [{ total }] = await db
      .select({ total: count() })
      .from(visoes)
      .where(eq(visoes.donoId, usuario.id));
    if (total >= LIMITE_VISOES_POR_USUARIO) {
      return c.json(
        {
          erro: `Você já tem ${LIMITE_VISOES_POR_USUARIO} visões. Exclua uma que não usa mais para salvar outra.`,
        },
        409,
      );
    }

    const criada = await db
      .insert(visoes)
      .values({
        nome: dados.nome,
        tela: dados.tela,
        donoId: usuario.id,
        filtros: dados.filtros,
        layout: dados.layout,
        alcance: dados.alcance,
        cargoId,
      })
      .returning({ id: visoes.id })
      .get();

    // A nova entra no fim das abas da pessoa.
    const [{ maior }] = await db
      .select({ maior: sql<number | null>`max(${visoesUsuarios.ordem})` })
      .from(visoesUsuarios)
      .where(eq(visoesUsuarios.usuarioId, usuario.id));
    await db.batch([
      db.insert(visoesUsuarios).values({
        visaoId: criada.id,
        usuarioId: usuario.id,
        ordem: (maior ?? -1) + 1,
        mostrarComoAba: dados.mostrarComoAba,
        favorito: dados.favorito,
        inicial: dados.inicial,
      }),
      ...(dados.inicial ? [desmarcarInicial(db, usuario.id, criada.id)] : []),
      ...(dados.alcance !== 'eu'
        ? [auditar(c, db, 'visao.publicada', criada.id, null, { ...dados, cargoId })]
        : []),
    ]);
    return c.json({ id: criada.id }, 201);
  })

  /** Ordem das abas da pessoa (as que não vierem ficam no fim). */
  .put('/ordem', validarJson(ordemVisoesSchema), async (c) => {
    const usuario = c.get('usuario')!;
    const { ids } = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const permitidas = ids.length
      ? await db
          .select({ id: visoes.id })
          .from(visoes)
          .where(and(inArray(visoes.id, ids), visiveis(usuario)))
      : [];
    const validos = new Set(permitidas.map((v) => v.id));
    const ordenados = ids.filter((id) => validos.has(id));
    if (!ordenados.length) return c.json({ ok: true });
    const [primeira, ...demais] = ordenados.map((visaoId, ordem) =>
      db
        .insert(visoesUsuarios)
        .values({ visaoId, usuarioId: usuario.id, ordem })
        .onConflictDoUpdate({
          target: [visoesUsuarios.usuarioId, visoesUsuarios.visaoId],
          set: { ordem },
        }),
    );
    await db.batch([primeira, ...demais]);
    return c.json({ ok: true });
  })

  /** Ajustes da pessoa numa visão que ela vê: aba, favorito e visão inicial. */
  .patch('/:id/ajustes', validarJson(ajustesVisaoSchema), async (c) => {
    const usuario = c.get('usuario')!;
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const visao = id ? await buscar(db, id, usuario) : undefined;
    if (!id || !visao) return c.json({ erro: NAO_ENCONTRADA }, 404);
    const ajustes = c.req.valid('json');
    if (!Object.values(ajustes).some((v) => v !== undefined)) return c.json({ ok: true });
    await db.batch([
      db
        .insert(visoesUsuarios)
        .values({ visaoId: id, usuarioId: usuario.id, ...ajustes })
        .onConflictDoUpdate({
          target: [visoesUsuarios.usuarioId, visoesUsuarios.visaoId],
          set: ajustes,
        }),
      ...(ajustes.inicial ? [desmarcarInicial(db, usuario.id, id)] : []),
    ]);
    return c.json({ ok: true });
  })

  /** "Salvar alterações": troca os filtros, colunas, ordem e o modo da visão. Só quem criou. */
  .put('/:id/filtros', validarJson(atualizarVisaoSchema), async (c) => {
    const usuario = c.get('usuario')!;
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const visao = id ? await buscar(db, id, usuario) : undefined;
    if (!id || !visao) return c.json({ erro: NAO_ENCONTRADA }, 404);
    if (visao.donoId !== usuario.id) {
      return c.json(
        { erro: 'Só quem criou a visão pode mudar o que ela mostra. Salve como uma visão nova.' },
        403,
      );
    }
    const { filtros, layout } = c.req.valid('json');
    await db.batch([
      db.update(visoes).set({ filtros, layout, atualizadoEm: new Date() }).where(eq(visoes.id, id)),
      ...(visao.alcance !== 'eu'
        ? [
            auditar(
              c,
              db,
              'visao.alterada',
              id,
              { filtros: visao.filtros, layout: visao.layout },
              { filtros, layout },
            ),
          ]
        : []),
    ]);
    return c.json({ ok: true });
  })

  /** Renomear: só quem criou. */
  .patch('/:id', validarJson(renomearVisaoSchema), async (c) => {
    const usuario = c.get('usuario')!;
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const visao = id ? await buscar(db, id, usuario) : undefined;
    if (!id || !visao) return c.json({ erro: NAO_ENCONTRADA }, 404);
    if (visao.donoId !== usuario.id) {
      return c.json({ erro: 'Só quem criou a visão pode mudar o nome dela.' }, 403);
    }
    const { nome } = c.req.valid('json');
    await db.batch([
      db.update(visoes).set({ nome, atualizadoEm: new Date() }).where(eq(visoes.id, id)),
      ...(visao.alcance !== 'eu'
        ? [auditar(c, db, 'visao.renomeada', id, { nome: visao.nome }, { nome })]
        : []),
    ]);
    return c.json({ ok: true });
  })

  /**
   * Excluir: quem criou. Uma visão publicada também pode ser excluída por quem tem
   * "Publicar visões" (Painel Admin › Visões publicadas). Os outros só escondem a aba.
   */
  .delete('/:id', async (c) => {
    const usuario = c.get('usuario')!;
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const podePublicar = usuario.permissoes.includes('publicarVisoes');
    const visao = id
      ? await db
          .select({
            nome: visoes.nome,
            donoId: visoes.donoId,
            alcance: visoes.alcance,
            cargoId: visoes.cargoId,
          })
          .from(visoes)
          .where(eq(visoes.id, id))
          .get()
      : undefined;
    const minha = visao?.donoId === usuario.id;
    const publicada = visao && visao.alcance !== 'eu';
    if (!id || !visao || (!minha && !publicada)) return c.json({ erro: NAO_ENCONTRADA }, 404);
    if (!minha && !podePublicar) {
      return c.json(
        { erro: 'Só quem criou pode excluir esta visão. Você pode escondê-la das suas abas.' },
        403,
      );
    }
    await db.batch([
      db.delete(visoes).where(eq(visoes.id, id)),
      ...(publicada ? [auditar(c, db, 'visao.excluida', id, visao, null)] : []),
    ]);
    return c.json({ ok: true });
  });

function buscar(db: Db, id: number, usuario: Usuario) {
  return db
    .select({
      nome: visoes.nome,
      donoId: visoes.donoId,
      alcance: visoes.alcance,
      filtros: visoes.filtros,
      layout: visoes.layout,
    })
    .from(visoes)
    .where(and(eq(visoes.id, id), visiveis(usuario)))
    .get();
}

/** Só uma visão inicial por pessoa: desmarca as outras. */
function desmarcarInicial(db: Db, usuarioId: number, excetoId: number) {
  return db
    .update(visoesUsuarios)
    .set({ inicial: false })
    .where(
      and(
        eq(visoesUsuarios.usuarioId, usuarioId),
        eq(visoesUsuarios.inicial, true),
        ne(visoesUsuarios.visaoId, excetoId),
      ),
    );
}

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: unknown,
  depois: unknown,
) {
  const quem = c.get('usuario')!;
  return registrarAuditoria(db, {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    acao,
    entidade: 'visao',
    entidadeId: String(id),
    antes,
    depois,
    ip: c.req.header('cf-connecting-ip') ?? null,
  });
}
