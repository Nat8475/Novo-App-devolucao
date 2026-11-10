import { and, asc, desc, eq, isNull, ne } from 'drizzle-orm';
import type { z } from 'zod';
import type { Configuracao } from '@/shared/configuracoes';
import {
  contarAnexos,
  nomeAnexoComprovante,
  type AnexoTransferencia,
  type criarEmailTransferenciaSchema,
  type EventoEmailTransferencia,
} from '@/shared/emails/envio';
import {
  assuntoTransferencia,
  montarContinuacaoTransferencia,
  montarEmailTransferencia,
  montarRespostaTransferencia,
  type AnexosTransferencia,
  type EventoTransferencia,
  type TransferenciaDoEmail,
} from '@/shared/emails/modelo-transferencia';
import { cabecalhoDeAnexo, dividirEmPartes, tamanhoBase64EmLinhas } from '@/shared/emails/mime';
import { codigoTransferencia, formatarFrota, msParaDia } from '@/shared/transferencias';
import type { Permissao } from '@/shared/permissoes';
import { naLista, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  auditoria,
  comerciais,
  comprovantes,
  confirmacoesFilial,
  emails,
  emailsFixos,
  filiais,
  fornecedores,
  fornecedoresComerciais,
  notas,
  transferencias,
  transferenciasNotas,
  usuarios,
} from '../db/schema';
import { anexosDasNotas, receberAnexos, type EnvEmails, type ResultadoEnvio } from './emails-nfd';
import {
  destinos,
  falhaInicial,
  gravarMensagens,
  imagensDoUsuario,
  prepararContas,
  type ParteNova,
  type Usuario,
} from './emails-mensagens';
import { criarLinkFilial, linkDoToken } from './links-filial';

/**
 * E-mail de transferência e respostas na mesma conversa (requisitos §9.2 e §9.3). A ação na
 * transferência (criar, reagendar, cancelar, entregar) acontece antes, pela rota dela; depois a
 * tela pede este e-mail com a configuração escolhida e manda os anexos (como no e-mail de NFD).
 */

type Falha = { ok: false; status: 403 | 404 | 409 | 422 | 503; erro: string };

/** Permissão e ação da auditoria de cada e-mail da conversa. */
export const REGRAS_EVENTO: Record<
  EventoEmailTransferencia,
  { permissao: Permissao; acao: string }
> = {
  transferencia: { permissao: 'gerenciarTransferencias', acao: 'transferencia.criada' },
  reagendamento: { permissao: 'gerenciarTransferencias', acao: 'transferencia.reagendada' },
  cancelamento: { permissao: 'gerenciarTransferencias', acao: 'transferencia.cancelada' },
  entrega: { permissao: 'registrarEntrega', acao: 'transferencia.entregue' },
};

const SEM_PERMISSAO = 'Você não tem permissão para esta ação. Fale com o administrador.';

/** Nome da filial no e-mail: "Filial 2 – Itajaí". */
const nomeFilial = (f: { nome: string; cidade: string }) =>
  f.nome.toLowerCase().includes(f.cidade.toLowerCase()) ? f.nome : `${f.nome} – ${f.cidade}`;

