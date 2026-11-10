import barlow400 from '@fontsource/barlow/files/barlow-latin-400-normal.woff2?inline';
import barlow600 from '@fontsource/barlow/files/barlow-latin-600-normal.woff2?inline';
import barlow700 from '@fontsource/barlow/files/barlow-latin-700-normal.woff2?inline';
import condensada600 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2?inline';
import condensada700 from '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2?inline';
import { and, asc, desc, eq, isNotNull, isNull, lt, lte } from 'drizzle-orm';
import { z } from 'zod';
import { destinatarioAlertaSchema, type DestinatarioAlerta } from '@/shared/alertas-config';
import { formatarCnpj } from '@/shared/cnpj';
import { formatarData } from '@/shared/formatacao';
import { montarHtmlRelatorio, textoDaCelula } from '@/shared/relatorios-html';
import { parteDeAnexo, paraBase64 } from '@/shared/emails/mime';
import { montarEmailRelatorio } from '@/shared/emails/modelo-relatorio';
import {
  agendamentoDevido,
  chaveDaAssinatura,
  descreverPeriodo,
  diaEmBrasilia,
  pedidoRelatorioSchema,
  RELATORIOS,
  relatorioVazio,
  TIPOS_RELATORIO,
  tituloRelatorio,
  type PedidoRelatorioValido,
} from '@/shared/relatorios';
import { inicioDoPrazo } from '@/shared/retencao';
import { naLista, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  alertasEnvios,
  configuracoes,
  empresasEmissoras,
  relatorios,
  usuarios,
} from '../db/schema';
import { enderecosDoAlerta } from './alertas';
import { LOGO, receberAnexos, type EnvEmails } from './emails-nfd';
import { destinos, falhaInicial, gravarMensagens, prepararContas } from './emails-mensagens';
import { contarPaginas, prepararGeradorPdf } from './gerador-pdf';
import { dadosDoRelatorio, linhasDoRelatorio, type RelatorioMontado } from './relatorios-dados';

/**
 * Relatórios em PDF (requisitos §12; rodada 5, telas 1 e 2): gera (ou reaproveita) o PDF,
 * guarda no R2 (`relatorios/<id>.pdf`), envia os agendados por e-mail e apaga os vencidos.
 */

export type EnvRelatorios = EnvEmails & { BROWSER?: BrowserRun; DB?: D1Database };

const FUSO = 'America/Sao_Paulo';

export const caminhoPdf = (id: number) => `relatorios/${id}.pdf`;

const FONTES = [
  ['Barlow', 400, barlow400],
  ['Barlow', 600, barlow600],
  ['Barlow', 700, barlow700],
  ['Barlow Condensed', 600, condensada600],
  ['Barlow Condensed', 700, condensada700],
]
  .map(
    ([familia, peso, url]) =>
      `@font-face { font-family: "${familia}"; font-weight: ${peso}; src: url(${url}) format("woff2"); }`,
  )
  .join('\n');

async function hash(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** "01/10/2026 07:30" no horário de Brasília. */
function momentoBrasilia(ms: number) {
  const hora = new Date(ms).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: FUSO,
  });
  return `${formatarData(ms, { timeZone: FUSO })} ${hora}`;
}

/** Rodapé configurado, ou a primeira empresa emissora (razão social, CNPJ e cidade). */
async function rodapePadrao(db: Db, configurado: string) {
  if (configurado) return configurado;
  const e = await db
    .select({
      razaoSocial: empresasEmissoras.razaoSocial,
      cnpj: empresasEmissoras.cnpj,
      cidade: empresasEmissoras.cidade,
      uf: empresasEmissoras.uf,
    })
    .from(empresasEmissoras)
    .orderBy(asc(empresasEmissoras.id))
    .get();
  return e ? `${e.razaoSocial} · CNPJ ${formatarCnpj(e.cnpj)} · ${e.cidade} · ${e.uf}` : '';
}

export type LinhaRelatorio = typeof relatorios.$inferSelect;

export type ResultadoGeracao =
  | { ok: true; relatorio: LinhaRelatorio; reaproveitado: boolean }
  | { ok: false; relatorio: LinhaRelatorio | null; erro: string };

/** Mesmo relatório já pronto (com o arquivo ainda no R2). */
export async function relatorioPronto(db: Db, assinatura: string) {
  return db
    .select()
    .from(relatorios)
    .where(
      and(
        eq(relatorios.assinatura, assinatura),
        eq(relatorios.situacao, 'pronto'),
        isNull(relatorios.arquivoApagadoEm),
      ),
    )
    .orderBy(desc(relatorios.id))
    .get();
}

