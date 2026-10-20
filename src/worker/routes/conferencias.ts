import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import {
  calcularConferencia,
  concluirConferenciaSchema,
  fraseDivergencia,
  iniciarConferenciaSchema,
  interpretarCodigo,
  leiturasSchema,
  resolverLeitura,
  vincularGtinSchema,
  type LeituraContada,
} from '@/shared/conferencia';
import { codigoTransferencia, formatarFrota } from '@/shared/transferencias';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, type Db } from '../db/cliente';
import {
  conferencias,
  conferenciasLeituras,
  fornecedores,
  notas,
  produtos,
  produtosGtins,
  transferencias,
  transferenciasNotas,
} from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import {
  carregarConferencia,
  conferenciaEmAndamento,
  itensDaTransferencia,
  lerLeituras,
  lerTransferencia,
  pecasPorCodigo,
} from '../services/conferencia';
import { catalogoDoFornecedor, gtinEmOutroProduto } from '../services/produtos';
import { entregasWebhook } from '../services/webhooks';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';
import { auditarProduto } from './produtos';

const NAO_ENCONTRADA = { erro: 'Conferência não encontrada.' };
const JA_CONCLUIDA = {
  erro: 'Esta conferência já foi concluída. Para conferir de novo, comece outra pela lista.',
};