/** Transferência com tudo o que o e-mail mostra, destinatários padrão e quem criou. */
async function carregar(db: Db, id: number) {
  const t = await db
    .select({
      tr: transferencias,
      fornecedor: {
        id: fornecedores.id,
        razaoSocial: fornecedores.razaoSocial,
        cnpj: fornecedores.cnpj,
      },
      filial: {
        id: filiais.id,
        nome: filiais.nome,
        cidade: filiais.cidade,
        emails: filiais.emails,
      },
    })
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
    .where(and(eq(transferencias.id, id), isNull(transferencias.excluidoEm)))
    .get();
  if (!t) return null;
  const [lista, atendem, fixosLinhas] = await Promise.all([
    db
      .select({
        id: notas.id,
        numero: notas.numero,
        documento: notas.documento,
        tipo: notas.tipo,
        nfOrigem: notas.nfOrigem,
        volumes: notas.volumes,
        pallets: notas.pallets,
        valorCentavos: notas.valorCentavos,
      })
      .from(transferenciasNotas)
      .innerJoin(notas, eq(notas.id, transferenciasNotas.notaId))
      .where(and(eq(transferenciasNotas.transferenciaId, id), isNull(notas.excluidoEm)))
      .orderBy(asc(notas.numero))
      .all(),
    db
      .select({ nome: comerciais.nome, email: comerciais.email })
      .from(fornecedoresComerciais)
      .innerJoin(comerciais, eq(comerciais.id, fornecedoresComerciais.comercialId))
      .where(
        and(eq(fornecedoresComerciais.fornecedorId, t.fornecedor.id), eq(comerciais.ativo, true)),
      )
      .orderBy(asc(comerciais.nome))
      .all(),
    db
      .select({ email: emailsFixos.email, tipos: emailsFixos.tipos })
      .from(emailsFixos)
      .where(eq(emailsFixos.ativo, true))
      .all(),
  ]);
  const filial = t.filial?.id ? t.filial : null;
  const dados: TransferenciaDoEmail = {
    codigo: codigoTransferencia(id),
    fornecedor: {
      razaoSocial: t.fornecedor.razaoSocial,
      cnpj: t.fornecedor.cnpj,
      comerciais: atendem.map((a) => a.nome),
    },
    filial: filial ? nomeFilial(filial) : null,
    agendadaPara: msParaDia(t.tr.agendadaPara.getTime()),
    motorista: t.tr.motorista,
    frota: t.tr.frota,
    tipoFrete: t.tr.tipoFrete,
    freteCentavos: t.tr.freteCentavos,
    transportadora: t.tr.transportadora,
    pedido: t.tr.pedido,
    pallets: t.tr.pallets,
    observacoes: t.tr.observacoes,
    notas: lista.map((n) => ({
      numero: n.numero,
      documento: n.documento,
      tipo: n.tipo,
      nfOrigem: n.documento === 'nfd' ? (n.nfOrigem?.numero ?? null) : null,
      volumes: n.volumes,
      pallets: n.pallets,
      valorCentavos: n.valorCentavos,
    })),
  };
  return {
    tr: t.tr,
    dados,
    notaIds: lista.map((n) => n.id),
    fornecedorId: t.fornecedor.id,
    filial,
    comerciais: atendem.map((a) => a.email),
    fixos: fixosLinhas.filter((l) => l.tipos.includes('transferencia')).map((l) => l.email),
  };
}

type Carregada = NonNullable<Awaited<ReturnType<typeof carregar>>>;

/**
 * Destinatários padrão (requisitos §9.2): fixos em "Para"; com filial, comerciais do fornecedor
 * e e-mails da filial em cópia (conforme o Admin). Sem fixos, a cópia vira "Para".
 */
export function destinatariosPadrao(c: Carregada, config: Configuracao<'emailTransferencia'>) {
  const copia = c.filial
    ? [
        ...(config.copiaComerciais ? c.comerciais : []),
        ...(config.copiaFilial ? c.filial.emails : []),
      ]
    : [];
  const unicos = copia.filter((e, i, l) => l.indexOf(e) === i && !c.fixos.includes(e));
  return {
    fixos: c.fixos,
    para: c.fixos.length ? c.fixos : unicos,
    copia: c.fixos.length ? unicos : [],
  };
}

/** E-mail da transferência (o primeiro da conversa), se houve e não falhou. */
async function conversaDa(db: Db, transferenciaId: number) {
  return db
    .select()
    .from(emails)
    .where(
      and(
        eq(emails.transferenciaId, transferenciaId),
        eq(emails.tipo, 'transferencia'),
        eq(emails.parte, 1),
        isNull(emails.principalId),
        ne(emails.situacao, 'falhou'),
      ),
    )
    .orderBy(asc(emails.id))
    .get();
}

async function ultimaAuditoria(db: Db, transferenciaId: number, acao: string) {
  return db
    .select({ antes: auditoria.antes, depois: auditoria.depois })
    .from(auditoria)
    .where(
      and(
        eq(auditoria.entidade, 'transferencia'),
        eq(auditoria.entidadeId, String(transferenciaId)),
        eq(auditoria.acao, acao),
      ),
    )
    .orderBy(desc(auditoria.id))
    .get();
}

/** O que aconteceu (reagendamento, cancelamento, entrega), lido da transferência e da auditoria. */
async function eventoDa(
  db: Db,
  c: Carregada,
  evento: Exclude<EventoEmailTransferencia, 'transferencia'>,
): Promise<{ ok: true; evento: EventoTransferencia } | Falha> {
  const id = c.tr.id;
  if (evento === 'reagendamento') {
    const a = await ultimaAuditoria(db, id, 'transferencia.reagendada');
    if (!a || c.tr.status !== 'em-transferencia') {
      return { ok: false, status: 409, erro: 'Esta transferência não foi reagendada.' };
    }
    const antes = a.antes as { agendadaPara: string; motorista: string; frota: string[] };
    const depois = a.depois as {
      agendadaPara: string;
      motorista: string;
      frota: string[];
      motivo: string;
    };
    return {
      ok: true,
      evento: {
        tipo: 'reagendamento',
        de: antes.agendadaPara,
        para: depois.agendadaPara,
        motivo: depois.motivo,
        trocouVeiculo:
          antes.motorista !== depois.motorista ||
          formatarFrota(antes.frota) !== formatarFrota(depois.frota),
      },
    };
  }
  if (evento === 'cancelamento') {
    if (c.tr.status !== 'cancelada') {
      return { ok: false, status: 409, erro: 'Esta transferência não foi cancelada.' };
    }
    return {
      ok: true,
      evento: {
        tipo: 'cancelamento',
        motivo: c.tr.motivoCancelamento ?? '',
        notas: c.notaIds.length,
      },
    };
  }
  const a = await ultimaAuditoria(db, id, 'transferencia.entregue');
  if (c.tr.status !== 'concluida' || !c.tr.entregueEm) {
    return { ok: false, status: 409, erro: 'A entrega desta transferência não foi registrada.' };
  }
  const depois = (a?.depois ?? {}) as { observacao?: string; confirmacaoId?: number | null };
  return {
    ok: true,
    evento: {
      tipo: 'entrega',
      entregueEm: msParaDia(c.tr.entregueEm.getTime()),
      recebedor: c.tr.recebedor ?? '',
      confirmacao: depois.confirmacaoId ? `${c.dados.filial ?? 'Filial'}, pelo link` : null,
      observacao: depois.observacao ?? '',
      anexos: { canhotos: 0, comunicados: 0 },
    },
  };
}