/** Dados do relatório (tabelas, indicadores e alcance) no momento `agora`. */
export const montarRelatorio = (db: Db, pedido: PedidoRelatorioValido, agora: number) =>
  dadosDoRelatorio(db, pedido, (alvo) => tituloRelatorio(pedido, alvo, agora), agora);

export const assinaturaDoPedido = (p: PedidoRelatorioValido, agora = Date.now()) =>
  hash(chaveDaAssinatura(p, agora));

/**
 * Gera o PDF do relatório, ou devolve o pronto do mesmo período (sem gastar outra conversão),
 * a não ser que `forcar`.
 */
export async function gerarRelatorio(
  db: Db,
  env: EnvRelatorios,
  pedido: PedidoRelatorioValido,
  opcoes: {
    usuarioId: number | null;
    local: boolean;
    agora?: number;
    fetcher?: typeof fetch;
    /** Dados já montados (o envio por e-mail monta antes, para os números e o "vazio"). */
    montado?: RelatorioMontado;
  },
): Promise<ResultadoGeracao> {
  const agora = opcoes.agora ?? Date.now();
  const assinatura = await assinaturaDoPedido(pedido, agora);
  if (!pedido.forcar) {
    const pronto = await relatorioPronto(db, assinatura);
    if (pronto) return { ok: true, relatorio: pronto, reaproveitado: true };
  }
  const [{ dados, alvo }, config, gerador] = await Promise.all([
    opcoes.montado ?? montarRelatorio(db, pedido, agora),
    lerConfiguracao(db, 'relatorios'),
    prepararGeradorPdf(db, env, opcoes.local, opcoes.fetcher),
  ]);
  const { inicio, fim } = pedido;
  const linha = await db
    .insert(relatorios)
    .values({
      tipo: pedido.tipo,
      titulo: tituloRelatorio(pedido, alvo, agora),
      filtros: {
        fornecedorId: pedido.fornecedorId,
        raizCnpj: pedido.raizCnpj,
        filialId: pedido.filialId,
        ...(inicio && fim ? { inicio, fim } : {}),
      },
      periodoInicio: inicio ? new Date(Date.parse(`${inicio}T03:00:00Z`)) : null,
      periodoFim: fim ? new Date(Date.parse(`${fim}T03:00:00Z`) + 86_400_000 - 1) : null,
      assinatura,
      origem: opcoes.usuarioId ? 'manual' : 'agendado',
      criadoPor: opcoes.usuarioId,
      criadoEm: new Date(agora),
    })
    .returning()
    .get();

  const html = montarHtmlRelatorio(dados, {
    cor: config.cor,
    cabecalho: config.cabecalho,
    rodape: await rodapePadrao(db, config.rodape),
    logo: config.logo ? `data:${LOGO.tipo};base64,${LOGO.base64}` : null,
    fontes: FONTES,
    geradoEm: momentoBrasilia(agora),
  });
  const resultado = await gerador.gerar({
    html,
    titulo: dados.titulo,
    linhas: linhasDoRelatorio(dados, textoDaCelula),
  });
  if (!resultado.ok) {
    const falhou = await db
      .update(relatorios)
      .set({ situacao: 'falhou', erro: resultado.erro, concluidoEm: new Date() })
      .where(eq(relatorios.id, linha.id))
      .returning()
      .get();
    return { ok: false, relatorio: falhou, erro: resultado.erro };
  }
  const chaveR2 = caminhoPdf(linha.id);
  await env.ARQUIVOS.put(chaveR2, resultado.pdf, {
    httpMetadata: { contentType: 'application/pdf' },
  });
  const pronto = await db
    .update(relatorios)
    .set({
      situacao: 'pronto',
      chaveR2,
      gerador: resultado.gerador,
      tamanho: resultado.pdf.length,
      paginas: contarPaginas(resultado.pdf),
      duracaoMs: resultado.duracaoMs,
      concluidoEm: new Date(),
    })
    .where(eq(relatorios.id, linha.id))
    .returning()
    .get();
  return { ok: true, relatorio: pronto, reaproveitado: false };
}

/** Nome do arquivo para baixar: "Mensal · setembro/2026" → "Mensal - setembro-2026.pdf". */
export function nomeArquivoPdf(titulo: string) {
  return `${titulo.replace(/[/\\:*?"<>|]/g, '-').replace(/ · /g, ' - ')}.pdf`;
}

