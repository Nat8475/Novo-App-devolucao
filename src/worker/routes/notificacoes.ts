import { Hono } from 'hono';
import { and, count, desc, eq, inArray, isNull, lt } from 'drizzle-orm';
import {
  filtroNotificacoesSchema,
  marcarLidasSchema,
  tiposDoFiltro,
  tiposNoSininho,
} from '@/shared/notificacoes';
import { resolverPreferencias } from '@/shared/preferencias';
import { criarDb, naLista, type Db } from '../db/cliente';
import { notificacoes, usuarios } from '../db/schema';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Notificações por vez na lista. */
const POR_PAGINA = 30;

/** Não lidas dos tipos que a pessoa vê no sininho (índice parcial `notificacoes_nao_lidas`). */
async function contarNaoLidas(db: Db, usuarioId: number, preferencias: unknown) {
  const tipos = tiposNoSininho(resolverPreferencias(preferencias).notificacoes);
  if (!tipos.length) return 0;
  const [{ total }] = await db
    .select({ total: count() })
    .from(notificacoes)
    .where(
      and(
        eq(notificacoes.usuarioId, usuarioId),
        isNull(notificacoes.lidaEm),
        inArray(notificacoes.tipo, tipos),
      ),
    );
  return total;
}

/**
 * Central de notificações de cada usuário (requisitos §11.3): só as próprias e só dos tipos que a
 * pessoa quer ver no sininho (as pedidas só por e-mail ficam fora).
 */
export const rotasNotificacoes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const usuario = c.get('usuario')!;
    const { filtro, antesDe } = filtroNotificacoesSchema.parse({
      filtro: c.req.query('filtro'),
      antesDe: c.req.query('antesDe'),
    });
    const prefs = resolverPreferencias(usuario.preferencias);
    const tipos = tiposDoFiltro(filtro, tiposNoSininho(prefs.notificacoes));
    const db = criarDb(c.env.DB);
    const [linhas, naoLidas] = await Promise.all([
      tipos.length
        ? db
            .select({
              id: notificacoes.id,
              tipo: notificacoes.tipo,
              texto: notificacoes.texto,
              link: notificacoes.link,
              lidaEm: notificacoes.lidaEm,
              criadoEm: notificacoes.criadoEm,
              autorNome: usuarios.nome,
              autorFoto: usuarios.fotoUrl,
            })
            .from(notificacoes)
            .leftJoin(usuarios, eq(usuarios.id, notificacoes.autorId))
            .where(
              and(
                eq(notificacoes.usuarioId, usuario.id),
                inArray(notificacoes.tipo, tipos),
                antesDe ? lt(notificacoes.id, antesDe) : undefined,
              ),
            )
            .orderBy(desc(notificacoes.id))
            .limit(POR_PAGINA + 1)
            .all()
        : [],
      contarNaoLidas(db, usuario.id, usuario.preferencias),
    ]);
    // O resumo por e-mail aparece no rodapé da lista (rodada 5).
    const comResumo = Object.values(prefs.notificacoes).some((canal) => canal?.email === 'resumo');
    return c.json({
      notificacoes: linhas.slice(0, POR_PAGINA).map(({ lidaEm, criadoEm, ...n }) => ({
        ...n,
        lida: lidaEm != null,
        criadoEm: criadoEm.getTime(),
      })),
      temMais: linhas.length > POR_PAGINA,
      naoLidas,
      resumoHorario: comResumo ? prefs.resumoHorario : null,
    });
  })

  /** Contagem do sininho. */
  .get('/contagem', async (c) => {
    const usuario = c.get('usuario')!;
    const naoLidas = await contarNaoLidas(criarDb(c.env.DB), usuario.id, usuario.preferencias);
    return c.json({ naoLidas });
  })

  /** Marca como lidas as escolhidas ou, sem `ids`, todas. */
  .post('/lidas', validarJson(marcarLidasSchema), async (c) => {
    const usuario = c.get('usuario')!;
    const { ids } = c.req.valid('json');
    await criarDb(c.env.DB)
      .update(notificacoes)
      .set({ lidaEm: new Date() })
      .where(
        and(
          eq(notificacoes.usuarioId, usuario.id),
          isNull(notificacoes.lidaEm),
          ids ? naLista(notificacoes.id, ids) : undefined,
        ),
      );
    return c.json({ ok: true });
  });