const CONFIG_ANEXOS_TODOS = {
  anexos: { fotos: true, danfe: true, xml: true },
} as Configuracao<'emailNfd'>;

/**
 * Tudo o que a tela precisa para configurar o e-mail (rodada 4: etapa "Anexos e e-mail" e os
 * resumos de reagendar, cancelar e registrar entrega).
 */
export async function prepararEmailTransferencia(
  db: Db,
  env: EnvEmails,
  id: number,
  evento: EventoEmailTransferencia,
  local: boolean,
  danfeDisponivel: boolean,
) {
  const c = await carregar(db, id);
  if (!c)
    return { ok: false as const, status: 404 as const, erro: 'Transferência não encontrada.' };
  const [config, confirmacao, contas, conversa, emailNfd] = await Promise.all([
    lerConfiguracao(db, 'emailTransferencia'),
    lerConfiguracao(db, 'confirmacaoFilial'),
    prepararContas(db, env, local),
    conversaDa(db, id),
    lerConfiguracao(db, 'emailNfd'),
  ]);
  const padrao = destinatariosPadrao(c, config);
  const original = conversa
    ? await db
        .select({ nome: usuarios.nome, email: usuarios.email })
        .from(usuarios)
        .where(eq(usuarios.id, conversa.criadoPor))
        .get()
    : null;
  let dadosEvento: EventoTransferencia | null = null;
  if (evento !== 'transferencia') {
    // Antes da ação (painel aberto), ainda não há evento: a tela mostra o que foi digitado.
    const e = await eventoDa(db, c, evento);
    dadosEvento = e.ok ? e.evento : null;
  }
  const anexos =
    evento === 'transferencia'
      ? (
          await anexosDasNotas(db, { notaIds: c.notaIds }, CONFIG_ANEXOS_TODOS, danfeDisponivel)
        ).flatMap((g) => g.notas)
      : [];
  const listaComprovantes =
    evento === 'entrega'
      ? await db
          .select({
            id: comprovantes.id,
            tipo: comprovantes.tipo,
            nome: comprovantes.nome,
            tamanho: comprovantes.tamanho,
          })
          .from(comprovantes)
          .where(eq(comprovantes.transferenciaId, id))
          .orderBy(asc(comprovantes.id))
          .all()
      : [];
  const modoEnvio = evento === 'transferencia' ? config.modoEnvio : config[evento].modoEnvio;
  return {
    ok: true as const,
    evento,
    modoEnvio,
    transferencia: c.dados,
    dadosEvento,
    fixos: padrao.fixos,
    // A resposta vai, por padrão, para os mesmos da conversa.
    para:
      conversa && evento !== 'transferencia'
        ? conversa.destinatariosReais
          ? padrao.para
          : conversa.para
        : padrao.para,
    copia:
      conversa && evento !== 'transferencia'
        ? conversa.destinatariosReais
          ? padrao.copia
          : conversa.copia
        : padrao.copia,
    conversa: conversa
      ? {
          emailId: conversa.id,
          assunto: conversa.assunto,
          situacao: conversa.situacao,
          momento: (conversa.enviadoEm ?? conversa.criadoEm).getTime(),
          usuario: original?.nome || original?.email || '',
        }
      : null,
    jaEnviado: evento === 'transferencia' && conversa != null,
    modelo: config.modelo,
    textoAbertura: evento === 'transferencia' ? '' : config[evento].abertura,
    assuntoPadrao: assuntoTransferencia(c.dados, config.modelo, ''),
    anexosPadrao: config.anexos,
    anexos,
    comprovantes: listaComprovantes,
    link: {
      disponivel: c.filial != null && config.linkFilial && confirmacao.ligado,
      expiraDias: confirmacao.expiraDias,
    },
    rodape: emailNfd.modelo.rodape,
    limiteAnexosMb: emailNfd.limiteAnexosMb,
    envio: {
      modo: contas.gmail.modo,
      ambienteTestes: contas.testes ? contas.configGmail.destinosAmbienteTestes : null,
    },
  };
}