// --- Agendados ---

/**
 * Quem "envia" os agendados: quem salvou a configuração dos relatórios por último (o e-mail
 * sai em nome dele) ou, sem ninguém, o primeiro administrador.
 */
async function autorDosAgendados(db: Db, env: { ADMIN_INICIAL_EMAIL?: string }) {
  const campos = { id: usuarios.id, email: usuarios.email, nome: usuarios.nome };
  const quemSalvou = await db
    .select(campos)
    .from(configuracoes)
    .innerJoin(usuarios, eq(usuarios.id, configuracoes.atualizadoPor))
    .where(and(eq(configuracoes.chave, 'relatorios'), eq(usuarios.ativo, true)))
    .get();
  if (quemSalvou) return quemSalvou;
  const email = env.ADMIN_INICIAL_EMAIL?.trim().toLowerCase();
  return email
    ? ((await db.select(campos).from(usuarios).where(eq(usuarios.email, email)).get()) ?? null)
    : null;
}

/** "setembro/2026" ou, no retrato, "Pendentes em 20/10/2026 às 16:00". */
function periodoDoEmail(pedido: PedidoRelatorioValido, momento: number) {
  if (RELATORIOS[pedido.tipo].periodo === 'retrato') {
    const [dia, hora] = momentoBrasilia(momento).split(' ');
    return `${RELATORIOS[pedido.tipo].nome} em ${dia} às ${hora}`;
  }
  return descreverPeriodo(pedido.tipo, pedido.inicio, pedido.fim);
}

/**
 * Monta e envia o e-mail do relatório com o PDF anexo (agendados e "Enviar por e-mail" da tela),
 * no desenho dos alertas, com os números principais do relatório.
 */
export async function enviarPorEmail(
  db: Db,
  env: EnvRelatorios,
  r: LinhaRelatorio,
  relatorio: { pedido: PedidoRelatorioValido; montado: RelatorioMontado },
  para: string[],
  autor: { id: number; email: string; nome: string },
  fetcher: typeof fetch,
  opcoes: {
    modelo: { assunto: string; abertura: string };
    momento: number;
    local?: boolean;
  },
): Promise<{ emailId: number; erro: string | null }> {
  const objeto = r.chaveR2 ? await env.ARQUIVOS.get(r.chaveR2) : null;
  if (!objeto) throw new Error('O PDF do relatório não está no armazenamento.');
  const pdf = new Uint8Array(await objeto.arrayBuffer());
  const contas = await prepararContas(db, env, opcoes.local ?? false, fetcher);
  const d = destinos(contas, para, []);
  const falha = falhaInicial(contas, d.para, 'O relatório está sem destinatários com e-mail.');
  const { dados } = relatorio.montado;
  const montado = montarEmailRelatorio({
    momento: opcoes.momento,
    ambienteTestes: contas.testes
      ? { destinatariosReais: d.reais, redirecionadoPara: d.para }
      : null,
    rodape: contas.rodape,
    logo: 'cid:logo',
    titulo: r.titulo,
    nome: `Relatório ${RELATORIOS[relatorio.pedido.tipo].nome.toLowerCase()}`,
    periodo: periodoDoEmail(relatorio.pedido, opcoes.momento),
    alcance: dados.alcance,
    indicadores: dados.indicadores.map((i) => [textoDaCelula(i.valor), i.rotulo]),
    arquivo: nomeArquivoPdf(r.titulo),
    modelo: opcoes.modelo,
  });
  const [criado] = await gravarMensagens(
    db,
    env,
    {
      tipo: 'relatorio',
      notaIds: [],
      conversa: null,
      partes: [{ montado, anexos: { fotos: 0, comunicados: 0, danfes: 0, xmls: 0 } }],
      para: d.para,
      copia: d.copia,
      reais: d.reais,
      modo: d.modo,
      agendadoPara: null,
      falhaInicial: falha,
    },
    contas,
    [LOGO],
    autor,
  );
  if (falha) return { emailId: criado.id, erro: falha };
  const anexo = new TextEncoder().encode(
    parteDeAnexo(criado.separador, {
      nome: nomeArquivoPdf(r.titulo),
      tipo: 'application/pdf',
      base64: paraBase64(pdf),
    }),
  );
  const recebido = await receberAnexos(
    db,
    env,
    criado.id,
    new Response(anexo).body,
    anexo.length,
    autor,
    fetcher,
  );
  if (!recebido.ok) return { emailId: criado.id, erro: recebido.erro };
  return {
    emailId: criado.id,
    erro: recebido.envio.situacao === 'falhou' ? recebido.envio.erro : null,
  };
}

