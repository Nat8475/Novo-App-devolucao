import { and, asc, eq, inArray, lte } from 'drizzle-orm';
import { inicioDoPrazo } from '@/shared/retencao';
import {
  assinar,
  CABECALHO_ASSINATURA,
  EVENTO_TESTE,
  montarMensagem,
  proximaTentativa,
  type EventoWebhook,
} from '@/shared/webhooks';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  emails,
  emailsNotas,
  fornecedores,
  notas,
  usuarios,
  webhooks,
  webhooksEntregas,
} from '../db/schema';
import { codigoTransferencia } from '@/shared/transferencias';
import { decifrar } from '../cripto';
import { AUTOR_TAREFA } from './tarefas-retencao-fotos';

/** Um evento do sistema: o nome e os dados principais do registro (sem anexos; LGPD §19.4). */
export type Evento = { evento: EventoWebhook; dados: Record<string, unknown> };

/** Quem fez a ação: usa o nome; sem nome, o e-mail; null = o sistema. */
type Autor =
  | {
      nome?: string | null;
      email?: string | null;
      usuarioNome?: string | null;
      usuarioEmail?: string | null;
    }
  | null
  | undefined;

/** Dados principais de cada NFD (sem anexos), em partes por causa do limite de parâmetros do D1. */
export async function dadosDasNotas(db: Db, ids: number[]) {
  const linhas = [];
  for (let i = 0; i < ids.length; i += 90) {
    linhas.push(
      ...(await db
        .select({
          id: notas.id,
          nfd: notas.numero,
          serie: notas.serie,
          chave: notas.chave,
          documento: notas.documento,
          tipo: notas.tipo,
          valorCentavos: notas.valorCentavos,
          cnpj: fornecedores.cnpj,
          razaoSocial: fornecedores.razaoSocial,
        })
        .from(notas)
        .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
        .where(inArray(notas.id, ids.slice(i, i + 90)))),
    );
  }
  return linhas.map(({ valorCentavos, cnpj, razaoSocial, ...n }) => ({
    ...n,
    valor: valorCentavos / 100,
    fornecedor: { cnpj, razaoSocial },
  }));
}

/** Um evento por NFD, com os dados dela e o que mais a ação informar. */
export async function eventosPorNota(
  db: Db,
  evento: EventoWebhook,
  ids: number[],
  extra: Record<string, unknown> = {},
): Promise<Evento[]> {
  return (await dadosDasNotas(db, ids)).map((nota) => ({ evento, dados: { ...nota, ...extra } }));
}

/** Dados principais de uma transferência e das NFDs dela. */
export async function dadosTransferencia(
  db: Db,
  id: number,
  ids: number[],
  extra: Record<string, unknown> = {},
) {
  const nfds = await dadosDasNotas(db, ids);
  return {
    transferencia: codigoTransferencia(id),
    id,
    fornecedor: nfds[0]?.fornecedor ?? null,
    nfds: nfds.map((n) => n.nfd),
    valor: Math.round(nfds.reduce((soma, n) => soma + n.valor * 100, 0)) / 100,
    ...extra,
  };
}

/** E-mail de NFD enviado ou que falhou (só os de tipo `nfd`). */
export async function emitirEmailNfd(db: Db, emailId: number, extra: Record<string, unknown>) {
  const email = await db
    .select({ tipo: emails.tipo, parte: emails.parte, nome: usuarios.nome, email: usuarios.email })
    .from(emails)
    .innerJoin(usuarios, eq(usuarios.id, emails.criadoPor))
    .where(eq(emails.id, emailId))
    .get();
  if (email?.tipo !== 'nfd') return;
  const ligadas = await db
    .select({ id: emailsNotas.notaId })
    .from(emailsNotas)
    .where(eq(emailsNotas.emailId, emailId));
  const nfds = await dadosDasNotas(
    db,
    ligadas.map((l) => l.id),
  );
  await emitirWebhook(db, email, [
    { evento: 'email-nfd.enviado', dados: { email: emailId, parte: email.parte, ...extra, nfds } },
  ]);
}