function contarAnexosTransferencia(lista: AnexoTransferencia[], tipos: Map<number, string>) {
  const dasNotas = lista.filter(
    (a): a is Extract<AnexoTransferencia, { tipo: unknown }> => 'tipo' in a,
  );
  const contagem = contarAnexos(dasNotas);
  const doComprovante = lista.filter((a) => 'comprovanteId' in a) as { comprovanteId: number }[];
  return {
    anexos: {
      fotos: contagem.fotos,
      comunicados: contagem.comunicados + doComprovante.length,
      danfes: contagem.danfes,
      xmls: contagem.xmls,
    },
    canhotos: doComprovante.filter((a) => tipos.get(a.comprovanteId) === 'canhoto').length,
    comunicadosAssinados: doComprovante.filter((a) => tipos.get(a.comprovanteId) === 'comunicado')
      .length,
  };
}

export type ResultadoCriacaoTransferencia =
  | {
      ok: true;
      modo: 'real' | 'simulado';
      emails: { id: number; parte: number; separador: string }[];
    }
  | Falha;

/** Cria o e-mail da transferência ou a resposta na conversa (uma linha por parte). */
export async function criarEmailTransferencia(
  db: Db,
  env: EnvEmails,
  pedido: z.output<typeof criarEmailTransferenciaSchema>,
  usuario: Usuario & { permissoes: readonly Permissao[] },
  local: boolean,
  origem: string,
  fetcher: typeof fetch = fetch,
): Promise<ResultadoCriacaoTransferencia> {
  if (pedido.agendadoPara != null && pedido.agendadoPara <= Date.now() - 60_000) {
    return { ok: false, status: 422, erro: 'Escolha uma data e hora futuras para o envio.' };
  }
  const regra = REGRAS_EVENTO[pedido.evento];
  if (!usuario.permissoes.includes(regra.permissao)) {
    return { ok: false, status: 403, erro: SEM_PERMISSAO };
  }
  const c = await carregar(db, pedido.transferenciaId);
  if (!c) return { ok: false, status: 404, erro: 'Transferência não encontrada.' };
  // Só quem fez a última ação correspondente envia o e-mail dela (como na venda e reabertura).
  const ultima = await db
    .select({ usuarioId: auditoria.usuarioId })
    .from(auditoria)
    .where(
      and(
        eq(auditoria.entidade, 'transferencia'),
        eq(auditoria.entidadeId, String(c.tr.id)),
        eq(auditoria.acao, regra.acao),
      ),
    )
    .orderBy(desc(auditoria.id))
    .get();
  if (!ultima || ultima.usuarioId !== usuario.id) {
    return {
      ok: false,
      status: 403,
      erro: 'Só quem fez esta ação na transferência envia o e-mail dela.',
    };
  }
  return gravarEmailTransferencia(db, env, c, pedido, usuario, local, origem, fetcher);
}