export type ResultadoEnvioRelatorio = {
  situacao: 'enviado' | 'falhou' | 'vazio';
  relatorio: LinhaRelatorio | null;
  emailId: number | null;
  erro: string | null;
};

/**
 * Monta o relatório agora, gera (ou reaproveita) o PDF e envia por e-mail. Com `pularVazio`, o
 * relatório sem nada a mostrar não gera nem envia (situação `vazio`).
 */
export async function gerarEEnviarRelatorio(
  db: Db,
  env: EnvRelatorios,
  pedido: PedidoRelatorioValido,
  destinatarios: readonly DestinatarioAlerta[],
  autor: { id: number; email: string; nome: string },
  fetcher: typeof fetch,
  opcoes: {
    modelo: { assunto: string; abertura: string };
    momento: number;
    usuarioId: number | null;
    local: boolean;
    pularVazio?: boolean;
  },
): Promise<ResultadoEnvioRelatorio> {
  const montado = await montarRelatorio(db, pedido, opcoes.momento);
  if (opcoes.pularVazio && relatorioVazio(pedido.tipo, montado.dados.indicadores)) {
    return { situacao: 'vazio', relatorio: null, emailId: null, erro: null };
  }
  const gerado = await gerarRelatorio(db, env, pedido, {
    usuarioId: opcoes.usuarioId,
    local: opcoes.local,
    agora: opcoes.momento,
    fetcher,
    montado,
  });
  if (!gerado.ok) {
    return { situacao: 'falhou', relatorio: gerado.relatorio, emailId: null, erro: gerado.erro };
  }
  const email = await enviarPorEmail(
    db,
    env,
    gerado.relatorio,
    { pedido, montado },
    await enderecosDoAlerta(db, destinatarios, []),
    autor,
    fetcher,
    { modelo: opcoes.modelo, momento: opcoes.momento, local: opcoes.local },
  );
  return {
    situacao: email.erro ? 'falhou' : 'enviado',
    relatorio: gerado.relatorio,
    emailId: email.emailId,
    erro: email.erro,
  };
}

/** Pedido guardado de um envio único agendado (`alertas_envios.detalhes`). */
const envioUnicoSchema = z.object({
  pedido: pedidoRelatorioSchema,
  destinatarios: z.array(destinatarioAlertaSchema),
  autorId: z.number().int(),
});

/**
 * "Enviar por e-mail" numa data e hora: guarda só o pedido e os destinatários (situação
 * `agendado`, `executado_em` = a hora marcada); o cron gera o PDF e envia na hora.
 */
export async function agendarEnvioUnico(
  db: Db,
  dados: z.input<typeof envioUnicoSchema>,
  agendadoPara: number,
) {
  return db
    .insert(alertasEnvios)
    .values({
      tipo: `relatorio-${dados.pedido.tipo}`,
      referencia: `envio-${crypto.randomUUID()}`,
      periodo: diaEmBrasilia(agendadoPara),
      situacao: 'agendado',
      detalhes: envioUnicoSchema.parse(dados),
      executadoEm: new Date(agendadoPara),
    })
    .returning({ id: alertasEnvios.id })
    .get();
}

/**
 * Envios únicos ainda por sair, para a aba "Agendados" do histórico de e-mails: o e-mail só
 * existe na hora do envio, então eles aparecem a partir daqui.
 */
export async function relatoriosAgendados(db: Db) {
  const linhas = await db
    .select({
      id: alertasEnvios.id,
      detalhes: alertasEnvios.detalhes,
      executadoEm: alertasEnvios.executadoEm,
    })
    .from(alertasEnvios)
    .where(eq(alertasEnvios.situacao, 'agendado'))
    .orderBy(asc(alertasEnvios.executadoEm))
    .all();
  const envios = linhas.flatMap((l) => {
    const d = envioUnicoSchema.safeParse(l.detalhes);
    return d.success ? [{ id: l.id, agendadoPara: l.executadoEm.getTime(), ...d.data }] : [];
  });
  const autores = envios.length
    ? await db
        .select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email })
        .from(usuarios)
        .where(naLista(usuarios.id, [...new Set(envios.map((e) => e.autorId))]))
        .all()
    : [];
  return envios.map((e) => {
    const autor = autores.find((a) => a.id === e.autorId);
    return {
      id: e.id,
      agendadoPara: e.agendadoPara,
      relatorio: RELATORIOS[e.pedido.tipo].nome,
      por: autor ? autor.nome || autor.email : '—',
      destinatarios: e.destinatarios.length,
    };
  });
}

