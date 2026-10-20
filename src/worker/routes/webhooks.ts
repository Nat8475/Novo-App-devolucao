import { and, desc, eq, lt } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { validator } from 'hono/validator';
import { DADOS_TESTE, EVENTO_TESTE, montarMensagem, webhookSchema } from '@/shared/webhooks';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import { webhooks, webhooksEntregas } from '../db/schema';
import { cifrar, ErroCriptografia } from '../cripto';
import { exigirPermissao } from '../middleware/sessao';
import { enviarEntrega, novoEventoId } from '../services/webhooks';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

const NAO_ENCONTRADO = 'Webhook não encontrado.';
/** Entregas por página no histórico. */
const PAGINA_HISTORICO = 30;

const campos = {
  id: webhooks.id,
  nome: webhooks.nome,
  url: webhooks.url,
  ligado: webhooks.ligado,
  eventos: webhooks.eventos,
  segredoUltimos4: webhooks.segredoUltimos4,
};

const camposEntrega = {
  id: webhooksEntregas.id,
  evento: webhooksEntregas.evento,
  eventoId: webhooksEntregas.eventoId,
  mensagem: webhooksEntregas.mensagem,
  situacao: webhooksEntregas.situacao,
  tentativas: webhooksEntregas.tentativas,
  proximaTentativaEm: webhooksEntregas.proximaTentativaEm,
  ultimaTentativaEm: webhooksEntregas.ultimaTentativaEm,
  statusHttp: webhooksEntregas.statusHttp,
  resposta: webhooksEntregas.resposta,
  erro: webhooksEntregas.erro,
  duracaoMs: webhooksEntregas.duracaoMs,
  criadoEm: webhooksEntregas.criadoEm,
};

/** Webhooks de saída (requisitos §17.1; rodada 5, tela 4.3). Exige "Painel Admin". */
export const rotasWebhooks = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))

  .get('/', async (c) => {
    const lista = await criarDb(c.env.DB).select(campos).from(webhooks).orderBy(webhooks.id);
    return c.json({ webhooks: lista });
  })

  .post('/', validarJson(webhookSchema), async (c) => {
    const { segredo, ...dados } = c.req.valid('json');
    if (!segredo) return c.json({ erro: 'Informe a chave secreta.' }, 400);
    const db = criarDb(c.env.DB);
    const cifrado = await cifrarSegredo(c, segredo);
    if ('erro' in cifrado) return c.json({ erro: cifrado.erro }, 503);
    const criado = await db
      .insert(webhooks)
      .values({ ...dados, ...cifrado, criadoPor: c.get('usuario')!.id })
      .returning({ id: webhooks.id })
      .get();
    await auditar(c, db, 'webhook.criado', criado.id, null, {
      ...dados,
      segredoUltimos4: cifrado.segredoUltimos4,
    });
    return c.json({ id: criado.id }, 201);
  })

  .put('/:id', validarJson(webhookSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id ? await lerWebhook(db, id) : undefined;
    if (!id || !atual) return c.json({ erro: NAO_ENCONTRADO }, 404);
    const { segredo, ...dados } = c.req.valid('json');
    const cifrado = segredo ? await cifrarSegredo(c, segredo) : undefined;
    if (cifrado && 'erro' in cifrado) return c.json({ erro: cifrado.erro }, 503);
    await db.batch([
      db
        .update(webhooks)
        .set({ ...dados, ...cifrado, atualizadoEm: new Date() })
        .where(eq(webhooks.id, id)),
      auditar(c, db, 'webhook.alterado', id, atual, {
        ...dados,
        segredoUltimos4: cifrado?.segredoUltimos4 ?? atual.segredoUltimos4,
      }),
    ]);
    return c.json({ ok: true });
  })

  .delete('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id ? await lerWebhook(db, id) : undefined;
    if (!id || !atual) return c.json({ erro: NAO_ENCONTRADO }, 404);
    // O histórico de entregas sai junto (cascade).
    await db.batch([
      db.delete(webhooks).where(eq(webhooks.id, id)),
      auditar(c, db, 'webhook.excluido', id, atual, null),
    ]);
    return c.json({ ok: true });
  })

  /** Envia na hora uma mensagem de exemplo e devolve o resultado (fica no histórico). */
  .post('/:id/teste', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const atual = id ? await lerWebhook(db, id) : undefined;
    if (!id || !atual) return c.json({ erro: NAO_ENCONTRADO }, 404);
    const quem = c.get('usuario')!;
    const eventoId = novoEventoId();
    const mensagem = montarMensagem(
      EVENTO_TESTE,
      eventoId,
      Date.now(),
      quem.nome || quem.email,
      DADOS_TESTE,
    );
    const entrega = await db
      .insert(webhooksEntregas)
      .values({ webhookId: id, evento: EVENTO_TESTE, eventoId, mensagem: JSON.stringify(mensagem) })
      .returning({ id: webhooksEntregas.id })
      .get();
    await enviarEntrega(db, c.env.CHAVE_CRIPTOGRAFIA, entrega.id);
    return c.json({ entrega: await lerEntrega(db, entrega.id) });
  })

  /** Histórico de entregas, mais recentes primeiro (`?antes=<id>` para a próxima página). */
  .get(
    '/:id/entregas',
    validator('query', (valor: { antes?: string }) => ({ antes: lerId(valor.antes ?? '') })),
    async (c) => {
      const id = lerId(c.req.param('id'));
      if (!id) return c.json({ erro: NAO_ENCONTRADO }, 404);
      const { antes } = c.req.valid('query');
      const entregas = await criarDb(c.env.DB)
        .select(camposEntrega)
        .from(webhooksEntregas)
        .where(
          and(
            eq(webhooksEntregas.webhookId, id),
            antes ? lt(webhooksEntregas.id, antes) : undefined,
          ),
        )
        .orderBy(desc(webhooksEntregas.id))
        .limit(PAGINA_HISTORICO + 1);
      return c.json({
        entregas: entregas.slice(0, PAGINA_HISTORICO).map(paraTela),
        mais: entregas.length > PAGINA_HISTORICO,
      });
    },
  )

  /** Reenvio manual de uma entrega que falhou: volta para a fila e envia na hora. */
  .post('/entregas/:id/reenviar', async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    // Só a que falhou: pendente ou em envio já está na fila, e a entregue já chegou.
    const reenviada = id
      ? await db
          .update(webhooksEntregas)
          .set({
            situacao: 'pendente',
            proximaTentativaEm: new Date(),
            reenviadoPor: c.get('usuario')!.id,
          })
          .where(and(eq(webhooksEntregas.id, id), eq(webhooksEntregas.situacao, 'falhou')))
          .returning({ id: webhooksEntregas.id, webhookId: webhooksEntregas.webhookId })
          .get()
      : undefined;
    if (!id || !reenviada) {
      return c.json({ erro: 'Entrega não encontrada ou que não falhou. Atualize a lista.' }, 409);
    }
    await auditar(c, db, 'webhook.reenviado', reenviada.webhookId, null, { entrega: id });
    await enviarEntrega(db, c.env.CHAVE_CRIPTOGRAFIA, id);
    return c.json({ entrega: await lerEntrega(db, id) });
  });