/** Monta e grava o e-mail já autorizado (quem pede foi conferido por quem chama). */
async function gravarEmailTransferencia(
  db: Db,
  env: EnvEmails,
  c: Carregada,
  pedido: z.output<typeof criarEmailTransferenciaSchema>,
  usuario: Usuario,
  local: boolean,
  origem: string,
  fetcher: typeof fetch,
): Promise<ResultadoCriacaoTransferencia> {
  const [config, confirmacao, contas, conversa] = await Promise.all([
    lerConfiguracao(db, 'emailTransferencia'),
    lerConfiguracao(db, 'confirmacaoFilial'),
    prepararContas(db, env, local, fetcher),
    conversaDa(db, c.tr.id),
  ]);

  let evento: EventoTransferencia | null = null;
  if (pedido.evento === 'transferencia') {
    if (c.tr.status === 'cancelada') {
      return { ok: false, status: 409, erro: 'Esta transferência foi cancelada.' };
    }
    if (conversa) {
      return { ok: false, status: 409, erro: 'O e-mail desta transferência já foi enviado.' };
    }
  } else {
    const e = await eventoDa(db, c, pedido.evento);
    if (!e.ok) return e;
    evento = e.evento;
  }

  // Os fixos não saem (requisitos §9.2).
  const fora = c.fixos.filter((f) => !pedido.para.includes(f) && !pedido.copia.includes(f));
  if (fora.length) {
    return {
      ok: false,
      status: 422,
      erro: `Os e-mails fixos não podem sair dos destinatários: ${fora.join(', ')}.`,
    };
  }
  const copia = pedido.copia.filter((e) => !pedido.para.includes(e));

  // Anexos: das notas da transferência ou comprovantes dela.
  const pedidos = pedido.partes.flatMap((p) => p.anexos);
  const tiposComprovante = new Map<number, string>();
  const idsComprovantes = pedidos.flatMap((a) => ('comprovanteId' in a ? [a.comprovanteId] : []));
  if (idsComprovantes.length) {
    if (pedido.evento !== 'entrega') {
      return { ok: false, status: 422, erro: 'Comprovantes só vão no e-mail da entrega.' };
    }
    const achados = await db
      .select({ id: comprovantes.id, tipo: comprovantes.tipo })
      .from(comprovantes)
      .where(
        and(naLista(comprovantes.id, idsComprovantes), eq(comprovantes.transferenciaId, c.tr.id)),
      )
      .all();
    if (achados.length !== new Set(idsComprovantes).size) {
      return { ok: false, status: 422, erro: 'Um anexo pedido não pertence à transferência.' };
    }
    for (const a of achados) tiposComprovante.set(a.id, a.tipo);
  }
  const dasNotas = pedidos.flatMap((a) => ('tipo' in a ? [a] : []));
  if (dasNotas.length) {
    if (pedido.evento !== 'transferencia') {
      return {
        ok: false,
        status: 422,
        erro: 'Os arquivos das notas vão só no e-mail da transferência.',
      };
    }
    const disponiveis = (
      await anexosDasNotas(db, { notaIds: c.notaIds }, CONFIG_ANEXOS_TODOS, true)
    ).flatMap((g) => g.notas);
    for (const a of dasNotas) {
      if (!disponiveis.some((n) => n.notaId === a.notaId)) {
        return { ok: false, status: 422, erro: 'Um anexo pedido não pertence à transferência.' };
      }
    }
    for (const nota of disponiveis) {
      const daNota = dasNotas.filter((a) => a.notaId === nota.notaId);
      const conta = (tipo: string) => daNota.filter((a) => a.tipo === tipo).length;
      if (
        conta('foto') > nota.fotos.length ||
        conta('comunicado') > nota.comunicados.length ||
        conta('xml') > (nota.xml ? 1 : 0) ||
        conta('danfe') > (nota.danfe ? 1 : 0)
      ) {
        return { ok: false, status: 422, erro: 'Um anexo pedido não pertence à transferência.' };
      }
    }
  }

  const ida = destinos(contas, pedido.para, copia);
  const falha = falhaInicial(contas, ida.para, 'Informe pelo menos um destinatário.');
  const momento = Date.now();
  const imagens = await imagensDoUsuario(db, env, usuario.id);
  const comum = {
    momento,
    usuario: usuario.nome || usuario.email,
    mensagem: pedido.mensagem,
    ambienteTestes: contas.testes
      ? { destinatariosReais: ida.reais, redirecionadoPara: ida.para }
      : null,
    imagens: imagens.enderecos,
    rodape: contas.rodape,
  };

  // Link da filial (Fase 2: Link da filial). Hoje pode voltar null: o e-mail sai sem o link.
  const link =
    pedido.evento === 'transferencia' &&
    pedido.linkFilial &&
    c.filial &&
    config.linkFilial &&
    confirmacao.ligado &&
    !falha
      ? await criarLinkFilial(db, { transferenciaId: c.tr.id, usuarioId: usuario.id, origem })
      : null;

  const contagens = pedido.partes.map((p) => contarAnexosTransferencia(p.anexos, tiposComprovante));
  const total = contagens.reduce(
    (s, x) => ({
      danfes: s.danfes + x.anexos.danfes,
      xmls: s.xmls + x.anexos.xmls,
      fotos: s.fotos + x.anexos.fotos,
      comunicados: s.comunicados + x.anexos.comunicados,
      canhotos: s.canhotos + x.canhotos,
      assinados: s.assinados + x.comunicadosAssinados,
    }),
    { danfes: 0, xmls: 0, fotos: 0, comunicados: 0, canhotos: 0, assinados: 0 },
  );
  let primeira;
  if (pedido.evento === 'transferencia') {
    const anexos: AnexosTransferencia = {
      danfes: total.danfes,
      xmls: total.xmls,
      fotos: total.fotos,
      comunicados: total.comunicados,
    };
    primeira = montarEmailTransferencia({
      ...comum,
      transferencia: c.dados,
      assunto: pedido.assunto,
      anexos,
      link,
      modelo: config.modelo,
    });
  } else {
    if (evento!.tipo === 'entrega') {
      evento = { ...evento!, anexos: { canhotos: total.canhotos, comunicados: total.assinados } };
    }
    const autorOriginal = conversa
      ? await db
          .select({ nome: usuarios.nome, email: usuarios.email })
          .from(usuarios)
          .where(eq(usuarios.id, conversa.criadoPor))
          .get()
      : null;
    primeira = montarRespostaTransferencia({
      ...comum,
      transferencia: c.dados,
      assuntoConversa:
        conversa?.assunto ?? assuntoTransferencia(c.dados, config.modelo, comum.usuario),
      original: conversa
        ? {
            momento: (conversa.enviadoEm ?? conversa.criadoEm).getTime(),
            usuario: autorOriginal?.nome || autorOriginal?.email || '',
          }
        : null,
      evento: evento!,
      textoAbertura: config[pedido.evento].abertura,
    });
  }
  const partes: ParteNova[] = contagens.map((x, i) => ({
    montado:
      i === 0
        ? primeira
        : montarContinuacaoTransferencia({
            ...comum,
            assunto: primeira.assunto,
            transferencia: c.dados,
            parte: i + 1,
            total: contagens.length,
            anexos: x.anexos,
          }),
    anexos: x.anexos,
  }));
  const criados = await gravarMensagens(
    db,
    env,
    {
      tipo: pedido.evento,
      transferenciaId: c.tr.id,
      fornecedorId: c.fornecedorId,
      notaIds: c.notaIds,
      // Respostas na conversa do e-mail da transferência (mesmo threadId e In-Reply-To).
      conversa: pedido.evento !== 'transferencia' && conversa ? conversa : null,
      partes,
      para: ida.para,
      copia: ida.copia,
      reais: ida.reais,
      modo: ida.modo,
      agendadoPara: pedido.agendadoPara,
      falhaInicial: falha,
    },
    contas,
    imagens.embutidas,
    usuario,
  );
  if (falha) return { ok: false, status: 503, erro: falha };
  return { ok: true, modo: ida.modo, emails: criados };
}