/**
 * Entregas dos eventos para os webhooks ligados que os assinam: devolve as inserções em
 * `webhooks_entregas` para entrar no `db.batch()` da ação (vazio quando ninguém assina). O cron
 * envia depois. Uma inserção por linha: o D1 aceita no máximo 100 parâmetros por consulta.
 */
export async function entregasWebhook(db: Db, autor: Autor, eventos: Evento[]) {
  if (!eventos.length) return [];
  const ligados = await db
    .select({ id: webhooks.id, eventos: webhooks.eventos })
    .from(webhooks)
    .where(eq(webhooks.ligado, true));
  const por = autor?.nome || autor?.usuarioNome || autor?.email || autor?.usuarioEmail || null;
  const momento = Date.now();
  return eventos.flatMap(({ evento, dados }) => {
    const assinantes = ligados.filter((w) => w.eventos.includes(evento));
    if (!assinantes.length) return [];
    const id = novoEventoId();
    const mensagem = JSON.stringify(montarMensagem(evento, id, momento, por, dados));
    return assinantes.map((w) =>
      db.insert(webhooksEntregas).values({ webhookId: w.id, evento, eventoId: id, mensagem }),
    );
  });
}

/** Para ações que não usam `db.batch()`: grava as entregas logo depois da ação. */
export async function emitirWebhook(db: Db, autor: Autor, eventos: Evento[]) {
  const [primeira, ...demais] = await entregasWebhook(db, autor, eventos);
  if (primeira) await db.batch([primeira, ...demais]);
}

export function novoEventoId() {
  return `evt_${crypto.randomUUID().replaceAll('-', '')}`;
}

/** Entregas enviadas por execução do cron (limites do plano grátis; requisitos §18). */
export const LOTE_ENVIO = 20;
/** Espera máxima pela resposta do destino. */
export const TEMPO_RESPOSTA_MS = 10_000;
/** Enquanto `enviando`, a linha fica reservada até este prazo; passado ele, o cron a retoma. */
export const PRAZO_ENVIANDO_MS = 5 * 60_000;
/** Linhas apagadas por execução da limpeza. */
export const LOTE_LIMPEZA = 500;

type Fetch = typeof fetch;

/**
 * Envia uma entrega e grava o resultado. Reserva a linha antes (`enviando` com prazo), para duas
 * execuções não enviarem a mesma. Sem resposta ou fora de 2xx: agenda a próxima tentativa ou,
 * esgotadas, marca `falhou`. Devolve false se a linha não estava disponível.
 */
