import { and, asc, desc, eq, inArray, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import {
  codigoTransferencia,
  diaCurto,
  diaParaMs,
  EVENTOS_TRANSFERENCIA,
  formatarFrota,
  hojeEmBrasilia,
  msParaDia,
  proximosDias,
  tipoFreteExigeValor,
  transferenciaVencida,
  type DadosEntrega,
  type DadosNovaTransferencia,
  type DadosReagendar,
  type FiltrosTransferencias,
  type SituacaoConferenciaTransferencia,
  type TipoComprovante,
} from '@/shared/transferencias';
import { registrarAuditoria, type RegistroAuditoria } from '../db/auditoria';
import { contemTexto, garantir, lotePerdeuCorrida, naLista, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { dadosTransferencia, entregasWebhook } from './webhooks';
import {
  auditoria,
  comprovantes,
  filiais,
  fornecedores,
  notas,
  transferencias,
  transferenciasNotas,
  usuarios,
} from '../db/schema';
import { validarCampos } from './campos-personalizados';

/** Quem fez a ação (usuário logado; na confirmação da filial pelo link, sem usuário). */
export type Autor = Pick<RegistroAuditoria, 'usuarioId' | 'usuarioEmail' | 'usuarioNome' | 'ip'>;

/** Resultado de uma ação: deu certo, ou a mensagem pronta para a tela com o status HTTP. */
export type Resultado<T = object> =
  ({ ok: true } & T) | { ok: false; status: 400 | 404 | 409 | 422; erro: string };

const falha = (status: 400 | 404 | 409 | 422, erro: string) => ({
  ok: false as const,
  status,
  erro,
});

const NAO_ENCONTRADA = 'Transferência não encontrada.';
const JA_MUDOU = 'Esta transferência acabou de ser alterada por outra pessoa. Atualize a tela.';

/** Limite de linhas da lista (o resto se acha pelos filtros). */
export const LIMITE_LISTA_TRANSFERENCIAS = 300;

// --- Expressões usadas na lista e no detalhe ------------------------------------------------

const qtdNotas = sql<number>`(select count(*) from transferencias_notas tn where tn.transferencia_id = ${transferencias.id})`;

const valorNotas = sql<number>`(select coalesce(sum(n.valor_centavos), 0) from transferencias_notas tn join notas n on n.id = tn.nota_id where tn.transferencia_id = ${transferencias.id})`;

/** Resultado da última conferência da transferência (tabela `conferencias`). */
const situacaoConferencia = sql<SituacaoConferenciaTransferencia | null>`(select case when c.status = 'em-andamento' then 'em-andamento' when c.divergente = 1 then 'divergente' else 'conferida' end from conferencias c where c.transferencia_id = ${transferencias.id} order by c.id desc limit 1)`;

const foiReagendada = sql<number>`exists(select 1 from auditoria a where a.entidade = 'transferencia' and a.entidade_id = cast(${transferencias.id} as text) and a.acao = 'transferencia.reagendada')`;

/** Frota guardada em JSON como texto "2856/1365", para a busca. */
const frotaTexto = sql`replace(replace(replace(${transferencias.frota}, '","', '/'), '["', ''), '"]', '')`;

const ativa = isNull(transferencias.excluidoEm);

function condicaoDaAba(aba: FiltrosTransferencias['aba'], hoje: string): SQL | undefined {
  switch (aba) {
    case 'em-transferencia':
      return eq(transferencias.status, 'em-transferencia');
    case 'vencidas':
      return and(
        eq(transferencias.status, 'em-transferencia'),
        lt(transferencias.agendadaPara, new Date(diaParaMs(hoje))),
      );
    case 'concluidas':
      return eq(transferencias.status, 'concluida');
    case 'canceladas':
      return eq(transferencias.status, 'cancelada');
    default:
      return undefined;
  }
}

function condicaoDaBusca(termo: string): SQL | undefined {
  const codigo = /^tr-?0*(\d+)$/i.exec(termo);
  if (codigo) return eq(transferencias.id, Number(codigo[1]));
  return or(
    contemTexto(transferencias.motorista, termo),
    contemTexto(frotaTexto, termo),
    contemTexto(fornecedores.razaoSocial, termo),
    contemTexto(transferencias.transportadora, termo),
  );
}

/** Lista de transferências com abas, agenda dos próximos 7 dias e filtros (rodada 4, tela 1). */
export async function listarTransferencias(
  db: Db,
  filtros: FiltrosTransferencias,
  agora = Date.now(),
) {
  const hoje = hojeEmBrasilia(agora);
  const inicioHoje = new Date(diaParaMs(hoje));
  const condicoes: (SQL | undefined)[] = [
    ativa,
    condicaoDaAba(filtros.aba, hoje),
    filtros.filialId ? eq(transferencias.filialId, filtros.filialId) : undefined,
    filtros.fornecedorId ? eq(transferencias.fornecedorId, filtros.fornecedorId) : undefined,
    filtros.frete ? eq(transferencias.tipoFrete, filtros.frete) : undefined,
    filtros.dia ? eq(transferencias.agendadaPara, new Date(diaParaMs(filtros.dia))) : undefined,
    filtros.busca ? condicaoDaBusca(filtros.busca) : undefined,
    filtros.conferencia === 'sem'
      ? sql`${situacaoConferencia} is null`
      : filtros.conferencia
        ? sql`${situacaoConferencia} = ${filtros.conferencia}`
        : undefined,
  ];
  const abertas = filtros.aba === 'em-transferencia' || filtros.aba === 'vencidas';
  const dias = proximosDias(hoje, 7);

  const [linhas, [contadores], agenda, opcoesFiliais, opcoesFornecedores, { tipos }] =
    await Promise.all([
      db
        .select({
          id: transferencias.id,
          status: transferencias.status,
          agendadaPara: transferencias.agendadaPara,
          entregueEm: transferencias.entregueEm,
          motorista: transferencias.motorista,
          frota: transferencias.frota,
          pallets: transferencias.pallets,
          tipoFrete: transferencias.tipoFrete,
          fornecedor: { id: fornecedores.id, razaoSocial: fornecedores.razaoSocial },
          filial: { codigo: filiais.codigo, cidade: filiais.cidade },
          notas: qtdNotas,
          valorCentavos: valorNotas,
          conferencia: situacaoConferencia,
          reagendada: foiReagendada,
        })
        .from(transferencias)
        .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
        .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
        .where(and(...condicoes))
        .orderBy(
          ...(abertas
            ? [asc(transferencias.agendadaPara), asc(transferencias.id)]
            : [desc(transferencias.id)]),
        )
        .limit(LIMITE_LISTA_TRANSFERENCIAS),
      db
        .select({
          emTransferencia: sql<number>`coalesce(sum(${transferencias.status} = 'em-transferencia'), 0)`,
          vencidas: sql<number>`coalesce(sum(${transferencias.status} = 'em-transferencia' and ${transferencias.agendadaPara} < ${inicioHoje.getTime()}), 0)`,
          paraHoje: sql<number>`coalesce(sum(${transferencias.status} = 'em-transferencia' and ${transferencias.agendadaPara} = ${inicioHoje.getTime()}), 0)`,
          concluidas: sql<number>`coalesce(sum(${transferencias.status} = 'concluida'), 0)`,
          canceladas: sql<number>`coalesce(sum(${transferencias.status} = 'cancelada'), 0)`,
          todas: sql<number>`count(*)`,
          palletsNaRua: sql<number>`coalesce(sum(case when ${transferencias.status} = 'em-transferencia' then ${transferencias.pallets} end), 0)`,
        })
        .from(transferencias)
        .where(ativa),
      db
        .select({ agendadaPara: transferencias.agendadaPara, quantidade: sql<number>`count(*)` })
        .from(transferencias)
        .where(
          and(
            ativa,
            eq(transferencias.status, 'em-transferencia'),
            inArray(
              transferencias.agendadaPara,
              dias.map((d) => new Date(diaParaMs(d))),
            ),
          ),
        )
        .groupBy(transferencias.agendadaPara),
      db
        .select({ id: filiais.id, codigo: filiais.codigo, cidade: filiais.cidade })
        .from(filiais)
        .where(eq(filiais.ativa, true))
        .orderBy(asc(filiais.codigo)),
      db
        .selectDistinct({ id: fornecedores.id, razaoSocial: fornecedores.razaoSocial })
        .from(fornecedores)
        .innerJoin(transferencias, eq(transferencias.fornecedorId, fornecedores.id))
        .orderBy(asc(fornecedores.razaoSocial))
        .limit(500),
      lerConfiguracao(db, 'tiposFrete'),
    ]);

  const porDia = new Map(agenda.map((a) => [msParaDia(a.agendadaPara.getTime()), a.quantidade]));
  return {
    hoje,
    transferencias: linhas.map((t) => ({
      id: t.id,
      codigo: codigoTransferencia(t.id),
      status: t.status,
      agendadaPara: msParaDia(t.agendadaPara.getTime()),
      entregueEm: t.entregueEm ? msParaDia(t.entregueEm.getTime()) : null,
      vencida: transferenciaVencida(
        { status: t.status, agendadaPara: t.agendadaPara.getTime() },
        agora,
      ),
      reagendada: Boolean(t.reagendada),
      motorista: t.motorista,
      frota: t.frota,
      pallets: t.pallets,
      tipoFrete: t.tipoFrete,
      fornecedor: t.fornecedor,
      filial: t.filial?.codigo ? t.filial : null,
      notas: t.notas,
      valorCentavos: t.valorCentavos,
      conferencia: t.conferencia,
    })),
    contadores,
    agenda: dias.map((dia) => ({ dia, quantidade: porDia.get(dia) ?? 0 })),
    opcoes: {
      filiais: opcoesFiliais,
      fornecedores: opcoesFornecedores,
      tiposFrete: tipos.map((t) => t.nome),
    },
    limite: LIMITE_LISTA_TRANSFERENCIAS,
  };
}

/** Detalhe (rodada 4, tela 4): dados, notas, conferência, comprovantes e linha do tempo. */
export async function detalharTransferencia(db: Db, id: number, agora = Date.now()) {
  const t = await db
    .select({
      transferencia: transferencias,
      fornecedor: {
        id: fornecedores.id,
        razaoSocial: fornecedores.razaoSocial,
        cnpj: fornecedores.cnpj,
      },
      filial: {
        id: filiais.id,
        codigo: filiais.codigo,
        nome: filiais.nome,
        cidade: filiais.cidade,
      },
      criadaPor: sql<string>`coalesce(nullif(${usuarios.nome}, ''), ${usuarios.email})`,
      conferencia: situacaoConferencia,
    })
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
    .innerJoin(usuarios, eq(usuarios.id, transferencias.criadoPor))
    .where(and(eq(transferencias.id, id), ativa))
    .get();
  if (!t) return null;

  const [notasDaTransferencia, registros, listaComprovantes] = await Promise.all([
    db
      .select({
        id: notas.id,
        numero: notas.numero,
        documento: notas.documento,
        tipo: notas.tipo,
        status: notas.status,
        volumes: notas.volumes,
        pallets: notas.pallets,
        valorCentavos: notas.valorCentavos,
        reabertaEm: transferenciasNotas.reabertaEm,
      })
      .from(transferenciasNotas)
      .innerJoin(notas, eq(notas.id, transferenciasNotas.notaId))
      .where(eq(transferenciasNotas.transferenciaId, id))
      .orderBy(asc(notas.numero)),
    db
      .select({
        id: auditoria.id,
        acao: auditoria.acao,
        ocorridoEm: auditoria.ocorridoEm,
        por: sql<
          string | null
        >`coalesce(nullif(${auditoria.usuarioNome}, ''), ${auditoria.usuarioEmail})`,
        depois: auditoria.depois,
      })
      .from(auditoria)
      .where(and(eq(auditoria.entidade, 'transferencia'), eq(auditoria.entidadeId, String(id))))
      .orderBy(desc(auditoria.ocorridoEm), desc(auditoria.id)),
    db
      .select({
        id: comprovantes.id,
        tipo: comprovantes.tipo,
        nome: comprovantes.nome,
        mime: comprovantes.mime,
        tamanho: comprovantes.tamanho,
        enviadoEm: comprovantes.enviadoEm,
        pelaFilial: sql<number>`${comprovantes.enviadoPor} is null`,
      })
      .from(comprovantes)
      .where(eq(comprovantes.transferenciaId, id))
      .orderBy(asc(comprovantes.id)),
  ]);

  const { transferencia: tr } = t;
  return {
    id: tr.id,
    codigo: codigoTransferencia(tr.id),
    status: tr.status,
    vencida: transferenciaVencida(
      { status: tr.status, agendadaPara: tr.agendadaPara.getTime() },
      agora,
    ),
    hoje: hojeEmBrasilia(agora),
    agendadaPara: msParaDia(tr.agendadaPara.getTime()),
    tipoFrete: tr.tipoFrete,
    freteCentavos: tr.freteCentavos,
    transportadora: tr.transportadora,
    pedido: tr.pedido,
    motorista: tr.motorista,
    frota: tr.frota,
    pallets: tr.pallets,
    observacoes: tr.observacoes,
    camposPersonalizados: tr.camposPersonalizados,
    entregueEm: tr.entregueEm ? msParaDia(tr.entregueEm.getTime()) : null,
    recebedor: tr.recebedor,
    canceladaEm: tr.canceladaEm?.getTime() ?? null,
    motivoCancelamento: tr.motivoCancelamento,
    criadaEm: tr.criadoEm.getTime(),
    criadaPor: t.criadaPor,
    fornecedor: t.fornecedor,
    filial: t.filial?.id ? t.filial : null,
    conferencia: t.conferencia,
    notas: notasDaTransferencia.map((n) => ({ ...n, reabertaEm: n.reabertaEm?.getTime() ?? null })),
    totais: {
      volumes: notasDaTransferencia.reduce((s, n) => s + n.volumes, 0),
      pallets: notasDaTransferencia.reduce((s, n) => s + (n.pallets ?? 0), 0),
      valorCentavos: notasDaTransferencia.reduce((s, n) => s + n.valorCentavos, 0),
    },
    comprovantes: listaComprovantes.map((c) => ({
      ...c,
      enviadoEm: c.enviadoEm.getTime(),
      pelaFilial: Boolean(c.pelaFilial),
    })),
    linhaDoTempo: registros.map((r) => ({
      id: r.id,
      acao: r.acao,
      titulo: EVENTOS_TRANSFERENCIA[r.acao] ?? r.acao,
      quando: r.ocorridoEm.getTime(),
      por: r.por,
      detalhe: (r.depois as { detalhe?: string } | null)?.detalhe ?? '',
    })),
  };
}

export type DetalheTransferencia = NonNullable<Awaited<ReturnType<typeof detalharTransferencia>>>;

/**
 * Dados para montar a nova transferência (rodada 4): fornecedores com notas pendentes, as
 * pendentes do fornecedor escolhido (pelas notas pedidas ou pelo id), tipos de frete e filiais.
 */
export async function prepararTransferencia(
  db: Db,
  pedido: { notas?: number[]; fornecedorId?: number },
) {
  let fornecedorId = pedido.fornecedorId;
  if (!fornecedorId && pedido.notas?.length) {
    const primeira = await db
      .select({ fornecedorId: notas.fornecedorId })
      .from(notas)
      .where(and(naLista(notas.id, pedido.notas), isNull(notas.excluidoEm)))
      .orderBy(asc(notas.id))
      .get();
    fornecedorId = primeira?.fornecedorId;
  }
  const pendente = and(eq(notas.status, 'pendente'), isNull(notas.excluidoEm));

  const [listaFornecedores, fornecedor, pendentes, listaFiliais, { tipos }] = await Promise.all([
    db
      .select({
        id: fornecedores.id,
        razaoSocial: fornecedores.razaoSocial,
        cnpj: fornecedores.cnpj,
        pendentes: sql<number>`count(*)`,
      })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(pendente)
      .groupBy(fornecedores.id)
      .orderBy(asc(fornecedores.razaoSocial)),
    fornecedorId
      ? db
          .select({
            id: fornecedores.id,
            razaoSocial: fornecedores.razaoSocial,
            cnpj: fornecedores.cnpj,
            filialId: fornecedores.filialId,
          })
          .from(fornecedores)
          .where(eq(fornecedores.id, fornecedorId))
          .get()
      : undefined,
    fornecedorId
      ? db
          .select({
            id: notas.id,
            numero: notas.numero,
            documento: notas.documento,
            tipo: notas.tipo,
            volumes: notas.volumes,
            pallets: notas.pallets,
            valorCentavos: notas.valorCentavos,
            entrada: notas.criadoEm,
          })
          .from(notas)
          .where(and(pendente, eq(notas.fornecedorId, fornecedorId)))
          .orderBy(asc(notas.criadoEm), asc(notas.id))
      : [],
    db
      .select({
        id: filiais.id,
        codigo: filiais.codigo,
        nome: filiais.nome,
        cidade: filiais.cidade,
      })
      .from(filiais)
      .where(eq(filiais.ativa, true))
      .orderBy(asc(filiais.codigo)),
    lerConfiguracao(db, 'tiposFrete'),
  ]);

  const idsPendentes = new Set(pendentes.map((n) => n.id));
  return {
    hoje: hojeEmBrasilia(),
    fornecedores: listaFornecedores,
    fornecedor: fornecedor ?? null,
    pendentes: pendentes.map((n) => ({ ...n, entrada: n.entrada.getTime() })),
    /** Das notas pedidas, as que podem entrar (pendentes do fornecedor). */
    selecionadas: (pedido.notas ?? []).filter((id) => idsPendentes.has(id)),
    tiposFrete: tipos,
    filiais: listaFiliais,
  };
}

function nfds(quantidade: number) {
  return `${quantidade} ${quantidade === 1 ? 'NFD' : 'NFDs'}`;
}

/** Cria a transferência e passa as notas para Em Transferência (requisitos §9.1). */
export async function criarTransferencia(
  db: Db,
  dados: DadosNovaTransferencia,
  autor: Autor & { usuarioId: number },
  agora = Date.now(),
): Promise<Resultado<{ id: number }>> {
  const { tipos } = await lerConfiguracao(db, 'tiposFrete');
  const exige = tipoFreteExigeValor(tipos, dados.tipoFrete);
  if (exige === null) return falha(400, 'Escolha um tipo de frete da lista.');
  if (exige && dados.freteCentavos === null) {
    return falha(400, `Informe o valor do frete (o tipo "${dados.tipoFrete}" exige).`);
  }
  if (dados.agendadaPara < hojeEmBrasilia(agora)) {
    return falha(400, 'A data de agendamento não pode ser antes de hoje.');
  }

  const ids = [...new Set(dados.notas)];
  const encontradas = await db
    .select({
      id: notas.id,
      numero: notas.numero,
      status: notas.status,
      fornecedorId: notas.fornecedorId,
    })
    .from(notas)
    .where(and(naLista(notas.id, ids), isNull(notas.excluidoEm)));
  if (encontradas.length !== ids.length) {
    return falha(404, 'Alguma nota não foi encontrada. Atualize a tela e escolha de novo.');
  }
  const naoPendente = encontradas.find((n) => n.status !== 'pendente');
  if (naoPendente) {
    return falha(
      409,
      `A NFD ${naoPendente.numero} não está mais pendente. Atualize a tela e escolha de novo.`,
    );
  }
  const fornecedorId = encontradas[0].fornecedorId;
  if (encontradas.some((n) => n.fornecedorId !== fornecedorId)) {
    return falha(400, 'Uma transferência leva notas de um só fornecedor.');
  }
  if (dados.filialId !== null) {
    const filial = await db
      .select({ id: filiais.id })
      .from(filiais)
      .where(and(eq(filiais.id, dados.filialId), eq(filiais.ativa, true)))
      .get();
    if (!filial) return falha(400, 'Escolha uma filial ativa, ou "Nenhuma".');
  }
  const campos = await validarCampos(db, 'transferencia', dados.camposPersonalizados);
  if (!campos.ok) return falha(400, campos.erro);

  const criada = await db
    .insert(transferencias)
    .values({
      fornecedorId,
      tipoFrete: dados.tipoFrete,
      freteCentavos: dados.freteCentavos,
      agendadaPara: new Date(diaParaMs(dados.agendadaPara)),
      transportadora: dados.transportadora,
      pedido: dados.pedido,
      motorista: dados.motorista,
      frota: dados.frota,
      pallets: dados.pallets,
      filialId: dados.filialId,
      observacoes: dados.observacoes,
      camposPersonalizados: campos.valores,
      criadoPor: autor.usuarioId,
    })
    .returning({ id: transferencias.id })
    .get();
  const codigo = codigoTransferencia(criada.id);
  const quando = diaCurto(dados.agendadaPara);

  try {
    await db.batch([
      garantir(
        db,
        sql`(select count(*) from ${notas} where ${naLista(notas.id, ids)} and ${notas.status} = 'pendente' and ${notas.excluidoEm} is null) = ${ids.length}`,
      ),
      db
        .update(notas)
        .set({ status: 'em-transferencia', atualizadoEm: new Date(agora) })
        .where(and(naLista(notas.id, ids), eq(notas.status, 'pendente'))),
      // 45 notas por comando: cada uma gasta 2 dos 100 parâmetros que o D1 aceita.
      ...Array.from({ length: Math.ceil(ids.length / 45) }, (_, i) =>
        db
          .insert(transferenciasNotas)
          .values(
            ids
              .slice(i * 45, i * 45 + 45)
              .map((notaId) => ({ transferenciaId: criada.id, notaId })),
          ),
      ),
      registrarAuditoria(db, {
        ...autor,
        acao: 'transferencia.criada',
        entidade: 'transferencia',
        entidadeId: String(criada.id),
        depois: {
          detalhe: `${nfds(ids.length)} · agendada para ${quando}`,
          notas: ids,
          tipoFrete: dados.tipoFrete,
          filialId: dados.filialId,
        },
      }),
      ...ids.map((notaId) =>
        registrarAuditoria(db, {
          ...autor,
          acao: 'nota.em-transferencia',
          entidade: 'nota',
          entidadeId: String(notaId),
          antes: { status: 'pendente' },
          depois: {
            status: 'em-transferencia',
            transferenciaId: criada.id,
            detalhe: `na ${codigo}, agendada para ${quando}`,
          },
        }),
      ),
      ...(await entregasWebhook(db, autor, [
        {
          evento: 'transferencia.criada',
          dados: await dadosTransferencia(db, criada.id, ids, {
            agendadaPara: dados.agendadaPara,
            tipoFrete: dados.tipoFrete,
          }),
        },
      ])),
    ]);
  } catch (erro) {
    await db.delete(transferencias).where(eq(transferencias.id, criada.id));
    if (lotePerdeuCorrida(erro)) {
      return falha(409, 'Alguma NFD deixou de estar pendente. Atualize a tela e escolha de novo.');
    }
    throw erro;
  }
  return { ok: true, id: criada.id };
}

async function transferenciaAberta(db: Db, id: number) {
  const t = await db
    .select()
    .from(transferencias)
    .where(and(eq(transferencias.id, id), ativa))
    .get();
  if (!t) return falha(404, NAO_ENCONTRADA);
  if (t.status !== 'em-transferencia') {
    return falha(
      409,
      t.status === 'concluida'
        ? 'Esta transferência já foi entregue.'
        : 'Esta transferência foi cancelada.',
    );
  }
  return { ok: true as const, transferencia: t };
}

async function idsDasNotas(db: Db, transferenciaId: number) {
  const linhas = await db
    .select({ id: notas.id, status: notas.status })
    .from(transferenciasNotas)
    .innerJoin(notas, eq(notas.id, transferenciasNotas.notaId))
    .where(and(eq(transferenciasNotas.transferenciaId, transferenciaId), isNull(notas.excluidoEm)));
  return linhas.filter((n) => n.status === 'em-transferencia').map((n) => n.id);
}

/** Reagenda (rodada 4, tela 5): nova data e motivo; motorista e frota podem mudar. */
export async function reagendarTransferencia(
  db: Db,
  id: number,
  dados: DadosReagendar,
  autor: Autor,
  agora = Date.now(),
): Promise<Resultado> {
  const aberta = await transferenciaAberta(db, id);
  if (!aberta.ok) return aberta;
  const t = aberta.transferencia;
  if (dados.agendadaPara < hojeEmBrasilia(agora)) {
    return falha(400, 'A nova data não pode ser antes de hoje.');
  }
  const antes = msParaDia(t.agendadaPara.getTime());
  const motorista = dados.motorista ?? t.motorista;
  const frota = dados.frota ?? t.frota;
  const trocouVeiculo =
    motorista !== t.motorista || formatarFrota(frota) !== formatarFrota(t.frota);
  if (antes === dados.agendadaPara && !trocouVeiculo) {
    return falha(400, 'Escolha uma data diferente da agendada.');
  }

  const partes = [
    antes === dados.agendadaPara
      ? `mantida para ${diaCurto(antes)}`
      : `de ${diaCurto(antes)} para ${diaCurto(dados.agendadaPara)}`,
    trocouVeiculo
      ? `veículo: ${[motorista, formatarFrota(frota)].filter(Boolean).join(' · ') || 'sem motorista'}`
      : null,
    `motivo: ${dados.motivo}`,
  ];
  const detalhe = partes.filter(Boolean).join(' · ');
  const codigo = codigoTransferencia(id);
  const ids = await idsDasNotas(db, id);
  await db.batch([
    db
      .update(transferencias)
      .set({
        agendadaPara: new Date(diaParaMs(dados.agendadaPara)),
        motorista,
        frota,
        atualizadoEm: new Date(agora),
      })
      .where(eq(transferencias.id, id)),
    registrarAuditoria(db, {
      ...autor,
      acao: 'transferencia.reagendada',
      entidade: 'transferencia',
      entidadeId: String(id),
      antes: { agendadaPara: antes, motorista: t.motorista, frota: t.frota },
      depois: { agendadaPara: dados.agendadaPara, motorista, frota, motivo: dados.motivo, detalhe },
    }),
    ...ids.map((notaId) =>
      registrarAuditoria(db, {
        ...autor,
        acao: 'nota.transferencia-reagendada',
        entidade: 'nota',
        entidadeId: String(notaId),
        depois: { transferenciaId: id, detalhe: `${codigo} ${detalhe}` },
      }),
    ),
    ...(await entregasWebhook(db, autor, [
      {
        evento: 'transferencia.reagendada',
        dados: await dadosTransferencia(db, id, ids, {
          agendadaPara: dados.agendadaPara,
          antes,
          motivo: dados.motivo,
        }),
      },
    ])),
  ]);
  return { ok: true };
}

/** Cancela (requisitos §8): a transferência fica cancelada e as notas voltam a Pendente. */
export async function cancelarTransferencia(
  db: Db,
  id: number,
  motivo: string,
  autor: Autor,
  agora = Date.now(),
): Promise<Resultado<{ notas: number }>> {
  const aberta = await transferenciaAberta(db, id);
  if (!aberta.ok) return aberta;
  const ids = await idsDasNotas(db, id);
  const codigo = codigoTransferencia(id);
  const momento = new Date(agora);
  try {
    await db.batch([
      garantir(
        db,
        sql`(select ${transferencias.status} from ${transferencias} where ${transferencias.id} = ${id}) = 'em-transferencia'`,
      ),
      db
        .update(transferencias)
        .set({
          status: 'cancelada',
          canceladaEm: momento,
          motivoCancelamento: motivo,
          atualizadoEm: momento,
        })
        .where(eq(transferencias.id, id)),
      ...(ids.length
        ? [
            db
              .update(notas)
              .set({ status: 'pendente', atualizadoEm: momento })
              .where(and(naLista(notas.id, ids), eq(notas.status, 'em-transferencia'))),
          ]
        : []),
      registrarAuditoria(db, {
        ...autor,
        acao: 'transferencia.cancelada',
        entidade: 'transferencia',
        entidadeId: String(id),
        antes: { status: 'em-transferencia' },
        depois: {
          status: 'cancelada',
          motivo,
          detalhe: `motivo: ${motivo} · ${nfds(ids.length)} voltaram a Pendente`,
        },
      }),
      ...ids.map((notaId) =>
        registrarAuditoria(db, {
          ...autor,
          acao: 'nota.transferencia-cancelada',
          entidade: 'nota',
          entidadeId: String(notaId),
          antes: { status: 'em-transferencia' },
          depois: {
            status: 'pendente',
            transferenciaId: id,
            detalhe: `${codigo} cancelada · motivo: ${motivo}`,
          },
        }),
      ),
      ...(await entregasWebhook(db, autor, [
        {
          evento: 'transferencia.cancelada',
          dados: await dadosTransferencia(db, id, ids, { motivo }),
        },
      ])),
    ]);
  } catch (erro) {
    if (lotePerdeuCorrida(erro)) return falha(409, JA_MUDOU);
    throw erro;
  }
  return { ok: true, notas: ids.length };
}

/** Comprovante já guardado no R2, para registrar com a entrega. */
export type ComprovanteNovo = {
  tipo: TipoComprovante;
  chaveR2: string;
  nome: string;
  mime: string;
  tamanho: number;
};

/**
 * Registra a entrega (requisitos §9.4): a transferência fica Concluída, as notas passam para
 * Devolvido (com a data de saída) e os comprovantes ficam guardados. Usada pela Matriz
 * ("Registrar entrega") e pela confirmação da filial pelo link (com `confirmacaoId`, autor sem
 * usuário e o `detalhe` próprio da linha do tempo). Os arquivos já devem estar no R2.
 */
export async function registrarEntrega(
  db: Db,
  pedido: DadosEntrega & {
    transferenciaId: number;
    comprovantes: ComprovanteNovo[];
    autor: Autor;
    /** Confirmação da filial que originou a entrega. */
    confirmacaoId?: number | null;
    /** Frase da linha do tempo (padrão: "recebido por … em …"). */
    detalhe?: string;
  },
  agora = Date.now(),
): Promise<Resultado<{ notas: number }>> {
  const { transferenciaId: id, autor } = pedido;
  const aberta = await transferenciaAberta(db, id);
  if (!aberta.ok) return aberta;
  if (pedido.entregueEm > hojeEmBrasilia(agora)) {
    return falha(400, 'A data da entrega não pode ser depois de hoje.');
  }
  const ids = await idsDasNotas(db, id);
  const codigo = codigoTransferencia(id);
  const entregueEm = new Date(diaParaMs(pedido.entregueEm));
  const momento = new Date(agora);
  const arquivos = pedido.comprovantes.length;
  const detalhe =
    pedido.detalhe ??
    [
      `recebido por ${pedido.recebedor} em ${diaCurto(pedido.entregueEm)}`,
      arquivos ? `${arquivos} ${arquivos === 1 ? 'comprovante' : 'comprovantes'}` : null,
      pedido.observacao ? `obs.: ${pedido.observacao}` : null,
    ]
      .filter(Boolean)
      .join(' · ');

  try {
    await db.batch([
      garantir(
        db,
        sql`(select ${transferencias.status} from ${transferencias} where ${transferencias.id} = ${id}) = 'em-transferencia'`,
      ),
      db
        .update(transferencias)
        .set({
          status: 'concluida',
          entregueEm,
          recebedor: pedido.recebedor,
          atualizadoEm: momento,
        })
        .where(eq(transferencias.id, id)),
      ...(ids.length
        ? [
            db
              .update(notas)
              .set({ status: 'devolvido', saidaEm: entregueEm, atualizadoEm: momento })
              .where(and(naLista(notas.id, ids), eq(notas.status, 'em-transferencia'))),
          ]
        : []),
      ...(arquivos
        ? [
            db.insert(comprovantes).values(
              pedido.comprovantes.map((c) => ({
                ...c,
                transferenciaId: id,
                confirmacaoId: pedido.confirmacaoId ?? null,
                enviadoPor: autor.usuarioId ?? null,
                enviadoEm: momento,
              })),
            ),
          ]
        : []),
      registrarAuditoria(db, {
        ...autor,
        acao: 'transferencia.entregue',
        entidade: 'transferencia',
        entidadeId: String(id),
        antes: { status: 'em-transferencia' },
        depois: {
          status: 'concluida',
          entregueEm: pedido.entregueEm,
          recebedor: pedido.recebedor,
          observacao: pedido.observacao,
          comprovantes: arquivos,
          confirmacaoId: pedido.confirmacaoId ?? null,
          detalhe,
        },
      }),
      ...ids.map((notaId) =>
        registrarAuditoria(db, {
          ...autor,
          acao: 'nota.devolvida',
          entidade: 'nota',
          entidadeId: String(notaId),
          antes: { status: 'em-transferencia' },
          depois: {
            status: 'devolvido',
            transferenciaId: id,
            detalhe: `entregue pela ${codigo} em ${diaCurto(pedido.entregueEm)}`,
          },
        }),
      ),
      ...(await entregasWebhook(db, autor, [
        {
          evento: 'entrega.registrada',
          dados: await dadosTransferencia(db, id, ids, {
            entregueEm: pedido.entregueEm,
            pelaFilial: pedido.confirmacaoId != null,
            comprovantes: arquivos,
          }),
        },
      ])),
    ]);
  } catch (erro) {
    if (lotePerdeuCorrida(erro)) return falha(409, JA_MUDOU);
    throw erro;
  }
  return { ok: true, notas: ids.length };
}

/**
 * Protocolo de notas entregues (requisitos §9.6): registra na linha do tempo de cada
 * transferência incluída. Devolve os dados que o protocolo usa.
 */
export async function registrarProtocolo(
  db: Db,
  ids: number[],
  autor: Autor,
): Promise<Resultado<{ transferencias: number[] }>> {
  const unicos = [...new Set(ids)];
  const encontradas = await db
    .select({ id: transferencias.id })
    .from(transferencias)
    .where(and(naLista(transferencias.id, unicos), ativa));
  if (encontradas.length !== unicos.length) {
    return falha(404, 'Alguma transferência não foi encontrada. Atualize a tela.');
  }
  const codigos = unicos.map(codigoTransferencia);
  await db.batch(
    unicos.map((id) =>
      registrarAuditoria(db, {
        ...autor,
        acao: 'transferencia.protocolo',
        entidade: 'transferencia',
        entidadeId: String(id),
        depois: {
          transferencias: unicos,
          detalhe:
            unicos.length === 1
              ? 'só esta transferência'
              : `junto com ${codigos.filter((c) => c !== codigoTransferencia(id)).join(', ')}`,
        },
      }),
    ) as [ReturnType<typeof registrarAuditoria>, ...ReturnType<typeof registrarAuditoria>[]],
  );
  return { ok: true, transferencias: unicos };
}

/** Onde está a nota (resumo do detalhe da nota): a transferência atual ou a última. */
export async function transferenciaDaNota(db: Db, notaId: number, agora = Date.now()) {
  const t = await db
    .select({
      id: transferencias.id,
      status: transferencias.status,
      agendadaPara: transferencias.agendadaPara,
      entregueEm: transferencias.entregueEm,
      reabertaEm: transferenciasNotas.reabertaEm,
      filial: { codigo: filiais.codigo, nome: filiais.nome, cidade: filiais.cidade },
    })
    .from(transferenciasNotas)
    .innerJoin(transferencias, eq(transferencias.id, transferenciasNotas.transferenciaId))
    .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
    .where(and(eq(transferenciasNotas.notaId, notaId), ativa))
    .orderBy(desc(transferencias.id))
    .get();
  if (!t) return { transferencia: null };
  return {
    transferencia: {
      id: t.id,
      codigo: codigoTransferencia(t.id),
      status: t.status,
      agendadaPara: msParaDia(t.agendadaPara.getTime()),
      entregueEm: t.entregueEm ? msParaDia(t.entregueEm.getTime()) : null,
      vencida: transferenciaVencida(
        { status: t.status, agendadaPara: t.agendadaPara.getTime() },
        agora,
      ),
      reaberta: t.reabertaEm !== null,
      filial: t.filial?.codigo ? t.filial : null,
    },
  };
}