/**
 * Lembrete à filial (requisitos §9.4): resposta na conversa da transferência, sem anexos, com o
 * link para confirmar a entrega. Para a tarefa agendada do lembrete (Fase 2: Link da filial)
 * chamar no cron, uma vez por transferência vencida sem confirmação:
 *
 *   await enviarLembreteFilial(db, env, transferenciaId, { url, expiraEm });
 *
 * Vai para os mesmos destinatários do e-mail da transferência, em nome de quem a criou. Sem
 * e-mail da transferência (não saiu), não há conversa: devolve `{ ok: false }` e nada é enviado.
 */
export async function enviarLembreteFilial(
  db: Db,
  env: EnvEmails,
  transferenciaId: number,
  link: { url: string; expiraEm: number },
  fetcher: typeof fetch = fetch,
): Promise<{ ok: true; envio: ResultadoEnvio } | Falha> {
  const c = await carregar(db, transferenciaId);
  if (!c) return { ok: false, status: 404, erro: 'Transferência não encontrada.' };
  if (c.tr.status !== 'em-transferencia') {
    return { ok: false, status: 409, erro: 'A transferência não está mais em andamento.' };
  }
  const conversa = await conversaDa(db, transferenciaId);
  if (!conversa) {
    return { ok: false, status: 409, erro: 'A transferência não tem e-mail para responder.' };
  }
  const autor = await db
    .select({ id: usuarios.id, email: usuarios.email, nome: usuarios.nome })
    .from(usuarios)
    .where(eq(usuarios.id, c.tr.criadoPor))
    .get();
  if (!autor)
    return { ok: false, status: 404, erro: 'Quem criou a transferência não existe mais.' };
  const contas = await prepararContas(db, env, false, fetcher);
  const imagens = await imagensDoUsuario(db, env, autor.id);
  const montado = montarRespostaTransferencia({
    momento: Date.now(),
    usuario: autor.nome || autor.email,
    mensagem: '',
    ambienteTestes: conversa.destinatariosReais
      ? { destinatariosReais: conversa.destinatariosReais, redirecionadoPara: conversa.para }
      : null,
    imagens: imagens.enderecos,
    rodape: contas.rodape,
    transferencia: c.dados,
    assuntoConversa: conversa.assunto,
    original: {
      momento: (conversa.enviadoEm ?? conversa.criadoEm).getTime(),
      usuario: autor.nome || autor.email,
    },
    evento: { tipo: 'lembrete', link },
    textoAbertura: '',
  });
  const [criado] = await gravarMensagens(
    db,
    env,
    {
      tipo: 'transferencia',
      transferenciaId,
      fornecedorId: c.fornecedorId,
      notaIds: c.notaIds,
      conversa,
      partes: [{ montado, anexos: { fotos: 0, comunicados: 0, danfes: 0, xmls: 0 } }],
      para: conversa.para,
      copia: conversa.copia,
      reais: conversa.destinatariosReais ?? [...conversa.para, ...conversa.copia],
      modo: conversa.modo,
      agendadoPara: null,
      falhaInicial: null,
    },
    { ...contas, testes: conversa.destinatariosReais != null },
    imagens.embutidas,
    autor,
  );
  const r = await receberAnexos(db, env, criado.id, null, 0, autor, fetcher);
  if (!r.ok) return { ok: false, status: 409, erro: r.erro };
  return { ok: true, envio: r.envio };
}

