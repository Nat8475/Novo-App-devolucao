import { and, asc, desc, eq, gte, or, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { gerarCsv } from '@/shared/csv';
import {
  nomeArquivoExportacao,
  pedidoExportacaoSchema,
  selecaoExportacaoSchema,
  textoExportado,
} from '@/shared/exportacao';
import { chaveIntegracaoSchema, ultimos4 } from '@/shared/integracoes';
import { diaEmBrasilia, pedidoRelatorioSchema, tituloRelatorio } from '@/shared/relatorios';
import { envioRelatorioSchema } from '@/shared/relatorios-config';
import { gerarXlsx } from '@/shared/xlsx';
import { cifrar, ErroCriptografia } from '../cripto';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  camposPersonalizados,
  cargos,
  emailsFixos,
  filiais,
  fornecedores,
  integracoes,
  relatorios,
  selecoesExportacao,
  usuarios,
} from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import { montarExportacao } from '../services/exportacao';
import { lerChavePdfshift, prepararGeradorPdf, SERVICO_PDFSHIFT } from '../services/gerador-pdf';
import { enderecoLocal } from '../services/gmail';
import { inicioDoDia, inicioDoMes } from '../services/lancamento';
import {
  agendarEnvioUnico,
  assinaturaDoPedido,
  gerarEEnviarRelatorio,
  gerarRelatorio,
  nomeArquivoPdf,
  relatorioPronto,
} from '../services/relatorios';
import { abasDoRelatorio, dadosDoRelatorio } from '../services/relatorios-dados';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

type Usuario = NonNullable<AppEnv['Variables']['usuario']>;

const quem = (u: Usuario) => ({ usuarioId: u.id, usuarioEmail: u.email, usuarioNome: u.nome });

const resumo = (r: typeof relatorios.$inferSelect) => ({
  id: r.id,
  titulo: r.titulo,
  situacao: r.situacao,
  gerador: r.gerador,
  tamanho: r.tamanho,
  criadoEm: r.criadoEm.getTime(),
  erro: r.erro,
});

/** Seleções que a pessoa vê: as dela, as publicadas para todos e as do cargo dela. */
const selecoesVisiveis = (u: Usuario) =>
  or(
    eq(selecoesExportacao.donoId, u.id),
    eq(selecoesExportacao.alcance, 'todos'),
    and(eq(selecoesExportacao.alcance, 'cargo'), eq(selecoesExportacao.cargoId, u.cargo.id)),
  );

const TIPO_CSV = 'text/csv; charset=utf-8';
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const baixar = (corpo: BodyInit, tipo: string, nome: string) =>
  new Response(corpo, {
    headers: {
      'content-type': tipo,
      'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(nome)}`,
      'cache-control': 'no-store',
    },
  });

/**
 * Relatórios em PDF e exportação com escolha dos campos (requisitos §12; rodada 5, telas 1 e 2;
 * rodada 4, tela 6) e o cartão "Relatórios em PDF" de Painel Admin › Integrações.
 */
