import logoDataUrl from '../../../public/marca/logo.png?inline';
import { and, asc, desc, eq, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { Configuracao } from '@/shared/configuracoes';
import { contarAnexos, type criarEmailNfdSchema, type TipoAnexoNfd } from '@/shared/emails/envio';
import {
  fimDaMensagem,
  gerarSeparador,
  inicioDaMensagem,
  paraBase64,
  type ImagemEmbutida,
} from '@/shared/emails/mime';
import {
  montarEmailNfd,
  montarParteSeguinte,
  type DadosEmailNfd,
  type NotaDoEmail,
} from '@/shared/emails/modelo-nfd';
import { codigoLancamento } from '@/shared/notas';
import { registrarAuditoria } from '../db/auditoria';
import { naLista, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  arquivos,
  comerciais,
  emails,
  emailsFixos,
  emailsNotas,
  filiais,
  fornecedores,
  fornecedoresComerciais,
  lancamentos,
  notas,
  usuarios,
  xmlsNotas,
} from '../db/schema';
import {
  clienteGmailSimulado,
  juntarFluxos,
  MENSAGENS_FALHA_GMAIL,
  prepararGmail,
  type CacheTokensGmail,
  type ClienteGmail,
} from './gmail';
import { inicioDoDia } from './lancamento';
import { emitirEmailNfd, entregasWebhook, eventosPorNota } from './webhooks';

/**
 * E-mail de NFD (requisitos §7 e §10): um por fornecedor, com as notas dele.
 *
 * 1. `criarEmailNfd`: o Worker decide destinatários e assunto, monta o HTML (modelo de
 *    `src/shared/emails`) e o começo da mensagem, e guarda no R2.
 * 2. `receberAnexos`: o navegador manda os anexos já codificados; o Worker junta ao começo
 *    sem ler o conteúdo (requisitos §18.3) e guarda a mensagem pronta no R2.
 * 3. `enviarEmail`: agora ou na hora agendada (tarefa agendada do Worker), pelo Gmail.
 */

export type EnvEmails = {
  AMBIENTE: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  CHAVE_CRIPTOGRAFIA?: string;
  ARQUIVOS: R2Bucket;
};

type Usuario = { id: number; email: string; nome: string };

const codificador = new TextEncoder();

/** Onde cada coisa fica no R2. */
export const caminhosR2 = {
  inicio: (id: number) => `emails/${id}/inicio.eml`,
  mensagem: (id: number) => `emails/${id}/mensagem.eml`,
  html: (id: number) => `emails/${id}/corpo.html`,
};

/** O logo vai embutido em todo e-mail (`cid:logo`). */
export const LOGO: ImagemEmbutida = {
  cid: 'logo',
  tipo: 'image/png',
  nome: 'logo.png',
  base64: logoDataUrl.slice(logoDataUrl.indexOf(',') + 1),
};

// --- Destinatários ---

export type FornecedorDoEmail = {
  id: number | null;
  cnpj: string;
  razaoSocial: string;
  filial: string | null;
  comerciais: string[];
  para: string[];
  copia: string[];
};

/**
 * Destinatários do e-mail de NFD (requisitos §10.2): e-mails fixos de NFD em "Para";
 * comerciais do fornecedor e, se o cadastro pedir, os contatos do fornecedor em cópia
 * (rodada 3a, prévia dos e-mails). Fornecedor ainda sem cadastro: só os fixos.
 */
export async function fornecedoresDoEmail(
  db: Db,
  filtro: { ids?: number[]; cnpjs?: string[] },
): Promise<FornecedorDoEmail[]> {
  const fixos = await fixosDeNfd(db);

  const condicoes = [
    filtro.ids?.length ? naLista(fornecedores.id, filtro.ids) : undefined,
    filtro.cnpjs?.length ? naLista(fornecedores.cnpj, filtro.cnpjs) : undefined,
  ].filter(Boolean);
  const cadastrados = condicoes.length
    ? await db
        .select({
          id: fornecedores.id,
          cnpj: fornecedores.cnpj,
          razaoSocial: fornecedores.razaoSocial,
          emails: fornecedores.emails,
          copiaContatos: fornecedores.copiaContatos,
          filial: filiais.nome,
        })
        .from(fornecedores)
        .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
        .where(or(...condicoes))
        .all()
    : [];
  const atendem = cadastrados.length
    ? await db
        .select({
          fornecedorId: fornecedoresComerciais.fornecedorId,
          nome: comerciais.nome,
          email: comerciais.email,
        })
        .from(fornecedoresComerciais)
        .innerJoin(comerciais, eq(comerciais.id, fornecedoresComerciais.comercialId))
        .where(
          and(
            naLista(
              fornecedoresComerciais.fornecedorId,
              cadastrados.map((f) => f.id),
            ),
            eq(comerciais.ativo, true),
          ),
        )
        .orderBy(asc(comerciais.nome))
        .all()
    : [];

  return cadastrados.map((f) => {
    const doFornecedor = atendem.filter((a) => a.fornecedorId === f.id);
    const copia = [
      ...doFornecedor.map((a) => a.email),
      ...(f.copiaContatos ? f.emails : []),
    ].filter((email, i, lista) => lista.indexOf(email) === i && !fixos.includes(email));
    return {
      id: f.id,
      cnpj: f.cnpj,
      razaoSocial: f.razaoSocial,
      filial: f.filial,
      comerciais: doFornecedor.map((a) => a.nome),
      para: fixos.length ? fixos : copia,
      copia: fixos.length ? copia : [],
    };
  });
}

/** E-mails fixos de NFD (para o fornecedor que ainda não tem cadastro, na prévia). */
export async function fixosDeNfd(db: Db): Promise<string[]> {
  const linhas = await db
    .select({ email: emailsFixos.email, tipos: emailsFixos.tipos })
    .from(emailsFixos)
    .where(eq(emailsFixos.ativo, true))
    .all();
  return linhas.filter((l) => l.tipos.includes('nfd')).map((l) => l.email);
}

// --- Anexos de cada nota ---

export type AnexosDisponiveis = {
  notaId: number;
  numero: number;
  documento: 'nfd' | 'nf-venda';
  fotos: { id: number; nome: string; tamanho: number }[];
  comunicados: { id: number; nome: string; tamanho: number }[];
  xml: boolean;
  danfe: boolean;
};

/**
 * O que pode ir anexado em cada nota (do lançamento ou escolhidas), já com o que o Admin desligou
 * (requisitos §10.3). O DANFE só existe com o Meu DANFE de verdade e nota com chave.
 */
export async function anexosDasNotas(
  db: Db,
  filtro: { lancamentoId: number } | { notaIds: number[] },
  config: Configuracao<'emailNfd'>,
  danfeDisponivel: boolean,
) {
  const linhas = await db
    .select({
      notaId: notas.id,
      numero: notas.numero,
      documento: notas.documento,
      chave: notas.chave,
      fornecedorId: notas.fornecedorId,
      razaoSocial: fornecedores.razaoSocial,
      temXml: sql<number>`exists(select 1 from ${xmlsNotas} where ${xmlsNotas.chave} = ${notas.chave})`,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(
      and(
        'lancamentoId' in filtro
          ? eq(notas.lancamentoId, filtro.lancamentoId)
          : naLista(notas.id, filtro.notaIds),
        isNull(notas.excluidoEm),
      ),
    )
    .orderBy(asc(notas.id))
    .all();
  const guardados = linhas.length
    ? await db
        .select({
          id: arquivos.id,
          notaId: arquivos.notaId,
          categoria: arquivos.categoria,
          nome: arquivos.nome,
          tamanho: arquivos.tamanho,
        })
        .from(arquivos)
        .where(
          and(
            naLista(
              arquivos.notaId,
              linhas.map((l) => l.notaId),
            ),
            isNull(arquivos.excluidoEm),
          ),
        )
        .orderBy(asc(arquivos.id))
        .all()
    : [];

  const porFornecedor = new Map<
    number,
    { fornecedorId: number; razaoSocial: string; notas: AnexosDisponiveis[] }
  >();
  for (const l of linhas) {
    const grupo = porFornecedor.get(l.fornecedorId) ?? {
      fornecedorId: l.fornecedorId,
      razaoSocial: l.razaoSocial,
      notas: [],
    };
    const daNota = guardados.filter((a) => a.notaId === l.notaId);
    const arquivo = ({ id, nome, tamanho }: (typeof daNota)[number]) => ({ id, nome, tamanho });
    grupo.notas.push({
      notaId: l.notaId,
      numero: l.numero,
      documento: l.documento,
      fotos: config.anexos.fotos ? daNota.filter((a) => a.categoria === 'foto').map(arquivo) : [],
      // O comunicado de retorno vai sempre que houver (requisitos §10.3).
      comunicados: daNota.filter((a) => a.categoria === 'comunicado').map(arquivo),
      xml: config.anexos.xml && Boolean(l.temXml),
      danfe: config.anexos.danfe && danfeDisponivel && l.chave != null,
    });
    porFornecedor.set(l.fornecedorId, grupo);
  }
  return [...porFornecedor.values()];
}

/** A nota no formato do modelo do e-mail. */
export function notaParaEmail(
  n: typeof notas.$inferSelect,
  anexos: NotaDoEmail['anexos'],
): NotaDoEmail {
  return {
    numero: n.numero,
    documento: n.documento,
    tipo: n.tipo,
    nfOrigem: n.documento === 'nfd' ? (n.nfOrigem?.numero ?? null) : null,
    percentualDevolvido: n.percentualDevolvido,
    emissao: n.emissao.getTime(),
    motivo: n.motivo,
    observacoes: n.observacoes,
    itens: n.itens,
    volumes: n.volumes,
    especie: n.especie,
    pesoBruto: n.pesoBruto,
    pallets: n.pallets,
    valorCentavos: n.valorCentavos,
    anexos,
  };
}

/**
 * Notas que já tiveram e-mail (enviado, agendado ou saindo), com o último: quando e por quem
 * (rodada 7, "aviso de e-mail já enviado").
 */
export async function notasJaEnviadas(db: Db, notaIds: number[]) {
  if (!notaIds.length) return [];
  const linhas = await db
    .select({
      notaId: emailsNotas.notaId,
      emailId: emails.id,
      situacao: emails.situacao,
      enviadoEm: emails.enviadoEm,
      agendadoPara: emails.agendadoPara,
      criadoEm: emails.criadoEm,
      por: sql<string>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
    })
    .from(emailsNotas)
    .innerJoin(emails, eq(emails.id, emailsNotas.emailId))
    .innerJoin(usuarios, eq(usuarios.id, emails.criadoPor))
    .where(
      and(
        naLista(emailsNotas.notaId, notaIds),
        // Só os de NFD: os de transferência, venda e reabertura também ficam ligados às notas.
        eq(emails.tipo, 'nfd'),
        eq(emails.parte, 1),
        inArray(emails.situacao, ['enviado', 'agendado', 'enviando']),
      ),
    )
    .orderBy(desc(emails.id))
    .all();
  const porNota = new Map<
    number,
    {
      notaId: number;
      emailId: number;
      situacao: string;
      quando: number;
      por: string;
      vezes: number;
    }
  >();
  for (const l of linhas) {
    const atual = porNota.get(l.notaId);
    if (atual) {
      atual.vezes++;
      continue;
    }
    porNota.set(l.notaId, {
      notaId: l.notaId,
      emailId: l.emailId,
      situacao: l.situacao,
      quando: (l.enviadoEm ?? l.agendadoPara ?? l.criadoEm).getTime(),
      por: l.por,
      vezes: 1,
    });
  }
  return [...porNota.values()];
}

/**
 * Notas escolhidas para o e-mail depois do lançamento, agrupadas por fornecedor (um e-mail por
 * fornecedor): destinatários, dados para a prévia, anexos e se já tiveram e-mail.
 */
export async function selecaoParaEmail(
  db: Db,
  notaIds: number[],
  config: Configuracao<'emailNfd'>,
  danfeDisponivel: boolean,
) {
  const linhas = await db
    .select()
    .from(notas)
    .where(and(naLista(notas.id, notaIds), isNull(notas.excluidoEm)))
    .all();
  const [anexos, jaEnviadas, destinatarios] = await Promise.all([
    anexosDasNotas(db, { notaIds }, config, danfeDisponivel),
    notasJaEnviadas(db, notaIds),
    fornecedoresDoEmail(db, { ids: [...new Set(linhas.map((n) => n.fornecedorId))] }),
  ]);
  // E-mails anteriores destas notas: com eles dá para responder na mesma conversa (rodada 7).
  const idsConversas = [...new Set(jaEnviadas.map((j) => j.emailId))];
  const conversas = idsConversas.length
    ? await db
        .select({
          id: emails.id,
          fornecedorId: emails.fornecedorId,
          assunto: emails.assunto,
          para: emails.para,
          copia: emails.copia,
          situacao: emails.situacao,
        })
        .from(emails)
        .where(naLista(emails.id, idsConversas))
        .all()
    : [];
  return anexos.map((grupo) => {
    const fornecedor = destinatarios.find((f) => f.id === grupo.fornecedorId)!;
    return {
      ...grupo,
      /** Só os e-mails que já saíram: um agendado ainda não tem conversa para responder. */
      conversas: conversas
        .filter((c) => c.fornecedorId === grupo.fornecedorId && c.situacao === 'enviado')
        .map(({ id, assunto, para, copia }) => ({
          emailId: id,
          assunto: `Re: ${assunto.replace(/^Re: /, '')}`,
          para,
          copia,
        })),
      cnpj: fornecedor.cnpj,
      filial: fornecedor.filial,
      comerciais: fornecedor.comerciais,
      para: fornecedor.para,
      copia: fornecedor.copia,
      notas: grupo.notas.map((anexosDaNota) => {
        const nota = linhas.find((n) => n.id === anexosDaNota.notaId)!;
        return {
          ...anexosDaNota,
          lancamentoId: nota.lancamentoId,
          dados: notaParaEmail(nota, {
            fotos: anexosDaNota.fotos.length,
            comunicados: anexosDaNota.comunicados.length,
            danfe: anexosDaNota.danfe,
            xml: anexosDaNota.xml,
          }),
          jaEnviado: jaEnviadas.find((j) => j.notaId === anexosDaNota.notaId) ?? null,
        };
      }),
    };
  });
}

// --- Criar ---

export type ResultadoCriacao =
  | {
      ok: true;
      modo: 'real' | 'simulado';
      emails: { id: number; parte: number; separador: string }[];
    }
  | { ok: false; status: 404 | 409 | 422 | 503; erro: string };

/** Ambiente de testes ou computador local: os e-mails não vão aos destinatários reais. */
export function ambienteDeTestes(env: Pick<EnvEmails, 'AMBIENTE'>, local: boolean) {
  return env.AMBIENTE === 'testes' || local;
}

export async function criarEmailNfd(
  db: Db,
  env: EnvEmails,
  pedido: z.output<typeof criarEmailNfdSchema>,
  usuario: Usuario,
  local: boolean,
  fetcher: typeof fetch = fetch,
): Promise<ResultadoCriacao> {
  if (pedido.agendadoPara != null && pedido.agendadoPara <= Date.now() - 60_000) {
    return { ok: false, status: 422, erro: 'Escolha uma data e hora futuras para o envio.' };
  }

  // As notas do e-mail: as do fornecedor no lançamento, ou as escolhidas depois.
  let doFornecedor: (typeof notas.$inferSelect)[];
  let lancamentoId: number | null;
  let momento: number;
  /** E-mail anterior, quando este responde na mesma conversa. */
  let conversa: typeof emails.$inferSelect | null = null;
  const posterior = pedido.lancamentoId == null;
  if (pedido.lancamentoId != null) {
    const lancamento = await db
      .select({
        id: lancamentos.id,
        usuarioId: lancamentos.usuarioId,
        criadoEm: lancamentos.criadoEm,
      })
      .from(lancamentos)
      .where(eq(lancamentos.id, pedido.lancamentoId))
      .get();
    if (!lancamento || lancamento.usuarioId !== usuario.id) {
      return { ok: false, status: 404, erro: 'Lançamento não encontrado.' };
    }
    const existente = await db
      .select({ id: emails.id })
      .from(emails)
      .where(
        and(
          eq(emails.lancamentoId, lancamento.id),
          eq(emails.fornecedorId, pedido.fornecedorId),
          sql`${emails.situacao} <> 'falhou'`,
        ),
      )
      .get();
    if (existente) {
      return {
        ok: false,
        status: 409,
        erro: 'O e-mail deste fornecedor já foi enviado neste lançamento.',
      };
    }
    doFornecedor = await db
      .select()
      .from(notas)
      .where(
        and(
          eq(notas.lancamentoId, lancamento.id),
          eq(notas.fornecedorId, pedido.fornecedorId),
          isNull(notas.excluidoEm),
        ),
      )
      .orderBy(asc(notas.id))
      .all();
    if (!doFornecedor.length) {
      return { ok: false, status: 404, erro: 'Não há notas deste fornecedor no lançamento.' };
    }
    lancamentoId = lancamento.id;
    momento = lancamento.criadoEm.getTime();
  } else {
    const ids = [...new Set(pedido.notaIds)];
    doFornecedor = await db
      .select()
      .from(notas)
      .where(and(naLista(notas.id, ids), isNull(notas.excluidoEm)))
      .orderBy(asc(notas.id))
      .all();
    if (doFornecedor.length !== ids.length) {
      return { ok: false, status: 404, erro: 'Uma das notas não foi encontrada.' };
    }
    if (doFornecedor.some((n) => n.fornecedorId !== pedido.fornecedorId)) {
      return {
        ok: false,
        status: 422,
        erro: 'O e-mail de NFD leva as notas de um fornecedor só.',
      };
    }
    // Nota que já teve e-mail só vai de novo com a confirmação de quem envia.
    const jaEnviadas = await notasJaEnviadas(db, ids);
    if (jaEnviadas.length && !pedido.reenviar) {
      return {
        ok: false,
        status: 409,
        erro:
          jaEnviadas.length === 1
            ? 'Uma das notas já teve e-mail. Confirme para enviar de novo.'
            : `${jaEnviadas.length} notas já tiveram e-mail. Confirme para enviar de novo.`,
      };
    }
    if (pedido.responderA != null) {
      const anterior = await db.select().from(emails).where(eq(emails.id, pedido.responderA)).get();
      const daConversa = anterior
        ? await db
            .select({ notaId: emailsNotas.notaId })
            .from(emailsNotas)
            .where(eq(emailsNotas.emailId, anterior.id))
            .all()
        : [];
      if (
        !anterior ||
        anterior.tipo !== 'nfd' ||
        anterior.parte !== 1 ||
        anterior.situacao !== 'enviado' ||
        anterior.fornecedorId !== pedido.fornecedorId ||
        !daConversa.some((d) => ids.includes(d.notaId))
      ) {
        return {
          ok: false,
          status: 422,
          erro: 'Não dá para responder nessa conversa: ela não é destas notas. Envie como e-mail novo.',
        };
      }
      conversa = anterior;
    }
    // Todas do mesmo lançamento: o e-mail mostra o código; senão, só a data.
    const lancamentosDasNotas = new Set(doFornecedor.map((n) => n.lancamentoId));
    lancamentoId = lancamentosDasNotas.size === 1 ? doFornecedor[0].lancamentoId : null;
    momento = Date.now();
  }

  const [config, configGmail, gmail, [fornecedor], autor] = await Promise.all([
    lerConfiguracao(db, 'emailNfd'),
    lerConfiguracao(db, 'gmail'),
    prepararGmail(db, env, local, fetcher),
    fornecedoresDoEmail(db, { ids: [pedido.fornecedorId] }),
    db
      .select({ assinaturaArquivo: usuarios.assinaturaArquivo })
      .from(usuarios)
      .where(eq(usuarios.id, usuario.id))
      .get(),
  ]);

  // Os anexos pedidos existem? (Contagem por nota e tipo.)
  const disponiveis = (
    await anexosDasNotas(db, { notaIds: doFornecedor.map((n) => n.id) }, config, true)
  ).find((g) => g.fornecedorId === pedido.fornecedorId)!.notas;
  const pedidos = pedido.partes.flatMap((p) => p.anexos);
  for (const nota of disponiveis) {
    const daNota = pedidos.filter((a) => a.notaId === nota.notaId);
    const conta = (tipo: TipoAnexoNfd) => daNota.filter((a) => a.tipo === tipo).length;
    if (
      conta('foto') > nota.fotos.length ||
      conta('comunicado') > nota.comunicados.length ||
      conta('xml') > (nota.xml ? 1 : 0) ||
      conta('danfe') > (nota.danfe ? 1 : 0)
    ) {
      return { ok: false, status: 422, erro: 'Um anexo pedido não pertence às notas.' };
    }
  }
  if (pedidos.some((a) => !disponiveis.some((n) => n.notaId === a.notaId))) {
    return { ok: false, status: 422, erro: 'Um anexo pedido não pertence às notas.' };
  }

  // Destinatários e modo de envio.
  const testes = ambienteDeTestes(env, local);
  let reais = [...fornecedor.para, ...fornecedor.copia];
  let modo: 'real' | 'simulado' = gmail.modo === 'real' ? 'real' : 'simulado';
  let para = fornecedor.para;
  let copia = fornecedor.copia;
  if (testes) {
    para = configGmail.destinosAmbienteTestes;
    copia = [];
    if (!para.length) modo = 'simulado';
  }
  if (conversa) {
    // Na mesma conversa: os mesmos destinatários do e-mail anterior (rodada 7).
    if (conversa.modo !== modo) {
      return {
        ok: false,
        status: 422,
        erro:
          conversa.modo === 'simulado'
            ? 'O e-mail anterior foi só simulado: não há conversa para responder. Envie como e-mail novo.'
            : 'Neste ambiente os e-mails não saem de verdade: não dá para responder na conversa. Envie como e-mail novo.',
      };
    }
    para = conversa.para;
    copia = conversa.copia;
    reais = conversa.destinatariosReais ?? [...conversa.para, ...conversa.copia];
  }
  const falhaInicial =
    gmail.modo === 'nao-configurado'
      ? MENSAGENS_FALHA_GMAIL['nao-configurado']
      : !testes && !para.length
        ? 'Sem destinatários: cadastre os e-mails fixos de NFD ou os comerciais do fornecedor.'
        : null;

  const dadosNotas: NotaDoEmail[] = doFornecedor.map((n) => {
    const daNota = pedidos.filter((a) => a.notaId === n.id);
    return notaParaEmail(n, {
      fotos: daNota.filter((a) => a.tipo === 'foto').length,
      comunicados: daNota.filter((a) => a.tipo === 'comunicado').length,
      danfe: daNota.some((a) => a.tipo === 'danfe'),
      xml: daNota.some((a) => a.tipo === 'xml'),
    });
  });
  const numeroDaNota = new Map(doFornecedor.map((n) => [n.id, n.numero]));
  const dados: DadosEmailNfd = {
    codigo: lancamentoId != null ? codigoLancamento(lancamentoId) : null,
    momento,
    usuario: usuario.nome || usuario.email,
    posterior,
    mensagem: pedido.mensagem,
    fornecedor: {
      razaoSocial: fornecedor.razaoSocial,
      cnpj: fornecedor.cnpj,
      filial: fornecedor.filial,
      comerciais: fornecedor.comerciais,
    },
    notas: dadosNotas,
    partes: pedido.partes.map((p) => ({
      ...contarAnexos(p.anexos),
      notas: [...new Set(p.anexos.map((a) => numeroDaNota.get(a.notaId)!))],
    })),
    ambienteTestes: testes ? { destinatariosReais: reais, redirecionadoPara: para } : null,
    imagens: { logo: 'cid:logo', assinatura: autor?.assinaturaArquivo ? 'cid:assinatura' : null },
    modelo: config.modelo,
    visual: config.visual,
  };

  // Imagem da assinatura (pequena: até 300 KB).
  const imagens: ImagemEmbutida[] = [LOGO];
  if (autor?.assinaturaArquivo) {
    const objeto = await env.ARQUIVOS.get(autor.assinaturaArquivo);
    if (objeto) {
      imagens.push({
        cid: 'assinatura',
        tipo: objeto.httpMetadata?.contentType ?? 'image/png',
        nome: 'assinatura.png',
        base64: paraBase64(new Uint8Array(await objeto.arrayBuffer())),
      });
    } else {
      dados.imagens.assinatura = null;
    }
  }

  const remetente = gmail.conta ?? 'envio@rms-transben.invalid';
  const dominio = remetente.split('@')[1];
  const raizConversa = conversa ? await messageIdDaRaiz(db, conversa.id) : null;
  const criados: { id: number; parte: number; separador: string; messageId: string }[] = [];
  for (const [i, parte] of pedido.partes.entries()) {
    const numero = i + 1;
    const montado =
      numero === 1
        ? montarEmailNfd(dados, config.notasDetalhadas)
        : montarParteSeguinte(dados, numero, dados.momento);
    // Na mesma conversa, todas as partes levam o assunto do e-mail anterior com "Re: ".
    const assunto = conversa ? `Re: ${conversa.assunto.replace(/^Re: /, '')}` : montado.assunto;
    const separador = gerarSeparador();
    const messageId = `<rms.${crypto.randomUUID()}@${dominio}>`;
    const linha = await db
      .insert(emails)
      .values({
        tipo: 'nfd',
        lancamentoId,
        fornecedorId: pedido.fornecedorId,
        principalId: criados[0]?.id ?? conversa?.id ?? null,
        parte: numero,
        totalPartes: pedido.partes.length,
        assunto,
        para,
        copia,
        destinatariosReais: testes ? reais : null,
        modo,
        situacao: falhaInicial ? 'falhou' : 'montando',
        erro: falhaInicial,
        agendadoPara: pedido.agendadoPara != null ? new Date(pedido.agendadoPara) : null,
        anexos: contarAnexos(parte.anexos),
        separador,
        messageId,
        criadoPor: usuario.id,
      })
      .returning({ id: emails.id })
      .get();
    criados.push({ id: linha.id, parte: numero, separador, messageId });

    await db
      .insert(emailsNotas)
      .values(doFornecedor.map((n) => ({ emailId: linha.id, notaId: n.id })));
    await env.ARQUIVOS.put(caminhosR2.html(linha.id), montado.html, {
      httpMetadata: { contentType: 'text/html; charset=utf-8' },
    });
    if (!falhaInicial) {
      const inicio = inicioDaMensagem(
        {
          de: { nome: configGmail.nomeRemetente, email: remetente },
          para,
          copia,
          assunto,
          messageId,
          emResposta: numero > 1 ? criados[0].messageId : (conversa?.messageId ?? null),
          raiz: raizConversa ?? criados[0].messageId,
        },
        { texto: montado.texto, html: montado.html, imagens },
        separador,
      );
      await env.ARQUIVOS.put(caminhosR2.inicio(linha.id), inicio);
    }
  }

  if (falhaInicial) return { ok: false, status: 503, erro: falhaInicial };
  return {
    ok: true,
    modo,
    emails: criados.map(({ id, parte, separador }) => ({ id, parte, separador })),
  };
}

// --- Receber os anexos ---

/** Limite do corpo com os anexos: o do Admin, mais o que o base64 acrescenta, com folga. */
function limiteCorpo(config: Configuracao<'emailNfd'>) {
  return Math.ceil(config.limiteAnexosMb * 1024 * 1024 * 1.4) + 2 * 1024 * 1024;
}

/** Guarda no R2 um fluxo de tamanho conhecido (nos testes, em Node, lê tudo antes). */
async function guardarFluxo(
  bucket: R2Bucket,
  caminho: string,
  pedacos: (Uint8Array | ReadableStream<Uint8Array>)[],
  tamanho: number,
) {
  const fluxo = juntarFluxos(pedacos, tamanho);
  const corpo =
    typeof FixedLengthStream === 'function' ? fluxo : await new Response(fluxo).arrayBuffer();
  await bucket.put(caminho, corpo, { httpMetadata: { contentType: 'message/rfc822' } });
}

export type ResultadoEnvio = {
  id: number;
  parte: number;
  situacao: 'agendado' | 'enviado' | 'falhou' | 'enviando';
  modo: 'real' | 'simulado';
  enviadoEm: number | null;
  agendadoPara: number | null;
  erro: string | null;
  faltasArquivadas: number;
};

/**
 * Recebe os anexos de uma parte, já codificados pelo navegador (cada um começando por
 * `--separador`), completa a mensagem e a deixa pronta. Sem agendamento, envia em seguida.
 */
export async function receberAnexos(
  db: Db,
  env: EnvEmails,
  emailId: number,
  corpo: ReadableStream<Uint8Array> | null,
  tamanho: number,
  usuario: Usuario,
  fetcher: typeof fetch = fetch,
): Promise<
  { ok: true; envio: ResultadoEnvio } | { ok: false; status: 404 | 409 | 413; erro: string }
> {
  const email = await db.select().from(emails).where(eq(emails.id, emailId)).get();
  if (!email || email.criadoPor !== usuario.id) {
    return { ok: false, status: 404, erro: 'E-mail não encontrado.' };
  }
  if (email.situacao !== 'montando') {
    return { ok: false, status: 409, erro: 'Os anexos deste e-mail já foram recebidos.' };
  }
  const config = await lerConfiguracao(db, 'emailNfd');
  if (tamanho > limiteCorpo(config)) {
    return { ok: false, status: 413, erro: 'Os anexos passam do tamanho de uma mensagem.' };
  }
  const objetoInicio = await env.ARQUIVOS.get(caminhosR2.inicio(emailId));
  if (!objetoInicio) return { ok: false, status: 404, erro: 'E-mail não encontrado.' };
  const inicio = new Uint8Array(await objetoInicio.arrayBuffer());
  const fim = codificador.encode(fimDaMensagem(email.separador));
  const total = inicio.length + tamanho + fim.length;

  await guardarFluxo(
    env.ARQUIVOS,
    caminhosR2.mensagem(emailId),
    [inicio, ...(corpo && tamanho ? [corpo] : []), fim],
    total,
  );
  await env.ARQUIVOS.delete(caminhosR2.inicio(emailId));
  await db
    .update(emails)
    .set({ situacao: 'agendado', tamanho: total, atualizadoEm: new Date() })
    .where(eq(emails.id, emailId));

  if (email.agendadoPara && email.agendadoPara.getTime() > Date.now()) {
    return { ok: true, envio: await situacaoDoEnvio(db, emailId, 0) };
  }
  return { ok: true, envio: await enviarEmail(db, env, emailId, fetcher) };
}

async function situacaoDoEnvio(
  db: Db,
  id: number,
  faltasArquivadas: number,
): Promise<ResultadoEnvio> {
  const e = await db.select().from(emails).where(eq(emails.id, id)).get();
  return {
    id,
    parte: e!.parte,
    situacao: e!.situacao as ResultadoEnvio['situacao'],
    modo: e!.modo,
    enviadoEm: e!.enviadoEm?.getTime() ?? null,
    agendadoPara: e!.agendadoPara?.getTime() ?? null,
    erro: e!.erro,
    faltasArquivadas,
  };
}

// --- Enviar ---

/** E-mails que saíram de verdade hoje (limite diário do Gmail; requisitos §10.1). */
export async function emailsEnviadosHoje(db: Db, agora = Date.now()): Promise<number> {
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(emails)
    .where(
      and(
        eq(emails.modo, 'real'),
        eq(emails.situacao, 'enviado'),
        gte(emails.enviadoEm, new Date(inicioDoDia(agora))),
      ),
    );
  return total;
}

/**
 * `Message-ID` do primeiro e-mail da conversa de `emailId`: sobe pelos `principalId` (parte 1 de
 * um e-mail, e-mail a que ele respondeu…) até o que abriu a conversa.
 */
export async function messageIdDaRaiz(db: Db, emailId: number): Promise<string | null> {
  let atual: number | null = emailId;
  let messageId: string | null = null;
  // Limite contra um ciclo inesperado nos dados.
  for (let i = 0; atual != null && i < 50; i++) {
    const linha: { principalId: number | null; messageId: string } | undefined = await db
      .select({ principalId: emails.principalId, messageId: emails.messageId })
      .from(emails)
      .where(eq(emails.id, atual))
      .get();
    if (!linha) break;
    messageId = linha.messageId;
    atual = linha.principalId;
  }
  return messageId;
}

async function marcarFalha(db: Db, id: number, erro: string) {
  await db
    .update(emails)
    .set({ situacao: 'falhou', erro, atualizadoEm: new Date() })
    .where(eq(emails.id, id));
  await emitirEmailNfd(db, id, { situacao: 'falhou', erro });
}

/**
 * Envia uma mensagem pronta (situação `agendado`). As partes 2 em diante só saem depois da
 * parte 1, na mesma conversa. Depois da parte 1, as NFDs de falta vão para Arquivada
 * (requisitos §8.1).
 */
export async function enviarEmail(
  db: Db,
  env: EnvEmails,
  id: number,
  fetcher: typeof fetch = fetch,
  cliente?: ClienteGmail,
  tokens?: CacheTokensGmail,
): Promise<ResultadoEnvio> {
  // Marca como "enviando" só se ainda estiver agendado: o envio imediato e a tarefa agendada
  // não mandam a mesma mensagem duas vezes.
  const email = await db
    .update(emails)
    .set({ situacao: 'enviando', atualizadoEm: new Date() })
    .where(and(eq(emails.id, id), eq(emails.situacao, 'agendado')))
    .returning()
    .get();
  if (!email) return situacaoDoEnvio(db, id, 0);

  let threadId: string | null = null;
  if (email.principalId) {
    const principal = await db
      .select({ situacao: emails.situacao, gmailThreadId: emails.gmailThreadId })
      .from(emails)
      .where(eq(emails.id, email.principalId))
      .get();
    // Sem a anterior (envio cancelado), a resposta não tem conversa para seguir.
    if (!principal || principal.situacao === 'falhou') {
      await marcarFalha(
        db,
        id,
        email.parte > 1
          ? 'A parte 1 deste e-mail não foi enviada.'
          : 'O e-mail anterior da conversa não foi enviado.',
      );
      return situacaoDoEnvio(db, id, 0);
    }
    if (principal?.situacao !== 'enviado') {
      // A parte 1 ainda não saiu: esta volta para a fila e sai depois dela.
      await db
        .update(emails)
        .set({ situacao: 'agendado', atualizadoEm: new Date() })
        .where(eq(emails.id, id));
      return situacaoDoEnvio(db, id, 0);
    }
    threadId = principal.gmailThreadId;
  }

  const gmail =
    cliente ??
    (email.modo === 'simulado'
      ? clienteGmailSimulado()
      : await prepararGmail(db, env, false, fetcher, tokens));
  if (email.modo === 'real' && gmail.modo !== 'real') {
    await marcarFalha(db, id, MENSAGENS_FALHA_GMAIL['nao-configurado']);
    return situacaoDoEnvio(db, id, 0);
  }
  if (email.modo === 'real') {
    const { limiteDiario } = await lerConfiguracao(db, 'gmail');
    if ((await emailsEnviadosHoje(db)) >= limiteDiario) {
      await marcarFalha(
        db,
        id,
        `A conta do Gmail já enviou ${limiteDiario} e-mails hoje (o limite). Reenvie amanhã.`,
      );
      return situacaoDoEnvio(db, id, 0);
    }
  }

  const objeto = await env.ARQUIVOS.get(caminhosR2.mensagem(id));
  if (!objeto) {
    await marcarFalha(db, id, 'A mensagem montada não foi encontrada. Reenvie o e-mail.');
    return situacaoDoEnvio(db, id, 0);
  }
  const resultado = await gmail.enviar({
    corpo: objeto.body,
    tamanho: objeto.size,
    threadId,
  });
  if (!resultado.ok) {
    await marcarFalha(db, id, MENSAGENS_FALHA_GMAIL[resultado.falha]);
    return situacaoDoEnvio(db, id, 0);
  }

  const agora = new Date();
  await db
    .update(emails)
    .set({
      situacao: 'enviado',
      enviadoEm: agora,
      gmailId: resultado.id,
      gmailThreadId: resultado.threadId,
      erro: null,
      atualizadoEm: agora,
    })
    .where(eq(emails.id, id));
  await env.ARQUIVOS.delete(caminhosR2.mensagem(id));
  await emitirEmailNfd(db, id, { situacao: 'enviado' });

  let faltasArquivadas = 0;
  if (email.parte === 1 && email.tipo === 'nfd') faltasArquivadas = await arquivarFaltas(db, email);
  if (email.parte === 1 && email.transferenciaId != null) {
    await registrarEmailNaLinhaDoTempo(db, email);
  }
  return situacaoDoEnvio(db, id, faltasArquivadas);
}

const DETALHE_EMAIL_TRANSFERENCIA: Partial<Record<(typeof emails.$inferSelect)['tipo'], string>> = {
  transferencia: 'E-mail de transferência',
  reagendamento: 'Resposta na mesma conversa: reagendamento',
  cancelamento: 'Resposta na mesma conversa: cancelamento',
  entrega: 'Resposta na mesma conversa: entrega',
};

/**
 * E-mail da transferência que saiu: entra na linha do tempo dela (requisitos §9.3; rodada 4,
 * "E-mail de transferência enviado · para 6 destinatários · 4 anexos").
 */
async function registrarEmailNaLinhaDoTempo(db: Db, email: typeof emails.$inferSelect) {
  const autor = await db
    .select({ id: usuarios.id, email: usuarios.email, nome: usuarios.nome })
    .from(usuarios)
    .where(eq(usuarios.id, email.criadoPor))
    .get();
  const destinatarios = email.destinatariosReais?.length ?? email.para.length + email.copia.length;
  const { fotos, comunicados, danfes, xmls } = email.anexos;
  const anexos = fotos + comunicados + danfes + xmls;
  const tipo =
    email.tipo === 'transferencia' && email.principalId != null
      ? 'Lembrete à filial na mesma conversa'
      : (DETALHE_EMAIL_TRANSFERENCIA[email.tipo] ?? 'E-mail');
  await registrarAuditoria(db, {
    usuarioId: autor?.id ?? null,
    usuarioEmail: autor?.email ?? null,
    usuarioNome: autor?.nome ?? null,
    acao: 'email.enviado',
    entidade: 'transferencia',
    entidadeId: String(email.transferenciaId),
    depois: {
      emailId: email.id,
      tipo: email.tipo,
      modo: email.modo,
      detalhe: [
        tipo,
        `para ${destinatarios} ${destinatarios === 1 ? 'destinatário' : 'destinatários'}`,
        anexos ? `${anexos} ${anexos === 1 ? 'anexo' : 'anexos'}` : null,
        email.modo === 'simulado' ? 'simulado' : null,
      ]
        .filter(Boolean)
        .join(' · '),
    },
  });
}

/** Depois do e-mail, a NFD de falta vai para Arquivada (requisitos §8.1). */
async function arquivarFaltas(db: Db, email: typeof emails.$inferSelect): Promise<number> {
  const faltas = await db
    .select({ id: notas.id, numero: notas.numero })
    .from(notas)
    .innerJoin(emailsNotas, eq(emailsNotas.notaId, notas.id))
    .where(
      and(
        eq(emailsNotas.emailId, email.id),
        eq(notas.tipo, 'falta'),
        eq(notas.status, 'pendente'),
        isNull(notas.excluidoEm),
      ),
    )
    .all();
  if (!faltas.length) return 0;
  const autor = await db
    .select({ id: usuarios.id, email: usuarios.email, nome: usuarios.nome })
    .from(usuarios)
    .where(eq(usuarios.id, email.criadoPor))
    .get();
  const agora = new Date();
  await db.batch([
    db
      .update(notas)
      .set({ status: 'arquivada', atualizadoEm: agora })
      .where(
        naLista(
          notas.id,
          faltas.map((f) => f.id),
        ),
      ),
    ...faltas.map((f) =>
      registrarAuditoria(db, {
        usuarioId: autor?.id ?? null,
        usuarioEmail: autor?.email ?? null,
        usuarioNome: autor?.nome ?? null,
        acao: 'nota.arquivada',
        entidade: 'nota',
        entidadeId: String(f.id),
        antes: { status: 'pendente' },
        depois: {
          status: 'arquivada',
          detalhe: 'depois do e-mail de NFD',
          emailId: email.id,
        },
      }),
    ),
    ...(await entregasWebhook(
      db,
      autor,
      await eventosPorNota(
        db,
        'nfd.arquivada',
        faltas.map((f) => f.id),
        { email: email.id },
      ),
    )),
  ]);
  return faltas.length;
}

/**
 * Tenta de novo um e-mail que não saiu, com a mensagem que ficou guardada. Na parte 1, as
 * partes seguintes que pararam por causa dela voltam para a fila.
 */
export async function tentarDeNovo(
  db: Db,
  env: EnvEmails,
  id: number,
  fetcher: typeof fetch = fetch,
): Promise<
  { ok: true; envios: ResultadoEnvio[] } | { ok: false; status: 404 | 409; erro: string }
> {
  const email = await db.select().from(emails).where(eq(emails.id, id)).get();
  if (!email) return { ok: false, status: 404, erro: 'E-mail não encontrado.' };
  if (email.situacao !== 'falhou') {
    return { ok: false, status: 409, erro: 'Este e-mail não está com falha.' };
  }
  if (email.mensagemApagadaEm) {
    return {
      ok: false,
      status: 409,
      erro: 'A mensagem deste e-mail já foi apagada (ficou tempo demais sem reenvio). Reenvie o e-mail pela nota.',
    };
  }
  if (!(await env.ARQUIVOS.head(caminhosR2.mensagem(id)))) {
    return {
      ok: false,
      status: 409,
      erro: 'A mensagem deste e-mail não ficou guardada. Reenvie o e-mail pela nota.',
    };
  }
  await db
    .update(emails)
    .set({ situacao: 'agendado', agendadoPara: null, erro: null, atualizadoEm: new Date() })
    .where(eq(emails.id, id));
  if (email.parte === 1) {
    await db
      .update(emails)
      .set({ situacao: 'agendado', agendadoPara: null, erro: null, atualizadoEm: new Date() })
      .where(
        and(
          eq(emails.principalId, id),
          eq(emails.situacao, 'falhou'),
          eq(emails.erro, 'A parte 1 deste e-mail não foi enviada.'),
        ),
      );
  }
  const envios = [await enviarEmail(db, env, id, fetcher)];
  if (email.parte === 1) {
    const seguintes = await db
      .select({ id: emails.id })
      .from(emails)
      .where(and(eq(emails.principalId, id), eq(emails.situacao, 'agendado')))
      .orderBy(asc(emails.parte))
      .all();
    for (const s of seguintes) envios.push(await enviarEmail(db, env, s.id, fetcher));
  }
  return { ok: true, envios };
}

/**
 * Cancela um e-mail agendado que ainda não saiu (só quem agendou ou o administrador), com as partes e respostas que esperavam por ele:
 * apaga as linhas (e os vínculos com as notas) e as mensagens do R2. As notas ficam como se o
 * e-mail não tivesse existido; a auditoria guarda o que foi cancelado.
 */
export async function cancelarAgendado(
  db: Db,
  env: EnvEmails,
  id: number,
  autor: { id: number; email: string; nome: string; permissoes: readonly string[] },
  ip: string | null,
): Promise<{ ok: true } | { ok: false; status: 403 | 404 | 409; erro: string }> {
  const email = await db.select().from(emails).where(eq(emails.id, id)).get();
  if (!email) return { ok: false, status: 404, erro: 'E-mail não encontrado.' };
  if (email.criadoPor !== autor.id && !autor.permissoes.includes('painelAdmin')) {
    return { ok: false, status: 403, erro: 'Só quem agendou ou o administrador pode cancelar.' };
  }
  if (email.situacao !== 'agendado' || email.parte !== 1) {
    return { ok: false, status: 409, erro: 'Este e-mail já saiu ou não está agendado.' };
  }
  // Condicional: se a fila pegou o e-mail agora há pouco, ele segue e nada é apagado.
  const apagado = await db
    .delete(emails)
    .where(and(eq(emails.id, id), eq(emails.situacao, 'agendado')))
    .returning({ id: emails.id })
    .get();
  if (!apagado) return { ok: false, status: 409, erro: 'Este e-mail começou a sair agora.' };
  const seguintes = await db
    .delete(emails)
    .where(and(eq(emails.principalId, id), eq(emails.situacao, 'agendado')))
    .returning({ id: emails.id })
    .all();
  const ids = [id, ...seguintes.map((s) => s.id)];
  await env.ARQUIVOS.delete(
    ids.flatMap((i) => [caminhosR2.inicio(i), caminhosR2.mensagem(i), caminhosR2.html(i)]),
  );
  await registrarAuditoria(db, {
    usuarioId: autor.id,
    usuarioEmail: autor.email,
    usuarioNome: autor.nome,
    acao: 'email.agendamento-cancelado',
    entidade: 'email',
    entidadeId: String(id),
    antes: {
      assunto: email.assunto,
      para: email.para,
      agendadoPara: email.agendadoPara?.getTime() ?? null,
      partes: ids.length,
    },
    ip,
  });
  return { ok: true };
}

/**
 * Apaga do R2 a mensagem montada (e o começo, se sobrou) dos e-mails que falharam há mais de
 * `gmail.diasGuardarFalhas` dias e não foram reenviados. O HTML fica, para "Ver". Cada e-mail é
 * limpo uma vez só (`mensagem_apagada_em`); no máximo 100 por vez.
 */
export async function limparMensagensDeFalhas(db: Db, env: EnvEmails, agora = Date.now()) {
  const { diasGuardarFalhas } = await lerConfiguracao(db, 'gmail');
  const antigos = await db
    .select({ id: emails.id })
    .from(emails)
    .where(
      and(
        eq(emails.situacao, 'falhou'),
        isNull(emails.mensagemApagadaEm),
        lt(emails.atualizadoEm, new Date(agora - diasGuardarFalhas * 86_400_000)),
      ),
    )
    .orderBy(asc(emails.id))
    .limit(100)
    .all();
  if (!antigos.length) return 0;
  const ids = antigos.map((e) => e.id);
  await env.ARQUIVOS.delete(ids.flatMap((id) => [caminhosR2.inicio(id), caminhosR2.mensagem(id)]));
  await db
    .update(emails)
    .set({ mensagemApagadaEm: new Date(agora) })
    .where(naLista(emails.id, ids));
  return ids.length;
}

/**
 * Tarefa agendada (cron do Worker): envia os e-mails agendados que chegaram na hora, encerra
 * os que ficaram pela metade e apaga as mensagens guardadas das falhas antigas.
 */
export async function processarFilaDeEmails(
  db: Db,
  env: EnvEmails,
  agora = Date.now(),
  fetcher: typeof fetch = fetch,
): Promise<{ enviados: number; falhas: number; apagadas: number }> {
  // Começados no navegador e não terminados (tela fechada no meio).
  await db
    .update(emails)
    .set({
      situacao: 'falhou',
      erro: 'O envio foi interrompido antes de terminar (a tela foi fechada?). Reenvie o e-mail.',
      atualizadoEm: new Date(agora),
    })
    .where(and(eq(emails.situacao, 'montando'), lt(emails.criadoEm, new Date(agora - 3_600_000))));
  // Presos em "enviando" (o Worker parou no meio): não dá para saber se saíram.
  await db
    .update(emails)
    .set({
      situacao: 'falhou',
      erro: 'Não foi possível confirmar o envio. Confira na caixa de enviados antes de reenviar.',
      atualizadoEm: new Date(agora),
    })
    .where(
      and(eq(emails.situacao, 'enviando'), lt(emails.atualizadoEm, new Date(agora - 600_000))),
    );

  const prontos = await db
    .select({ id: emails.id })
    .from(emails)
    .where(
      and(
        eq(emails.situacao, 'agendado'),
        or(isNull(emails.agendadoPara), lt(emails.agendadoPara, new Date(agora + 1))),
      ),
    )
    .orderBy(asc(emails.id))
    .limit(25)
    .all();
  let enviados = 0;
  let falhas = 0;
  // Um token de acesso do Gmail (vale 1 hora) serve a fila inteira.
  const tokens: CacheTokensGmail = new Map();
  for (const { id } of prontos) {
    const resultado = await enviarEmail(db, env, id, fetcher, undefined, tokens);
    if (resultado.situacao === 'enviado') enviados++;
    if (resultado.situacao === 'falhou') falhas++;
  }
  const apagadas = await limparMensagensDeFalhas(db, env, agora);
  return { enviados, falhas, apagadas };
}
