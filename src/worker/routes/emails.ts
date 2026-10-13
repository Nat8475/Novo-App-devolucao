import { desc, eq, inArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { validator } from 'hono/validator';
import { z } from 'zod';
import { somenteDigitos } from '@/shared/cnpj';
import {
  criarEmailNfdSchema,
  EMAILS_POR_PAGINA,
  filtrosHistoricoSchema,
  selecaoEmailSchema,
} from '@/shared/emails/envio';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { emails, emailsNotas, lancamentos, usuarios } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import {
  anexosDasNotas,
  caminhosR2,
  criarEmailNfd,
  fixosDeNfd,
  fornecedoresDoEmail,
  emailsEnviadosHoje,
  receberAnexos,
  selecaoParaEmail,
  tentarDeNovo,
} from '../services/emails-nfd';
import { enderecoLocal } from '../services/gmail';
import { prepararMeuDanfe } from '../services/meu-danfe';
import type { AppEnv } from '../tipos';
import { validarJson } from '../validacao';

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
      const [linhas, [contadores], enviadosHoje, { limiteDiario }, ultimaFalha] = await Promise.all(
        [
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
        ],
      );
      return c.json({
        emails: linhas.map(paraTela),
        contadores,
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
   * Anexos de uma parte, já codificados pelo navegador (corpo cru). Sem agendamento, o e-mail
   * sai em seguida.
   */
  .put('/:id/anexos', exigirPermissao('lancarNfd', 'lancamentoManual'), async (c) => {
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
  .post('/:id/enviar', exigirPermissao('lancarNfd', 'lancamentoManual'), async (c) => {
    const id = lerId(c.req.param('id'));
    if (!id) return c.json({ erro: 'E-mail não encontrado.' }, 404);
    const resultado = await tentarDeNovo(criarDb(c.env.DB), c.env, id);
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ envios: resultado.envios });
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
      .where(inArray(emails.id, ids))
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