export const rotasRelatorios = new Hono<AppEnv>()
  /** Tela de relatórios: os gerados, as opções dos filtros e os agendamentos. */
  .get('/', exigirPermissao('consultar'), async (c) => {
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const [gerados, opcoesFornecedores, opcoesFiliais, config, gerador] = await Promise.all([
      db
        .select({
          id: relatorios.id,
          tipo: relatorios.tipo,
          titulo: relatorios.titulo,
          situacao: relatorios.situacao,
          gerador: relatorios.gerador,
          origem: relatorios.origem,
          tamanho: relatorios.tamanho,
          erro: relatorios.erro,
          criadoEm: sql<number>`${relatorios.criadoEm}`,
          arquivoApagadoEm: sql<number | null>`${relatorios.arquivoApagadoEm}`,
          por: sql<string | null>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
        })
        .from(relatorios)
        .leftJoin(usuarios, eq(usuarios.id, relatorios.criadoPor))
        .orderBy(desc(relatorios.criadoEm), desc(relatorios.id))
        .limit(50),
      db
        .select({
          id: fornecedores.id,
          razaoSocial: fornecedores.razaoSocial,
          cnpj: fornecedores.cnpj,
          raizCnpj: fornecedores.raizCnpj,
        })
        .from(fornecedores)
        .orderBy(asc(fornecedores.razaoSocial))
        .limit(2000),
      db
        .select({ id: filiais.id, codigo: filiais.codigo, nome: filiais.nome })
        .from(filiais)
        .orderBy(asc(filiais.codigo)),
      lerConfiguracao(db, 'relatorios'),
      prepararGeradorPdf(db, c.env, enderecoLocal(c.req.url)),
    ]);
    // Opções do seletor de destinatários de "Enviar por e-mail" (as mesmas dos alertas), só para
    // quem pode enviar: "Consultar" vê e baixa os gerados, sem a lista de pessoas.
    const podeGerar = usuario.permissoes.includes('gerenciarRelatorios');
    const [pessoas, listaCargos, fixos] = await Promise.all([
      podeGerar
        ? db
            .select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email })
            .from(usuarios)
            .where(eq(usuarios.ativo, true))
            .orderBy(asc(usuarios.nome))
        : [],
      podeGerar
        ? db.select({ id: cargos.id, nome: cargos.nome }).from(cargos).orderBy(asc(cargos.nome))
        : [],
      podeGerar
        ? db
            .select({ email: emailsFixos.email })
            .from(emailsFixos)
            .where(eq(emailsFixos.ativo, true))
            .orderBy(asc(emailsFixos.email))
        : [],
    ]);
    return c.json({
      gerados,
      opcoes: { fornecedores: opcoesFornecedores, filiais: opcoesFiliais },
      destinatarios: { usuarios: pessoas, cargos: listaCargos, fixos: fixos.map((f) => f.email) },
      agendamentos: config.agendamentos,
      podeAgendar: usuario.permissoes.includes('painelAdmin'),
      podeExportar: usuario.permissoes.includes('exportar'),
      podeGerar,
      modo: gerador.modo,
      hoje: diaEmBrasilia(),
    });
  })

  /** "Já existe um PDF deste período" (antes de gerar). */
  .post(
    '/existente',
    exigirPermissao('consultar'),
    validarJson(pedidoRelatorioSchema),
    async (c) => {
      const db = criarDb(c.env.DB);
      const pronto = await relatorioPronto(db, await assinaturaDoPedido(c.req.valid('json')));
      return c.json({ relatorio: pronto ? resumo(pronto) : null });
    },
  )

  /** Gera o PDF (ou devolve o pronto do mesmo período). */
  .post(
    '/',
    exigirPermissao('gerenciarRelatorios'),
    validarJson(pedidoRelatorioSchema),
    async (c) => {
      const db = criarDb(c.env.DB);
      const r = await gerarRelatorio(db, c.env, c.req.valid('json'), {
        usuarioId: c.get('usuario')!.id,
        local: enderecoLocal(c.req.url),
      });
      if (!r.ok) return c.json({ erro: r.erro }, 502);
      return c.json({ relatorio: resumo(r.relatorio), reaproveitado: r.reaproveitado });
    },
  )

  /**
   * "Enviar por e-mail": agora, gera (ou reaproveita) o PDF e envia; numa data e hora, guarda só
   * o pedido e os destinatários, e o cron gera o PDF e envia na hora marcada.
   */
  .post(
    '/enviar',
    exigirPermissao('gerenciarRelatorios'),
    validarJson(envioRelatorioSchema),
    async (c) => {
      const { pedido, destinatarios, agendadoPara } = c.req.valid('json');
      const agora = Date.now();
      if (agendadoPara != null && agendadoPara <= agora - 60_000) {
        return c.json({ erro: 'Escolha uma data e hora futuras para o envio.' }, 422);
      }
      const db = criarDb(c.env.DB);
      const usuario = c.get('usuario')!;
      const ip = c.req.header('cf-connecting-ip') ?? null;
      if (agendadoPara != null) {
        const linha = await agendarEnvioUnico(
          db,
          { pedido, destinatarios, autorId: usuario.id },
          agendadoPara,
        );
        await registrarAuditoria(db, {
          ...quem(usuario),
          acao: 'relatorio.agendado',
          entidade: 'relatorio',
          depois: { envio: linha.id, pedido, destinatarios, agendadoPara },
          ip,
        });
        return c.json({ emailId: null, relatorio: null, agendadoPara });
      }
      const { agendamentos } = await lerConfiguracao(db, 'relatorios');
      const r = await gerarEEnviarRelatorio(
        db,
        c.env,
        pedido,
        destinatarios,
        { id: usuario.id, email: usuario.email, nome: usuario.nome },
        fetch,
        {
          modelo: agendamentos[pedido.tipo].modelo,
          momento: agora,
          usuarioId: usuario.id,
          local: enderecoLocal(c.req.url),
        },
      );
      if (!r.relatorio) return c.json({ erro: r.erro ?? 'O relatório não foi gerado.' }, 502);
      if (r.emailId == null) return c.json({ erro: r.erro ?? 'O e-mail não saiu.' }, 502);
      await registrarAuditoria(db, {
        ...quem(usuario),
        acao: 'relatorio.enviado',
        entidade: 'relatorio',
        entidadeId: String(r.relatorio.id),
        depois: { relatorio: r.relatorio.titulo, destinatarios, erro: r.erro },
        ip,
      });
      if (r.erro) return c.json({ erro: r.erro }, 502);
      return c.json({ emailId: r.emailId, relatorio: resumo(r.relatorio), agendadoPara: null });
    },
  )

  /** "Excel" da tela de relatórios: as mesmas tabelas do PDF em planilha. */
  .post('/excel', exigirPermissao('exportar'), validarJson(pedidoRelatorioSchema), async (c) => {
    const db = criarDb(c.env.DB);
    const pedido = c.req.valid('json');
    const { dados } = await dadosDoRelatorio(db, pedido, (alvo) => tituloRelatorio(pedido, alvo));
    await registrarAuditoria(db, {
      ...quem(c.get('usuario')!),
      acao: 'dados.exportou',
      entidade: 'relatorios',
      depois: { relatorio: dados.titulo, formato: 'xlsx' },
      ip: c.req.header('cf-connecting-ip') ?? null,
    });
    return baixar(
      gerarXlsx(abasDoRelatorio(dados)),
      TIPO_XLSX,
      nomeArquivoPdf(dados.titulo).replace(/\.pdf$/, '.xlsx'),
    );
  })

  /** Abre ou baixa o PDF guardado (registra o download na auditoria). */
  .get('/:id/pdf', exigirPermissao('consultar'), async (c) => {
    const id = lerId(c.req.param('id'));
    const db = criarDb(c.env.DB);
    const r = id ? await db.select().from(relatorios).where(eq(relatorios.id, id)).get() : null;
    if (!r || r.situacao !== 'pronto' || !r.chaveR2) {
      return c.json({ erro: 'Relatório não encontrado.' }, 404);
    }
    const objeto = r.arquivoApagadoEm ? null : await c.env.ARQUIVOS.get(r.chaveR2);
    if (!objeto) {
      return c.json(
        { erro: 'O PDF passou do prazo de guarda e foi apagado. Gere o relatório de novo.' },
        410,
      );
    }
    await registrarAuditoria(db, {
      ...quem(c.get('usuario')!),
      acao: 'acesso.baixou',
      entidade: 'relatorio',
      entidadeId: String(r.id),
      ip: c.req.header('cf-connecting-ip') ?? null,
    });
    const disposicao = c.req.query('baixar') ? 'attachment' : 'inline';
    return new Response(objeto.body, {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `${disposicao}; filename*=UTF-8''${encodeURIComponent(nomeArquivoPdf(r.titulo))}`,
        'cache-control': 'private, no-store',
      },
    });
  })

  // --- Exportação (rodada 4, tela 6) ---

  /** Janela "Exportar": campos personalizados ativos, seleções salvas e cargos para publicar. */
  .get('/exportacao', exigirPermissao('exportar'), async (c) => {
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const podePublicar = usuario.permissoes.includes('publicarVisoes');
    const [personalizados, selecoes, listaCargos] = await Promise.all([
      db
        .select({ id: camposPersonalizados.id, nome: camposPersonalizados.nome })
        .from(camposPersonalizados)
        .where(and(eq(camposPersonalizados.entidade, 'nota'), eq(camposPersonalizados.ativo, true)))
        .orderBy(asc(camposPersonalizados.ordem), asc(camposPersonalizados.id)),
      db
        .select({
          id: selecoesExportacao.id,
          nome: selecoesExportacao.nome,
          linhaPor: selecoesExportacao.linhaPor,
          campos: selecoesExportacao.campos,
          formato: selecoesExportacao.formato,
          alcance: selecoesExportacao.alcance,
          donoId: selecoesExportacao.donoId,
        })
        .from(selecoesExportacao)
        .where(and(eq(selecoesExportacao.tela, 'notas'), selecoesVisiveis(usuario)))
        .orderBy(asc(selecoesExportacao.nome)),
      podePublicar
        ? db.select({ id: cargos.id, nome: cargos.nome }).from(cargos).orderBy(asc(cargos.nome))
        : Promise.resolve([]),
    ]);
    return c.json({
      personalizados,
      selecoes: selecoes.map(({ donoId, ...s }) => ({ ...s, minha: donoId === usuario.id })),
      podePublicar,
      cargos: listaCargos,
    });
  })

  /** "Salvar como nova seleção". Publicar para um cargo ou para todos exige "Publicar visões". */
  .post(
    '/selecoes',
    exigirPermissao('exportar'),
    validarJson(selecaoExportacaoSchema),
    async (c) => {
      const db = criarDb(c.env.DB);
      const usuario = c.get('usuario')!;
      const s = c.req.valid('json');
      if (s.alcance !== 'eu' && !usuario.permissoes.includes('publicarVisoes')) {
        return c.json(
          {
            erro: 'Publicar para um cargo ou para todos exige a permissão "Publicar visões". Fale com o administrador.',
          },
          403,
        );
      }
      const [criada] = await db.batch([
        db
          .insert(selecoesExportacao)
          .values({
            nome: s.nome,
            campos: s.campos,
            linhaPor: s.linhaPor,
            formato: s.formato,
            alcance: s.alcance,
            cargoId: s.alcance === 'cargo' ? s.cargoId : null,
            donoId: usuario.id,
          })
          .returning({ id: selecoesExportacao.id }),
        registrarAuditoria(db, {
          ...quem(usuario),
          acao: 'selecao-exportacao.criada',
          entidade: 'selecao-exportacao',
          depois: { nome: s.nome, alcance: s.alcance, campos: s.campos.length },
        }),
      ]);
      return c.json({ id: criada[0].id }, 201);
    },
  )

  /** Exclui a seleção (só o dono). */
  .delete('/selecoes/:id', exigirPermissao('exportar'), async (c) => {
    const db = criarDb(c.env.DB);
    const usuario = c.get('usuario')!;
    const id = lerId(c.req.param('id'));
    const s = id
      ? await db.select().from(selecoesExportacao).where(eq(selecoesExportacao.id, id)).get()
      : null;
    if (!s || s.donoId !== usuario.id) return c.json({ erro: 'Seleção não encontrada.' }, 404);
    await db.batch([
      db.delete(selecoesExportacao).where(eq(selecoesExportacao.id, s.id)),
      registrarAuditoria(db, {
        ...quem(usuario),
        acao: 'selecao-exportacao.excluida',
        entidade: 'selecao-exportacao',
        entidadeId: String(s.id),
        antes: { nome: s.nome },
      }),
    ]);
    return c.json({ ok: true });
  })

  /**
   * Exporta a lista de notas: CSV e Excel saem como arquivo; PDF volta em linhas para o navegador
   * imprimir ("Salvar como PDF"). Toda exportação fica na auditoria.
   */
  .post(
    '/exportar',
    exigirPermissao('exportar'),
    validarJson(pedidoExportacaoSchema),
    async (c) => {
      const db = criarDb(c.env.DB);
      const pedido = c.req.valid('json');
      const tabela = await montarExportacao(db, pedido);
      if ('erro' in tabela) return c.json({ erro: tabela.erro }, 400);
      await registrarAuditoria(db, {
        ...quem(c.get('usuario')!),
        acao: 'dados.exportou',
        entidade: 'notas',
        depois: {
          formato: pedido.formato,
          notas: tabela.notas,
          linhas: tabela.linhas.length,
          linhaPor: pedido.linhaPor,
          campos: pedido.campos,
          filtros: pedido.filtros,
        },
        ip: c.req.header('cf-connecting-ip') ?? null,
      });
      const nome = nomeArquivoExportacao(pedido.formato, diaEmBrasilia());
      const cabecalho = tabela.colunas.map((col) => col.rotulo);
      if (pedido.formato === 'csv') {
        const linhas = tabela.linhas.map((l) =>
          l.map((v, i) =>
            typeof v === 'number' ? textoExportado(v, tabela.colunas[i].formato) : v,
          ),
        );
        return baixar(gerarCsv(cabecalho, linhas), TIPO_CSV, nome);
      }
      if (pedido.formato === 'xlsx') {
        return baixar(
          gerarXlsx([{ nome: 'Notas', linhas: [cabecalho, ...tabela.linhas] }]),
          TIPO_XLSX,
          nome,
        );
      }
      return c.json({ ...tabela, nome });
    },
  )

  // --- Painel Admin › Integrações › Relatórios em PDF ---

  .get('/integracao', exigirPermissao('painelAdmin'), async (c) => {
    const db = criarDb(c.env.DB);
    const [gerador, chave, registro, [uso], config] = await Promise.all([
      prepararGeradorPdf(db, c.env, enderecoLocal(c.req.url)),
      lerChavePdfshift(db, c.env.CHAVE_CRIPTOGRAFIA),
      db
        .select({
          ultimos4: integracoes.ultimos4,
          por: sql<string | null>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
        })
        .from(integracoes)
        .leftJoin(usuarios, eq(usuarios.id, integracoes.atualizadoPor))
        .where(eq(integracoes.servico, SERVICO_PDFSHIFT))
        .get(),
      db
        .select({
          msHoje: sql<number>`coalesce(sum(case when ${relatorios.gerador} = 'principal' and ${relatorios.criadoEm} >= ${inicioDoDia()} then ${relatorios.duracaoMs} end), 0)`,
          reservaMes: sql<number>`coalesce(sum(${relatorios.gerador} = 'reserva'), 0)`,
        })
        .from(relatorios)
        .where(gte(relatorios.criadoEm, new Date(inicioDoMes()))),
      lerConfiguracao(db, 'relatorios'),
    ]);
    return c.json({
      modo: gerador.modo,
      principal: Boolean(c.env.BROWSER),
      minutosHoje: Math.round(Number(uso.msHoje) / 6000) / 10,
      reserva: {
        chave: registro ? { ultimos4: registro.ultimos4, por: registro.por } : null,
        ilegivel: chave === 'ilegivel',
        ligada: config.reservaLigada,
        usoMes: Number(uso.reservaMes),
      },
    });
  })

  /** Cadastra ou troca a chave do PDFShift (criptografada; a auditoria guarda só os 4 últimos). */
  .put(
    '/integracao/pdfshift',
    exigirPermissao('painelAdmin'),
    validarJson(chaveIntegracaoSchema),
    async (c) => {
      const { apiKey } = c.req.valid('json');
      const db = criarDb(c.env.DB);
      let valorCifrado: string;
      try {
        valorCifrado = await cifrar(apiKey, c.env.CHAVE_CRIPTOGRAFIA);
      } catch (erro) {
        if (erro instanceof ErroCriptografia) return c.json({ erro: erro.message }, 503);
        throw erro;
      }
      const usuario = c.get('usuario')!;
      const anterior = await db
        .select({ ultimos4: integracoes.ultimos4 })
        .from(integracoes)
        .where(eq(integracoes.servico, SERVICO_PDFSHIFT))
        .get();
      const valores = {
        valorCifrado,
        ultimos4: ultimos4(apiKey),
        atualizadoEm: new Date(),
        atualizadoPor: usuario.id,
      };
      await db.batch([
        db
          .insert(integracoes)
          .values({ servico: SERVICO_PDFSHIFT, ...valores })
          .onConflictDoUpdate({ target: integracoes.servico, set: valores }),
        registrarAuditoria(db, {
          ...quem(usuario),
          acao: 'integracao.alterada',
          entidade: 'integracao',
          entidadeId: SERVICO_PDFSHIFT,
          antes: anterior ? { chave: `…${anterior.ultimos4}` } : null,
          depois: { chave: `…${valores.ultimos4}` },
        }),
      ]);
      return c.json({ ultimos4: valores.ultimos4 });
    },
  )

  .delete('/integracao/pdfshift', exigirPermissao('painelAdmin'), async (c) => {
    const db = criarDb(c.env.DB);
    const anterior = await db
      .select({ ultimos4: integracoes.ultimos4 })
      .from(integracoes)
      .where(eq(integracoes.servico, SERVICO_PDFSHIFT))
      .get();
    if (!anterior) return c.json({ erro: 'Não há chave cadastrada.' }, 404);
    await db.batch([
      db.delete(integracoes).where(eq(integracoes.servico, SERVICO_PDFSHIFT)),
      registrarAuditoria(db, {
        ...quem(c.get('usuario')!),
        acao: 'integracao.removida',
        entidade: 'integracao',
        entidadeId: SERVICO_PDFSHIFT,
        antes: { chave: `…${anterior.ultimos4}` },
      }),
    ]);
    return c.json({ ok: true });
  })

  /** "Gerar PDF de teste": uma página curta pelo gerador em uso (não fica guardada). */
  .post('/integracao/testar', exigirPermissao('painelAdmin'), async (c) => {
    const db = criarDb(c.env.DB);
    const gerador = await prepararGeradorPdf(db, c.env, enderecoLocal(c.req.url));
    const r = await gerador.gerar({
      html: '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>@page{size:A4;margin:20mm}body{font-family:Arial,sans-serif}</style></head><body><h1>RMS Transben</h1><p>PDF de teste do gerador de relatórios.</p></body></html>',
      titulo: 'PDF de teste',
      linhas: ['PDF de teste do gerador de relatórios.'],
    });
    if (!r.ok) return c.json({ ok: false, mensagem: r.erro });
    return c.json({
      ok: true,
      mensagem:
        gerador.modo === 'simulado'
          ? 'Modo simulado: o PDF de teste saiu sem o gerador de verdade.'
          : `PDF de teste gerado pelo ${r.gerador === 'reserva' ? 'PDFShift (reserva)' : 'gerador principal'}.`,
    });
  });
