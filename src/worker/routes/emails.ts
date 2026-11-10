import { desc, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { validator } from 'hono/validator';
import { z } from 'zod';
import { somenteDigitos } from '@/shared/cnpj';
import {
  criarEmailNfdSchema,
  criarEmailTransferenciaSchema,
  emailReaberturaSchema,
  emailVendaSchema,
  EVENTOS_EMAIL_TRANSFERENCIA,
  EMAILS_POR_PAGINA,
  filtrosHistoricoSchema,
  selecaoEmailSchema,
} from '@/shared/emails/envio';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb, naLista } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { emails, emailsNotas, lancamentos, usuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import {
  anexosDasNotas,
  caminhosR2,
  cancelarAgendado,
  criarEmailNfd,
  fixosDeNfd,
  fornecedoresDoEmail,
  emailsEnviadosHoje,
  receberAnexos,
  selecaoParaEmail,
  tentarDeNovo,
} from '../services/emails-nfd';
import { enviarEmailReabertura, enviarEmailVenda } from '../services/emails-movimentacoes';
import {
  criarEmailTransferencia,
  emailsDaTransferencia,
  prepararEmailTransferencia,
} from '../services/emails-transferencia';
import { enderecoLocal, prepararGmail } from '../services/gmail';
import { cancelarRelatorioAgendado, relatoriosAgendados } from '../services/relatorios';
import { prepararMeuDanfe } from '../services/meu-danfe';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

/** Quem envia e-mails: NFD, transferências, entrega, venda e reabertura. */
const QUEM_ENVIA = [
  'lancarNfd',
  'lancamentoManual',
  'gerenciarTransferencias',
  'registrarEntrega',
  'baixaVenda',
  'reabertura',
] as const;

function lerId(valor: string | undefined) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const colunasDaLista = {
  id: emails.id,
  tipo: emails.tipo,
  lancamentoId: emails.lancamentoId,
  fornecedorId: emails.fornecedorId,
  parte: emails.parte,
  principalId: emails.principalId,
  totalPartes: emails.totalPartes,
  assunto: emails.assunto,
  para: emails.para,
  copia: emails.copia,
  destinatariosReais: emails.destinatariosReais,
  modo: emails.modo,
  situacao: emails.situacao,
  agendadoPara: emails.agendadoPara,
  enviadoEm: emails.enviadoEm,
  anexos: emails.anexos,
  erro: emails.erro,
  mensagemApagadaEm: emails.mensagemApagadaEm,
  criadoEm: emails.criadoEm,
  criadoPor: emails.criadoPor,
  nome: usuarios.nome,
  email: usuarios.email,
};

/** E-mails com quem criou, para as telas. */
function consultaEmails(db: ReturnType<typeof criarDb>) {
  return db
    .select(colunasDaLista)
    .from(emails)
    .innerJoin(usuarios, eq(usuarios.id, emails.criadoPor))
    .$dynamic();
}

type LinhaDaLista = Awaited<ReturnType<typeof consultaEmails>>[number];

function paraTela({
  nome,
  email,
  criadoEm,
  agendadoPara,
  enviadoEm,
  mensagemApagadaEm,
  ...linha
}: LinhaDaLista) {
  return {
    ...linha,
    /** A mensagem guardada foi apagada (falha antiga): o reenvio é pela nota. */
    podeTentarDeNovo: linha.situacao === 'falhou' && !mensagemApagadaEm,
    por: nome || email,
    criadoEm: criadoEm.getTime(),
    agendadoPara: agendadoPara?.getTime() ?? null,
    enviadoEm: enviadoEm?.getTime() ?? null,
  };
}

/**
 * E-mails do sistema (requisitos §10): o de NFD, criado depois do lançamento, com os anexos
 * montados no navegador; histórico por nota e por lançamento; nova tentativa do que falhou.
 */
export const rotasEmails = new Hono<AppEnv>()
  /**
   * Histórico de e-mails (rodada 3c; requisitos §10.3 "histórico de envios consultável"): tudo
   * o que o sistema enviou ou vai enviar, os mais recentes primeiro, com as abas Todos,
   * Falharam e Agendados e o uso do dia.
   */
  .get(
    '/',
    exigirPermissao('painelAdmin'),
    validator('query', (valor) => filtrosHistoricoSchema.parse(valor)),
    async (c) => {
      const { aba, pagina } = c.req.valid('query');
      const db = criarDb(c.env.DB);
      const filtro =
        aba === 'falharam'
          ? eq(emails.situacao, 'falhou')
          : aba === 'agendados'
            ? eq(emails.situacao, 'agendado')
            : undefined;
      const [linhas, [contadores], enviadosHoje, { limiteDiario }, ultimaFalha, relatorios] =
        await Promise.all([
          consultaEmails(db)
            .where(filtro)
            .orderBy(desc(emails.id))
            .limit(EMAILS_POR_PAGINA)
            .offset((pagina - 1) * EMAILS_POR_PAGINA)
            .all(),
          db
            .select({
              todos: sql<number>`count(*)`,
              falharam: sql<number>`coalesce(sum(${emails.situacao} = 'falhou'), 0)`,
              agendados: sql<number>`coalesce(sum(${emails.situacao} = 'agendado'), 0)`,
            })
            .from(emails),
          emailsEnviadosHoje(db),
          lerConfiguracao(db, 'gmail'),
          db
            .select({ assunto: emails.assunto, erro: emails.erro })
            .from(emails)
            .where(eq(emails.situacao, 'falhou'))
            .orderBy(desc(emails.id))
            .get(),
          relatoriosAgendados(db),
        ]);
      return c.json({
        emails: linhas.map(paraTela),
        contadores: { ...contadores, agendados: contadores.agendados + relatorios.length },
        /** Envios únicos de relatório (o e-mail só é montado na hora; aba "Agendados"). */
        relatoriosAgendados: relatorios,
        enviadosHoje,
        limiteDiario,
        ultimaFalha: ultimaFalha ?? null,
        porPagina: EMAILS_POR_PAGINA,
      });
    },
  )

  /**
   * Destinatários e dados dos fornecedores para a prévia, antes de lançar (rodada 3a, tela 3).
   * Fornecedor ainda sem cadastro recebe só os e-mails fixos.
   */
  .post(
    '/nfd/previa',
    exigirPermissao('lancarNfd', 'lancamentoManual'),
    validarJson(
      z.object({
        cnpjs: z.array(z.string().transform(somenteDigitos)).max(200).default([]),
        fornecedorIds: z.array(z.number().int().positive()).max(200).default([]),
      }),
    ),
    async (c) => {
      const { cnpjs, fornecedorIds } = c.req.valid('json');
      const db = criarDb(c.env.DB);
      const [cadastrados, fixos] = await Promise.all([
        fornecedoresDoEmail(db, { cnpjs, ids: fornecedorIds }),
        fixosDeNfd(db),
      ]);
      return c.json({ fornecedores: cadastrados, fixos });
    },
  )

  /** O que pode ir anexado em cada nota do lançamento, por fornecedor. */
  .get('/nfd/anexos', exigirPermissao('lancarNfd', 'lancamentoManual'), async (c) => {
    const lancamentoId = lerId(c.req.query('lancamento'));
    const db = criarDb(c.env.DB);
    const lancamento = lancamentoId
      ? await db
          .select({ usuarioId: lancamentos.usuarioId })
          .from(lancamentos)
          .where(eq(lancamentos.id, lancamentoId))
          .get()
      : undefined;
    if (!lancamento || lancamento.usuarioId !== c.get('usuario')!.id) {
      return c.json({ erro: 'Lançamento não encontrado.' }, 404);
    }
    const [config, meuDanfe] = await Promise.all([
      lerConfiguracao(db, 'emailNfd'),
      prepararMeuDanfe(db, c.env, c.req.url),
    ]);
    return c.json({
      limiteAnexosMb: config.limiteAnexosMb,
      fornecedores: await anexosDasNotas(
        db,
        { lancamentoId: lancamentoId! },
        config,
        Boolean(meuDanfe.cliente.obterDanfe),
      ),
    });
  })

  /**
   * Notas escolhidas na lista ou no detalhe para enviar o e-mail depois do lançamento: por
   * fornecedor, com destinatários, dados para a prévia, anexos e se já tiveram e-mail.
   */
  .post(
    '/nfd/selecao',
    exigirPermissao('lancarNfd', 'lancamentoManual'),
    validarJson(selecaoEmailSchema),
    async (c) => {
      const notaIds = [...new Set(c.req.valid('json').notaIds)];
      const db = criarDb(c.env.DB);
      const [config, meuDanfe] = await Promise.all([
        lerConfiguracao(db, 'emailNfd'),
        prepararMeuDanfe(db, c.env, c.req.url),
      ]);
      const fornecedores = await selecaoParaEmail(
        db,
        notaIds,
        config,
        Boolean(meuDanfe.cliente.obterDanfe),
      );
      return c.json({ limiteAnexosMb: config.limiteAnexosMb, fornecedores });
    },
  )

  /** Cria o e-mail de NFD de um fornecedor (uma linha por parte). */
  .post(
    '/nfd',
    exigirPermissao('lancarNfd', 'lancamentoManual'),
    validarJson(criarEmailNfdSchema),
    async (c) => {
      const resultado = await criarEmailNfd(
        criarDb(c.env.DB),
        c.env,
        c.req.valid('json'),
        c.get('usuario')!,
        enderecoLocal(c.req.url),
      );
      if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
      const { ok: _ok, ...corpo } = resultado;
      return c.json(corpo, 201);
    },
  )

  /**
   * Modo de envio dos e-mails da Fase 2 (requisitos §10.4) e como o Gmail está neste ambiente,
   * para as telas de transferência, venda e reabertura.
   */
  .get('/fase-2/config', exigirPermissao(...QUEM_ENVIA), async (c) => {
    const db = criarDb(c.env.DB);
    const local = enderecoLocal(c.req.url);
    const [transferencia, venda, reabertura, gmail, configGmail] = await Promise.all([
      lerConfiguracao(db, 'emailTransferencia'),
      lerConfiguracao(db, 'emailVenda'),
      lerConfiguracao(db, 'emailReabertura'),
      prepararGmail(db, c.env, local),
      lerConfiguracao(db, 'gmail'),
    ]);
    return c.json({
      modos: {
        transferencia: transferencia.modoEnvio,
        reagendamento: transferencia.reagendamento.modoEnvio,
        cancelamento: transferencia.cancelamento.modoEnvio,
        entrega: transferencia.entrega.modoEnvio,
        venda: venda.modoEnvio,
        reabertura: reabertura.modoEnvio,
      },
      envio: {
        modo: gmail.modo,
        ambienteTestes:
          c.env.AMBIENTE === 'testes' || local ? configGmail.destinosAmbienteTestes : null,
      },
    });
  })

  /** Configuração do e-mail da transferência ou da resposta na conversa, para a tela. */
  .get(
    '/transferencia/:id/previa',
    exigirPermissao('gerenciarTransferencias', 'registrarEntrega'),
    validator('query', (valor) => ({
      evento: z.enum(EVENTOS_EMAIL_TRANSFERENCIA).catch('transferencia').parse(valor.evento),
    })),
    async (c) => {
      const id = lerId(c.req.param('id'));
      if (!id) return c.json({ erro: 'Transferência não encontrada.' }, 404);
      const db = criarDb(c.env.DB);
      const meuDanfe = await prepararMeuDanfe(db, c.env, c.req.url);
      const r = await prepararEmailTransferencia(
        db,
        c.env,
        id,
        c.req.valid('query').evento,
        enderecoLocal(c.req.url),
        Boolean(meuDanfe.cliente.obterDanfe),
      );
      if (!r.ok) return c.json({ erro: r.erro }, r.status);
      const { ok: _ok, ...corpo } = r;
      return c.json(corpo);
    },
  )

  /** Cria o e-mail da transferência ou a resposta na conversa (os anexos vêm depois). */
  .post(
    '/transferencia',
    exigirPermissao('gerenciarTransferencias', 'registrarEntrega'),
    validarJson(criarEmailTransferenciaSchema),
    async (c) => {
      const r = await criarEmailTransferencia(
        criarDb(c.env.DB),
        c.env,
        c.req.valid('json'),
        c.get('usuario')!,
        enderecoLocal(c.req.url),
        new URL(c.req.url).origin,
      );
      if (!r.ok) return c.json({ erro: r.erro }, r.status);
      const { ok: _ok, ...corpo } = r;
      return c.json(corpo, 201);
    },
  )

  /** E-mails da conversa de uma transferência. */
  .get(
    '/transferencia/:id',
    exigirPermissao('consultar', 'gerenciarTransferencias', 'registrarEntrega'),
    async (c) => {
      const id = lerId(c.req.param('id'));
      if (!id) return c.json({ emails: [] });
      const linhas = await emailsDaTransferencia(criarDb(c.env.DB), id);
      return c.json({
        emails: linhas.map((e) => ({ ...e, enviadoEm: e.enviadoEm?.getTime() ?? null })),
      });
    },
  )

  /** E-mail de baixa para venda (depois da venda, sem anexos). */
  .post('/venda', exigirPermissao('baixaVenda'), validarJson(emailVendaSchema), async (c) => {
    const r = await enviarEmailVenda(
      criarDb(c.env.DB),
      c.env,
      c.req.valid('json').vendaId,
      c.get('usuario')!,
      enderecoLocal(c.req.url),
    );
    if (!r.ok) return c.json({ erro: r.erro }, r.status);
    return c.json(r.envio);
  })

  /** E-mail de reabertura (depois de reabrir, sem anexos). */
  .post(
    '/reabertura',
    exigirPermissao('reabertura'),
    validarJson(emailReaberturaSchema),
    async (c) => {
      const r = await enviarEmailReabertura(
        criarDb(c.env.DB),
        c.env,
        c.req.valid('json').notas,
        c.get('usuario')!,
        enderecoLocal(c.req.url),
      );
      if (!r.ok) return c.json({ erro: r.erro }, r.status);
      return c.json(r.envio);
    },
  )

  /**
   * Anexos de uma parte, já codificados pelo navegador (corpo cru). Sem agendamento, o e-mail
   * sai em seguida.
   */
  .put('/:id/anexos', exigirPermissao(...QUEM_ENVIA), async (c) => {
    const id = lerId(c.req.param('id'));
    const tamanho = Number(c.req.header('content-length') ?? '0');
    if (!id) return c.json({ erro: 'E-mail não encontrado.' }, 404);
    if (!Number.isFinite(tamanho) || tamanho < 0) {
      return c.json({ erro: 'Envie os anexos com o tamanho.' }, 411);
    }
    const resultado = await receberAnexos(
      criarDb(c.env.DB),
      c.env,
      id,
      c.req.raw.body,
      tamanho,
      c.get('usuario')!,
    );
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json(resultado.envio);
  })

  /** Tenta de novo o envio que falhou (com a mensagem guardada). */
  .post('/:id/enviar', exigirPermissao(...QUEM_ENVIA), async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json({ erro: 'E-mail não encontrado.' }, 404);
    const resultado = await tentarDeNovo(criarDb(c.env.DB), c.env, id);
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ envios: resultado.envios });
  })

  /** Cancela o e-mail agendado que ainda não saiu: quem agendou ou o administrador. */
  .delete('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json({ erro: 'E-mail não encontrado.' }, 404);
    const resultado = await cancelarAgendado(
      criarDb(c.env.DB),
      c.env,
      id,
      c.get('usuario')!,
      c.req.header('cf-connecting-ip') ?? null,
    );
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ ok: true });
  })

  /** Cancela o envio único de relatório ainda agendado: quem agendou ou o administrador. */
  .delete('/relatorios/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json({ erro: 'Relatório não encontrado.' }, 404);
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const resultado = await cancelarRelatorioAgendado(db, id, usuario);
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    await registrarAuditoria(db, {
      usuarioId: usuario.id,
      usuarioEmail: usuario.email,
      usuarioNome: usuario.nome,
      acao: 'relatorio.agendamento-cancelado',
      entidade: 'relatorio',
      antes: resultado.cancelado,
      ip: c.req.header('cf-connecting-ip') ?? null,
    });
    return c.json({ ok: true });
  })

  /** E-mails de um lançamento (tela de resultado). */
  .get(
    '/lancamento/:id',
    exigirPermissao('consultar', 'lancarNfd', 'lancamentoManual'),
    async (c) => {
      const id = lerId(c.req.param('id'));
      if (!id) return c.json({ emails: [] });
      const linhas = await consultaEmails(criarDb(c.env.DB))
        .where(eq(emails.lancamentoId, id))
        .orderBy(emails.id)
        .all();
      return c.json({ emails: linhas.map(paraTela) });
    },
  )

  /** E-mails de uma nota, os mais recentes primeiro (aba E-mails do detalhe; rodada 7). */
  .get('/nota/:id', exigirPermissao('consultar', 'lancarNfd', 'lancamentoManual'), async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json({ emails: [] });
    const db = criarDb(c.env.DB);
    const ids = (
      await db
        .select({ emailId: emailsNotas.emailId })
        .from(emailsNotas)
        .where(eq(emailsNotas.notaId, id))
        .all()
    ).map((l) => l.emailId);
    if (!ids.length) return c.json({ emails: [] });
    const linhas = await consultaEmails(db)
      .where(naLista(emails.id, ids))
      .orderBy(desc(emails.id))
      .all();
    return c.json({ emails: linhas.map(paraTela) });
  })

  /** Um e-mail com o HTML, para ver como foi (as imagens `cid:` a tela troca). */
  .get(
    '/:id',
    exigirPermissao('consultar', 'lancarNfd', 'lancamentoManual', 'painelAdmin'),
    async (c) => {
      const id = lerId(c.req.param('id'));
      const db = criarDb(c.env.DB);
      const linha = id ? await consultaEmails(db).where(eq(emails.id, id)).get() : undefined;
      if (!linha) return c.json({ erro: 'E-mail não encontrado.' }, 404);
      const html = await c.env.ARQUIVOS.get(caminhosR2.html(linha.id));
      return c.json({ ...paraTela(linha), html: html ? await html.text() : null });
    },
  );