/**
 * Cancela um envio único ainda agendado (só quem agendou ou o administrador). Devolve o que foi
 * cancelado, para a auditoria.
 */
export async function cancelarRelatorioAgendado(
  db: Db,
  id: number,
  autor: { id: number; permissoes: readonly string[] },
): Promise<
  | { ok: true; cancelado: { tipo: string; agendadoPara: number } }
  | { ok: false; status: 403 | 409; erro: string }
> {
  const linha = await db
    .select({ detalhes: alertasEnvios.detalhes })
    .from(alertasEnvios)
    .where(and(eq(alertasEnvios.id, id), eq(alertasEnvios.situacao, 'agendado')))
    .get();
  const envio = linha ? envioUnicoSchema.safeParse(linha.detalhes) : null;
  if (!envio?.success) {
    return { ok: false, status: 409, erro: 'Este relatório já saiu ou não está agendado.' };
  }
  if (envio.data.autorId !== autor.id && !autor.permissoes.includes('painelAdmin')) {
    return { ok: false, status: 403, erro: 'Só quem agendou ou o administrador pode cancelar.' };
  }
  const apagado = await db
    .delete(alertasEnvios)
    .where(and(eq(alertasEnvios.id, id), eq(alertasEnvios.situacao, 'agendado')))
    .returning({ tipo: alertasEnvios.tipo, executadoEm: alertasEnvios.executadoEm })
    .get();
  if (!apagado) return { ok: false, status: 409, erro: 'Este relatório começou a sair agora.' };
  return {
    ok: true,
    cancelado: { tipo: apagado.tipo, agendadoPara: apagado.executadoEm.getTime() },
  };
}

/** Envios únicos que chegaram na hora (cron): o retrato (pendentes) é o do momento do envio. */
async function enviarRelatoriosUnicos(
  db: Db,
  env: EnvRelatorios & { ADMIN_INICIAL_EMAIL?: string },
  momento: number,
  fetcher: typeof fetch,
) {
  const devidos = await db
    .select({ id: alertasEnvios.id, detalhes: alertasEnvios.detalhes })
    .from(alertasEnvios)
    .where(
      and(
        eq(alertasEnvios.situacao, 'agendado'),
        lte(alertasEnvios.executadoEm, new Date(momento)),
      ),
    )
    .orderBy(asc(alertasEnvios.executadoEm))
    .limit(20)
    .all();
  const { agendamentos } = await lerConfiguracao(db, 'relatorios');
  let enviados = 0;
  let falhas = 0;
  for (const linha of devidos) {
    // Toma o envio só se ainda estiver agendado: duas execuções ao mesmo tempo não repetem.
    const tomado = await db
      .update(alertasEnvios)
      .set({ situacao: 'falhou', erro: 'O envio não terminou.', executadoEm: new Date(momento) })
      .where(and(eq(alertasEnvios.id, linha.id), eq(alertasEnvios.situacao, 'agendado')))
      .returning({ id: alertasEnvios.id })
      .get();
    if (!tomado) continue;
    const marcar = (dados: Partial<typeof alertasEnvios.$inferInsert>) =>
      db.update(alertasEnvios).set(dados).where(eq(alertasEnvios.id, linha.id));
    try {
      const { pedido, destinatarios, autorId } = envioUnicoSchema.parse(linha.detalhes);
      const autor =
        (await db
          .select({ id: usuarios.id, email: usuarios.email, nome: usuarios.nome })
          .from(usuarios)
          .where(and(eq(usuarios.id, autorId), eq(usuarios.ativo, true)))
          .get()) ?? (await autorDosAgendados(db, env));
      if (!autor) throw new Error('Não há usuário para enviar o relatório agendado.');
      const r = await gerarEEnviarRelatorio(
        db,
        env,
        { ...pedido, forcar: pedido.forcar || RELATORIOS[pedido.tipo].periodo === 'retrato' },
        destinatarios,
        autor,
        fetcher,
        { modelo: agendamentos[pedido.tipo].modelo, momento, usuarioId: autor.id, local: false },
      );
      await marcar({
        situacao: r.situacao,
        erro: r.erro,
        quantidade: 1,
        relatorioId: r.relatorio?.id,
        emailId: r.emailId,
      });
      if (r.situacao === 'enviado') enviados++;
      else falhas++;
    } catch (erro) {
      await marcar({ erro: erro instanceof Error ? erro.message : String(erro) });
      throw erro;
    }
  }
  return { enviados, falhas };
}