/** Comprovantes da confirmação da filial, na ordem do envio, divididos nas partes do e-mail. */
async function anexosDaConfirmacao(db: Db, confirmacaoId: number, codigo: string) {
  const [lista, config] = await Promise.all([
    db
      .select({
        id: comprovantes.id,
        tipo: comprovantes.tipo,
        nome: comprovantes.nome,
        mime: comprovantes.mime,
        tamanho: comprovantes.tamanho,
      })
      .from(comprovantes)
      .where(eq(comprovantes.confirmacaoId, confirmacaoId))
      .orderBy(asc(comprovantes.id))
      .all(),
    lerConfiguracao(db, 'emailNfd'),
  ]);
  const itens = lista.map((x, indice) => ({
    ...x,
    indice,
    nome: nomeAnexoComprovante(codigo, x.tipo, x.nome),
  }));
  return dividirEmPartes(itens, config.limiteAnexosMb * 1024 * 1024);
}

export type EmailEntregaDaFilial = {
  /**
   * Uma por parte; `anexos` = posição de cada arquivo no envio da filial (canhotos, depois
   * comunicados). O separador da mensagem não vai para a página: só o Worker escreve as partes.
   */
  partes: { id: number; anexos: number[] }[];
};

/**
 * E-mail da entrega quando a filial confirma pelo link e a entrega é registrada direto (sem
 * validação da Matriz; requisitos §9.3 e §9.4): resposta na conversa da transferência, em nome de
 * quem a criou, para os mesmos destinatários, com os comprovantes que a filial enviou. Os anexos
 * são montados no navegador da filial (requisitos §18.3) e chegam por `receberAnexosDaFilial`.
 * null = não sai (sem conversa, ou o Admin deixou o e-mail da entrega desmarcado).
 */
export async function criarEmailEntregaDaFilial(
  db: Db,
  env: EnvEmails,
  transferenciaId: number,
  confirmacaoId: number,
  local: boolean,
  fetcher: typeof fetch = fetch,
): Promise<EmailEntregaDaFilial | null> {
  const previa = await prepararEmailTransferencia(
    db,
    env,
    transferenciaId,
    'entrega',
    local,
    false,
  );
  if (!previa.ok || !previa.conversa || previa.modoEnvio === 'opcional-desmarcado') return null;
  const c = await carregar(db, transferenciaId);
  if (!c) return null;
  const autor = await db
    .select({ id: usuarios.id, email: usuarios.email, nome: usuarios.nome })
    .from(usuarios)
    .where(eq(usuarios.id, c.tr.criadoPor))
    .get();
  if (!autor) return null;
  const partes = await anexosDaConfirmacao(db, confirmacaoId, c.dados.codigo);
  const criado = await gravarEmailTransferencia(
    db,
    env,
    c,
    {
      transferenciaId,
      evento: 'entrega',
      para: previa.para,
      copia: previa.copia,
      assunto: '',
      mensagem: '',
      linkFilial: false,
      agendadoPara: null,
      partes: partes.map((p) => ({ anexos: p.map((x) => ({ comprovanteId: x.id })) })),
    },
    autor,
    local,
    '',
    fetcher,
  );
  if (!criado.ok) return null;
  const [unica] = criado.emails;
  // Sem comprovantes: não há o que montar, sai daqui mesmo.
  if (criado.emails.length === 1 && !partes[0].length) {
    await receberAnexos(db, env, unica.id, null, 0, autor, fetcher);
    return { partes: [] };
  }
  return {
    partes: criado.emails.map((e, i) => ({ id: e.id, anexos: partes[i].map((x) => x.indice) })),
  };
}

const CRLF = new TextEncoder().encode('\r\n');

/**
 * Junta o corpo enviado pela filial (só o base64 em linhas de cada arquivo, um depois do outro)
 * com os cabeçalhos de cada parte, escritos aqui. A filial não conhece o separador da mensagem,
 * então não consegue criar partes nem cabeçalhos. Corta nos tamanhos esperados, sem ler byte a
 * byte (o limite de CPU do Worker; requisitos §18.3).
 */