/** Conferência por bipagem (requisitos §9.5; rodada 4, celular 3 e 4). Permissão "Conferência". */
export const rotasConferencias = new Hono<AppEnv>()
  /** Transferências em andamento para conferir, com a conferência aberta de cada uma. */
  .get('/', exigirPermissao('conferencia'), async (c) => {
    const db = criarDb(c.env.DB);
    const lista = await db
      .select({
        id: transferencias.id,
        agendadaPara: transferencias.agendadaPara,
        frota: transferencias.frota,
        fornecedor: fornecedores.razaoSocial,
      })
      .from(transferencias)
      .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
      .where(and(eq(transferencias.status, 'em-transferencia'), isNull(transferencias.excluidoEm)))
      .orderBy(asc(transferencias.agendadaPara), asc(transferencias.id))
      .limit(80);
    const ids = lista.map((t) => t.id);
    const [notasDasTransferencias, abertas] = ids.length
      ? await Promise.all([
          db
            .select({
              transferenciaId: transferenciasNotas.transferenciaId,
              volumes: notas.volumes,
            })
            .from(transferenciasNotas)
            .innerJoin(notas, eq(notas.id, transferenciasNotas.notaId))
            .where(
              and(inArray(transferenciasNotas.transferenciaId, ids), isNull(notas.excluidoEm)),
            ),
          db
            .select({
              id: conferencias.id,
              transferenciaId: conferencias.transferenciaId,
              status: conferencias.status,
              divergente: conferencias.divergente,
            })
            .from(conferencias)
            .where(inArray(conferencias.transferenciaId, ids))
            .orderBy(desc(conferencias.id)),
        ])
      : [[], []];

    const abertasIds = abertas.filter((a) => a.status === 'em-andamento').map((a) => a.id);
    const caixas = abertasIds.length
      ? await db
          .select({ conferenciaId: conferenciasLeituras.conferenciaId })
          .from(conferenciasLeituras)
          .where(
            and(
              inArray(conferenciasLeituras.conferenciaId, abertasIds),
              eq(conferenciasLeituras.manual, false),
              eq(conferenciasLeituras.repetida, false),
            ),
          )
      : [];

    return c.json({
      transferencias: lista.map((t) => {
        const doTransferencia = notasDasTransferencias.filter((n) => n.transferenciaId === t.id);
        const ultima = abertas.find((a) => a.transferenciaId === t.id);
        return {
          id: t.id,
          codigo: codigoTransferencia(t.id),
          fornecedor: t.fornecedor,
          agendadaPara: t.agendadaPara.getTime(),
          frota: formatarFrota(t.frota),
          nfds: doTransferencia.length,
          caixas: doTransferencia.reduce((soma, n) => soma + n.volumes, 0),
          conferencia: ultima
            ? {
                id: ultima.id,
                status: ultima.status,
                divergente: ultima.divergente,
                caixasLidas: caixas.filter((l) => l.conferenciaId === ultima.id).length,
              }
            : null,
        };
      }),
    });
  })

  /** Inicia a conferência da transferência ou retoma a que está em andamento. */
  .post('/', exigirPermissao('conferencia'), validarJson(iniciarConferenciaSchema), async (c) => {
    const { transferenciaId } = c.req.valid('json');
    const db = criarDb(c.env.DB);
    const transferencia = await lerTransferencia(db, transferenciaId);
    if (!transferencia) return c.json({ erro: 'Transferência não encontrada.' }, 404);
    if (transferencia.status !== 'em-transferencia') {
      return c.json(
        { erro: 'Só dá para conferir transferência em andamento (não concluída nem cancelada).' },
        409,
      );
    }
    const aberta = await conferenciaEmAndamento(db, transferenciaId);
    if (aberta) return c.json({ id: aberta.id, retomada: true });

    const quem = c.get('usuario')!;
    const criada = await db
      .insert(conferencias)
      .values({ transferenciaId, iniciadaPor: quem.id })
      .returning({ id: conferencias.id })
      .get();
    await linhaDoTempo(c, db, 'conferencia.iniciada', transferenciaId, {
      conferenciaId: criada.id,
      detalhe: `por ${quem.nome}`,
    });
    return c.json({ id: criada.id, retomada: false }, 201);
  })

  .get('/:id', exigirPermissao('conferencia'), async (c) => {
    const id = lerId(c.req.param('id'));
    const dados = id ? await carregarConferencia(criarDb(c.env.DB), id) : undefined;
    if (!dados) return c.json(NAO_ENCONTRADA, 404);
    return c.json(dados);
  })

  /**
   * Leituras em lote (também as guardadas no aparelho sem internet). Idempotente por
   * `idCliente`: reenviar não grava de novo. Devolve a situação de cada uma.
   */
  .post('/:id/leituras', exigirPermissao('conferencia'), validarJson(leiturasSchema), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const conferencia = id
      ? await db.select().from(conferencias).where(eq(conferencias.id, id)).get()
      : undefined;
    if (!id || !conferencia) return c.json(NAO_ENCONTRADA, 404);
    if (conferencia.status !== 'em-andamento') return c.json(JA_CONCLUIDA, 409);
    const transferencia = await lerTransferencia(db, conferencia.transferenciaId);
    if (!transferencia) return c.json(NAO_ENCONTRADA, 404);

    const [{ itens }, catalogo, existentes] = await Promise.all([
      itensDaTransferencia(db, transferencia.id),
      catalogoDoFornecedor(db, transferencia.fornecedorId),
      lerLeituras(db, id),
    ]);
    const quem = c.get('usuario')!;
    const jaGravadas = new Map(existentes.map((l) => [l.idCliente, l]));
    const anteriores: LeituraContada[] = [...existentes];
    const situacoes: Record<string, string> = {};
    const novas: (typeof conferenciasLeituras.$inferInsert)[] = [];
    const manuais: { codigoItem: string; pecas: number; motivo: string }[] = [];

    const recebidas = [...c.req.valid('json').leituras].sort((a, b) => a.lidaEm - b.lidaEm);
    for (const l of recebidas) {
      const gravada = jaGravadas.get(l.idCliente);
      if (gravada) {
        situacoes[l.idCliente] = situacaoGravada(gravada);
        continue;
      }
      const base = {
        conferenciaId: id,
        idCliente: l.idCliente,
        lidaEm: new Date(l.lidaEm),
        usuarioId: quem.id,
      };
      if (l.manual) {
        const item = itens.find((i) => i.codigo === l.codigoItem);
        if (!item) {
          situacoes[l.idCliente] = 'invalida';
          continue;
        }
        const nova = {
          ...base,
          manual: true,
          codigoItem: item.codigo,
          notaId: item.notaId,
          pecas: l.pecas!,
        };
        novas.push(nova);
        anteriores.push({ gtin: null, serie: null, repetida: false, ...nova });
        manuais.push({ codigoItem: item.codigo, pecas: l.pecas!, motivo: l.motivo });
        situacoes[l.idCliente] = 'manual';
        continue;
      }
      const lido = interpretarCodigo(l.codigo);
      if (!lido) {
        situacoes[l.idCliente] = 'invalida';
        continue;
      }
      const r = resolverLeitura(lido, catalogo, itens, anteriores);
      const nova = {
        ...base,
        codigo: l.codigo.trim().toUpperCase(),
        gtin: lido.gtin,
        serie: lido.serie,
        produtoId: r.produtoId,
        codigoItem: r.codigoItem,
        notaId: r.notaId,
        pecas: r.pecas,
        repetida: r.situacao === 'repetida',
      };
      novas.push(nova);
      anteriores.push({ manual: false, ...nova });
      situacoes[l.idCliente] = r.situacao;
    }

    if (novas.length) {
      await db.batch([
        registrarAuditoria(db, {
          ...autor(c),
          acao: 'conferencia.leituras',
          entidade: 'conferencia',
          entidadeId: String(id),
          antes: null,
          depois: {
            transferenciaId: transferencia.id,
            caixas: novas.filter((n) => !n.manual).length,
            repetidas: novas.filter((n) => n.repetida).length,
            manuais,
          },
        }),
        ...novas.map((n) => db.insert(conferenciasLeituras).values(n).onConflictDoNothing()),
      ]);
    }
    return c.json({ situacoes, ...(await carregarConferencia(db, id))! });
  })

  /**
   * Primeira vez de um GTIN: liga ao item da nota (cria ou atualiza o produto do fornecedor no
   * catálogo, com as peças por caixa) e conta as caixas já bipadas com ele.
   */
  .post(
    '/:id/vincular',
    exigirPermissao('conferencia'),
    validarJson(vincularGtinSchema),
    async (c) => {
      const id = lerId(c.req.param('id'));
      const db = criarDb(c.env.DB);
      const conferencia = id
        ? await db.select().from(conferencias).where(eq(conferencias.id, id)).get()
        : undefined;
      if (!id || !conferencia) return c.json(NAO_ENCONTRADA, 404);
      if (conferencia.status !== 'em-andamento') return c.json(JA_CONCLUIDA, 409);
      const transferencia = await lerTransferencia(db, conferencia.transferenciaId);
      if (!transferencia) return c.json(NAO_ENCONTRADA, 404);

      const { gtin, codigoItem, pecasPorCaixa } = c.req.valid('json');
      const { itens } = await itensDaTransferencia(db, transferencia.id);
      const item = itens.find((i) => i.codigo === codigoItem);
      if (!item) return c.json({ erro: 'Este item não está nas NFDs da transferência.' }, 400);

      const quem = c.get('usuario')!;
      let produto = await db
        .select()
        .from(produtos)
        .where(
          and(
            eq(produtos.fornecedorId, transferencia.fornecedorId),
            eq(produtos.codigo, codigoItem),
          ),
        )
        .get();
      const conflito = await gtinEmOutroProduto(
        db,
        transferencia.fornecedorId,
        [gtin],
        produto?.id ?? null,
      );
      if (conflito) {
        return c.json(
          {
            erro: `Este GTIN já está ligado ao produto ${conflito.codigo}. Corrija no Catálogo de produtos se estiver errado.`,
          },
          409,
        );
      }

      const antes = produto ? { ...produto } : null;
      if (!produto) {
        produto = await db
          .insert(produtos)
          .values({
            fornecedorId: transferencia.fornecedorId,
            codigo: codigoItem,
            descricao: item.descricao,
            pecasPorEmbalagem: pecasPorCaixa,
          })
          .returning()
          .get();
      }
      const produtoId = produto.id;
      const gtinsAntes = await db
        .select({ gtin: produtosGtins.gtin })
        .from(produtosGtins)
        .where(eq(produtosGtins.produtoId, produtoId));

      await db.batch([
        db
          .update(produtos)
          .set({ pecasPorEmbalagem: pecasPorCaixa, atualizadoEm: new Date() })
          .where(eq(produtos.id, produtoId)),
        db
          .insert(produtosGtins)
          .values({ produtoId, gtin, criadoPor: quem.id })
          .onConflictDoNothing(),
        // Caixas deste GTIN ainda sem produto passam a contar.
        db
          .update(conferenciasLeituras)
          .set({ produtoId, codigoItem, notaId: item.notaId })
          .where(
            and(
              eq(conferenciasLeituras.conferenciaId, id),
              eq(conferenciasLeituras.gtin, gtin),
              isNull(conferenciasLeituras.codigoItem),
              eq(conferenciasLeituras.manual, false),
              eq(conferenciasLeituras.repetida, false),
            ),
          ),
        // Peças por caixa confirmadas valem para todas as caixas do produto nesta conferência.
        db
          .update(conferenciasLeituras)
          .set({ pecas: pecasPorCaixa })
          .where(
            and(
              eq(conferenciasLeituras.conferenciaId, id),
              eq(conferenciasLeituras.produtoId, produtoId),
              eq(conferenciasLeituras.manual, false),
              eq(conferenciasLeituras.repetida, false),
            ),
          ),
        auditarProduto(
          c,
          db,
          antes ? 'produto.gtin-ligado' : 'produto.criado',
          produtoId,
          antes && { ...antes, gtins: gtinsAntes.map((g) => g.gtin) },
          {
            ...produto,
            pecasPorEmbalagem: pecasPorCaixa,
            gtins: [...new Set([...gtinsAntes.map((g) => g.gtin), gtin])],
            conferenciaId: id,
          },
        ),
      ]);
      return c.json(await carregarConferencia(db, id));
    },
  )

  /** Conclui: grava o resultado; divergência não bloqueia, vai para a linha do tempo. */
  .post(
    '/:id/concluir',
    exigirPermissao('conferencia'),
    validarJson(concluirConferenciaSchema),
    async (c) => {
      const id = lerId(c.req.param('id'));
      const db = criarDb(c.env.DB);
      const conferencia = id
        ? await db.select().from(conferencias).where(eq(conferencias.id, id)).get()
        : undefined;
      if (!id || !conferencia) return c.json(NAO_ENCONTRADA, 404);
      if (conferencia.status !== 'em-andamento') return c.json(JA_CONCLUIDA, 409);
      const transferencia = await lerTransferencia(db, conferencia.transferenciaId);
      if (!transferencia) return c.json(NAO_ENCONTRADA, 404);

      const { observacao } = c.req.valid('json');
      const [{ itens, volumes }, catalogo, leituras] = await Promise.all([
        itensDaTransferencia(db, transferencia.id),
        catalogoDoFornecedor(db, transferencia.fornecedorId),
        lerLeituras(db, id),
      ]);
      const resumo = calcularConferencia(itens, leituras, pecasPorCodigo(catalogo));
      const quem = c.get('usuario')!;
      const caixas = `${resumo.caixasLidas} de ${volumes} ${volumes === 1 ? 'caixa' : 'caixas'}`;
      const frase = resumo.divergente
        ? `${fraseDivergencia(resumo)} (${caixas})`
        : `Tudo confere com as NFDs (${caixas})`;

      await db.batch([
        db
          .update(conferencias)
          .set({
            status: 'concluida',
            resultado: { ...resumo, volumes, observacao },
            divergente: resumo.divergente,
            concluidaPor: quem.id,
            concluidaEm: new Date(),
          })
          .where(eq(conferencias.id, id)),
        linhaDoTempo(
          c,
          db,
          resumo.divergente ? 'conferencia.divergente' : 'conferencia.concluida',
          transferencia.id,
          {
            conferenciaId: id,
            detalhe: observacao ? `${frase}. Observação: ${observacao}` : frase,
          },
        ),
        ...(await entregasWebhook(db, quem, [
          {
            evento: 'conferencia.concluida',
            dados: {
              conferencia: id,
              transferencia: codigoTransferencia(transferencia.id),
              divergente: resumo.divergente,
              resultado: frase,
            },
          },
        ])),
      ]);
      return c.json({ ok: true, divergente: resumo.divergente, detalhe: frase });
    },
  );

function situacaoGravada(l: { manual: boolean; repetida: boolean; codigoItem: string | null }) {
  if (l.manual) return 'manual';
  if (l.repetida) return 'repetida';
  return l.codigoItem ? 'contada' : 'desconhecida';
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

/** Evento na linha do tempo da transferência (contrato da Fase 2: `depois.detalhe`). */
function linhaDoTempo(
  c: Context<AppEnv>,
  db: Db,
  acao: string,
  transferenciaId: number,
  depois: { conferenciaId: number; detalhe: string },
) {
  return registrarAuditoria(db, {
    ...autor(c),
    acao,
    entidade: 'transferencia',
    entidadeId: String(transferenciaId),
    antes: null,
    depois,
  });
}