/**
 * Relatórios agendados (cron a cada 5 minutos): os envios únicos que chegaram na hora e os
 * recorrentes. Cada recorrente grava a execução em `alertas_envios` antes de gerar (o índice
 * único impede repetir no mesmo período), aplica o filtro e o "quando vazio" da configuração,
 * gera o PDF e envia por e-mail.
 */
export async function enviarRelatoriosAgendados(
  db: Db,
  env: EnvRelatorios & { ADMIN_INICIAL_EMAIL?: string },
  momento: number,
  fetcher: typeof fetch = fetch,
) {
  const unicos = await enviarRelatoriosUnicos(db, env, momento, fetcher);
  const { agendamentos } = await lerConfiguracao(db, 'relatorios');
  let enviados = unicos.enviados;
  let falhas = unicos.falhas;
  for (const tipo of TIPOS_RELATORIO) {
    const ag = agendamentos[tipo];
    const devido = agendamentoDevido(tipo, ag, momento);
    if (!devido) continue;
    const execucao = await db
      .insert(alertasEnvios)
      .values({
        tipo: `relatorio-${tipo}`,
        periodo: devido.periodo,
        situacao: 'enviado',
        executadoEm: new Date(momento),
      })
      .onConflictDoNothing()
      .returning({ id: alertasEnvios.id })
      .get();
    if (!execucao) continue;
    const marcar = (dados: Partial<typeof alertasEnvios.$inferInsert>) =>
      db.update(alertasEnvios).set(dados).where(eq(alertasEnvios.id, execucao.id));
    try {
      const autor = await autorDosAgendados(db, env);
      if (!autor) throw new Error('Não há usuário para enviar o relatório agendado.');
      const pedido = pedidoRelatorioSchema.parse({
        tipo,
        inicio: devido.inicio,
        fim: devido.fim,
        fornecedorId: ag.fornecedorId,
        raizCnpj: ag.raizCnpj,
        filialId: ag.filialId,
        // O retrato é o do momento do envio, não um PDF tirado antes no mesmo dia.
        forcar: RELATORIOS[tipo].periodo === 'retrato',
      });
      const r = await gerarEEnviarRelatorio(db, env, pedido, ag.destinatarios, autor, fetcher, {
        modelo: ag.modelo,
        momento,
        usuarioId: null,
        local: false,
        pularVazio: !ag.enviarVazio,
      });
      await marcar({
        situacao: r.situacao,
        erro: r.erro,
        quantidade: r.situacao === 'vazio' ? 0 : 1,
        relatorioId: r.relatorio?.id,
        emailId: r.emailId,
      });
      if (r.situacao === 'enviado') enviados++;
      else if (r.situacao === 'falhou') falhas++;
    } catch (erro) {
      await marcar({
        situacao: 'falhou',
        erro: erro instanceof Error ? erro.message : String(erro),
      });
      throw erro;
    }
  }
  return { enviados, falhas };
}

// --- Retenção ---

/** Limpeza diária: apaga do R2 os PDFs além do prazo `retencao.relatorios` (a linha fica). */
export async function apagarPdfsVencidos(
  db: Db,
  env: { ARQUIVOS: R2Bucket },
  momento: number,
  lote = 200,
) {
  const { relatorios: prazo } = await lerConfiguracao(db, 'retencao');
  const limite = inicioDoPrazo(momento, prazo);
  const vencidos = await db
    .select({ id: relatorios.id, chaveR2: relatorios.chaveR2 })
    .from(relatorios)
    .where(
      and(
        isNotNull(relatorios.chaveR2),
        isNull(relatorios.arquivoApagadoEm),
        lt(relatorios.criadoEm, limite),
      ),
    )
    .limit(lote);
  if (!vencidos.length) return { apagados: 0 };
  await env.ARQUIVOS.delete(vencidos.map((r) => r.chaveR2!));
  const agora = new Date(momento);
  for (const r of vencidos) {
    await db.update(relatorios).set({ arquivoApagadoEm: agora }).where(eq(relatorios.id, r.id));
  }
  return { apagados: vencidos.length };
}