function lerWebhook(db: Db, id: number) {
  return db.select(campos).from(webhooks).where(eq(webhooks.id, id)).get();
}

async function lerEntrega(db: Db, id: number) {
  const entrega = await db
    .select(camposEntrega)
    .from(webhooksEntregas)
    .where(eq(webhooksEntregas.id, id))
    .get();
  return entrega ? paraTela(entrega) : null;
}

/** Datas em milissegundos para a tela. */
function paraTela<
  T extends { proximaTentativaEm: Date | null; ultimaTentativaEm: Date | null; criadoEm: Date },
>({ proximaTentativaEm, ultimaTentativaEm, criadoEm, ...resto }: T) {
  return {
    ...resto,
    proximaTentativaEm: proximaTentativaEm?.getTime() ?? null,
    ultimaTentativaEm: ultimaTentativaEm?.getTime() ?? null,
    criadoEm: criadoEm.getTime(),
  };
}

async function cifrarSegredo(c: Context<AppEnv>, segredo: string) {
  try {
    return {
      segredoCifrado: await cifrar(segredo, c.env.CHAVE_CRIPTOGRAFIA),
      segredoUltimos4: segredo.slice(-4),
    };
  } catch (erro) {
    if (erro instanceof ErroCriptografia) return { erro: erro.message };
    throw erro;
  }
}

function auditar(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  id: number,
  antes: Record<string, unknown> | null,
  depois: Record<string, unknown> | null,
) {
  const quem = c.get('usuario')!;
  return registrarAuditoria(db, {
    usuarioId: quem.id,
    usuarioEmail: quem.email,
    usuarioNome: quem.nome,
    acao,
    entidade: 'webhook',
    entidadeId: String(id),
    antes,
    depois,
    ip: c.req.header('cf-connecting-ip') ?? null,
  });
}