function intercalarAnexos(
  corpo: ReadableStream<Uint8Array>,
  segmentos: { antes: Uint8Array; tamanho: number }[],
): ReadableStream<Uint8Array> {
  const leitor = corpo.getReader();
  let resto: Uint8Array = new Uint8Array(0);
  let i = 0;
  /** Bytes que faltam do segmento `i`; -1 = cabeçalho ainda não escrito. */
  let faltam = -1;
  return new ReadableStream<Uint8Array>({
    async pull(controle) {
      if (i >= segmentos.length) {
        const extra = resto.length ? resto : (await leitor.read()).value;
        if (extra?.length) controle.error(new Error('Anexos maiores que o esperado.'));
        else controle.close();
        return;
      }
      if (faltam < 0) {
        controle.enqueue(segmentos[i].antes);
        faltam = segmentos[i].tamanho;
        return;
      }
      if (faltam === 0) {
        controle.enqueue(CRLF);
        i++;
        faltam = -1;
        return;
      }
      if (!resto.length) {
        const { done, value } = await leitor.read();
        if (done) return controle.error(new Error('Anexos menores que o esperado.'));
        resto = value;
      }
      const pedaco = resto.subarray(0, faltam);
      resto = resto.subarray(pedaco.length);
      faltam -= pedaco.length;
      controle.enqueue(pedaco);
    },
    cancel: (motivo) => leitor.cancel(motivo),
  });
}

/**
 * Anexos do e-mail da entrega, vindos da página da filial: só o e-mail criado por
 * `criarEmailEntregaDaFilial` para a confirmação direta deste mesmo link (ainda montando), com
 * exatamente o tamanho do base64 dos comprovantes daquela parte.
 */
export async function receberAnexosDaFilial(
  db: Db,
  env: EnvEmails,
  token: string,
  emailId: number,
  corpo: ReadableStream<Uint8Array> | null,
  tamanho: number,
  fetcher: typeof fetch = fetch,
  agora = Date.now(),
): Promise<{ ok: true; envio: ResultadoEnvio } | Falha> {
  const naoEncontrado = {
    ok: false as const,
    status: 404 as const,
    erro: 'E-mail não encontrado.',
  };
  const link = await linkDoToken(db, token);
  if (!link || link.revogadoEm || link.excluidoEm || link.expiraEm.getTime() <= agora) {
    return naoEncontrado;
  }
  const [email, c] = await Promise.all([
    db.select().from(emails).where(eq(emails.id, emailId)).get(),
    carregar(db, link.transferenciaId),
  ]);
  if (
    !email ||
    !c ||
    email.transferenciaId !== link.transferenciaId ||
    email.tipo !== 'entrega' ||
    email.situacao !== 'montando' ||
    email.criadoPor !== c.tr.criadoPor
  ) {
    return naoEncontrado;
  }
  // A confirmação deste link que registrou a entrega direto (sem ninguém da Matriz validar).
  const confirmacao = await db
    .select({ id: confirmacoesFilial.id, validadoEm: confirmacoesFilial.validadoEm })
    .from(confirmacoesFilial)
    .where(
      and(
        eq(confirmacoesFilial.linkId, link.id),
        eq(confirmacoesFilial.situacao, 'validada'),
        isNull(confirmacoesFilial.validadoPor),
      ),
    )
    .orderBy(desc(confirmacoesFilial.id))
    .get();
  if (!confirmacao?.validadoEm || email.criadoEm < confirmacao.validadoEm) return naoEncontrado;

  const parte = (await anexosDaConfirmacao(db, confirmacao.id, c.dados.codigo))[email.parte - 1];
  const segmentos = (parte ?? []).map((a) => ({
    antes: new TextEncoder().encode(
      cabecalhoDeAnexo(email.separador, { nome: a.nome, tipo: a.mime }),
    ),
    tamanho: tamanhoBase64EmLinhas(a.tamanho),
  }));
  const esperado = segmentos.reduce((soma, x) => soma + x.tamanho, 0);
  if (!corpo || !segmentos.length || tamanho !== esperado) {
    return { ok: false, status: 422, erro: 'Os anexos não conferem com as fotos enviadas.' };
  }
  const total = segmentos.reduce((soma, x) => soma + x.antes.length + x.tamanho + CRLF.length, 0);
  const r = await receberAnexos(
    db,
    env,
    emailId,
    intercalarAnexos(corpo, segmentos),
    total,
    { id: email.criadoPor, email: '', nome: '' },
    fetcher,
  );
  return r.ok ? r : { ok: false, status: r.status === 413 ? 422 : r.status, erro: r.erro };
}

/** E-mails da conversa da transferência, os mais antigos primeiro. */
export async function emailsDaTransferencia(db: Db, transferenciaId: number) {
  return db
    .select({
      id: emails.id,
      tipo: emails.tipo,
      parte: emails.parte,
      assunto: emails.assunto,
      situacao: emails.situacao,
      modo: emails.modo,
      para: emails.para,
      copia: emails.copia,
      enviadoEm: emails.enviadoEm,
      erro: emails.erro,
    })
    .from(emails)
    .where(eq(emails.transferenciaId, transferenciaId))
    .orderBy(asc(emails.id))
    .all();
}