export async function enviarEntrega(
  db: Db,
  chaveCriptografia: string | undefined,
  id: number,
  agora = Date.now(),
  enviar: Fetch = fetch,
): Promise<boolean> {
  const linha = await db
    .select({
      entrega: webhooksEntregas,
      url: webhooks.url,
      ligado: webhooks.ligado,
      segredoCifrado: webhooks.segredoCifrado,
    })
    .from(webhooksEntregas)
    .innerJoin(webhooks, eq(webhooks.id, webhooksEntregas.webhookId))
    .where(eq(webhooksEntregas.id, id))
    .get();
  if (!linha) return false;
  const { entrega } = linha;
  const reservada = await db
    .update(webhooksEntregas)
    .set({ situacao: 'enviando', proximaTentativaEm: new Date(agora + PRAZO_ENVIANDO_MS) })
    .where(
      and(
        eq(webhooksEntregas.id, id),
        inArray(webhooksEntregas.situacao, ['pendente', 'enviando']),
        lte(webhooksEntregas.proximaTentativaEm, new Date(agora)),
      ),
    )
    .returning({ id: webhooksEntregas.id });
  if (!reservada.length) return false;

  const tentativas = entrega.tentativas + 1;
  let resultado: {
    ok: boolean;
    statusHttp: number | null;
    resposta: string | null;
    erro: string | null;
  };
  const inicio = Date.now();
  // Desligado depois do evento: não envia nem tenta de novo (religado, o reenvio manual envia).
  const desligado = !linha.ligado && entrega.evento !== EVENTO_TESTE;
  if (desligado) {
    resultado = { ok: false, statusHttp: null, resposta: null, erro: 'Webhook desligado.' };
  } else {
    try {
      const segredo = await decifrar(linha.segredoCifrado, chaveCriptografia);
      const r = await enviar(linha.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'user-agent': 'RMS-Transben-Webhooks',
          'X-RMS-Evento': entrega.evento,
          'X-RMS-Entrega': entrega.eventoId,
          [CABECALHO_ASSINATURA]: `sha256=${await assinar(entrega.mensagem, segredo)}`,
        },
        body: entrega.mensagem,
        redirect: 'manual',
        signal: AbortSignal.timeout(TEMPO_RESPOSTA_MS),
      });
      const texto = (await r.text().catch(() => '')).slice(0, 500);
      resultado = {
        ok: r.ok,
        statusHttp: r.status,
        resposta: texto || null,
        erro: r.ok ? null : `O destino respondeu ${r.status}.`,
      };
    } catch (erro) {
      const tempo = erro instanceof DOMException && erro.name === 'TimeoutError';
      resultado = {
        ok: false,
        statusHttp: null,
        resposta: null,
        erro: tempo
          ? `Sem resposta em ${TEMPO_RESPOSTA_MS / 1000} s.`
          : `Não foi possível enviar: ${erro instanceof Error ? erro.message : String(erro)}`.slice(
              0,
              500,
            ),
      };
    }
  }
  const proxima = resultado.ok || desligado ? null : proximaTentativa(tentativas, agora);
  await db
    .update(webhooksEntregas)
    .set({
      situacao: resultado.ok ? 'entregue' : proxima ? 'pendente' : 'falhou',
      tentativas,
      proximaTentativaEm: proxima ? new Date(proxima) : null,
      ultimaTentativaEm: new Date(agora),
      statusHttp: resultado.statusHttp,
      resposta: resultado.resposta,
      erro: resultado.erro,
      duracaoMs: Date.now() - inicio,
    })
    .where(eq(webhooksEntregas.id, id));
  return true;
}

/** Cron: envia as entregas da fila cuja hora chegou, em lote limitado e em paralelo. */
export async function processarFilaWebhooks(
  db: Db,
  chaveCriptografia: string | undefined,
  agora = Date.now(),
  enviar: Fetch = fetch,
) {
  const fila = await db
    .select({ id: webhooksEntregas.id })
    .from(webhooksEntregas)
    .where(
      and(
        inArray(webhooksEntregas.situacao, ['pendente', 'enviando']),
        lte(webhooksEntregas.proximaTentativaEm, new Date(agora)),
      ),
    )
    .orderBy(asc(webhooksEntregas.proximaTentativaEm))
    .limit(LOTE_ENVIO);
  const enviadas = await Promise.all(
    fila.map(({ id }) => enviarEntrega(db, chaveCriptografia, id, agora, enviar)),
  );
  return { tentadas: enviadas.filter(Boolean).length };
}

/** Limpeza diária: apaga as entregas mais antigas que `retencao.webhooksEntregas`. */
export async function apagarEntregasVencidas(db: Db, agora = Date.now()) {
  const { webhooksEntregas: prazo } = await lerConfiguracao(db, 'retencao');
  const limite = inicioDoPrazo(agora, prazo);
  const apagadas = await db
    .delete(webhooksEntregas)
    .where(
      inArray(
        webhooksEntregas.id,
        db
          .select({ id: webhooksEntregas.id })
          .from(webhooksEntregas)
          .where(lte(webhooksEntregas.criadoEm, limite))
          .orderBy(asc(webhooksEntregas.id))
          .limit(LOTE_LIMPEZA),
      ),
    )
    .returning({ id: webhooksEntregas.id });
  if (apagadas.length) {
    await registrarAuditoria(db, {
      ...AUTOR_TAREFA,
      acao: 'retencao.webhooks-apagados',
      entidade: 'webhook',
      depois: { entregas: apagadas.length, prazo, ate: limite.getTime() },
    });
  }
  return { apagadas: apagadas.length };
}
