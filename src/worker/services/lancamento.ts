import { and, desc, eq, gte, isNull, sql } from 'drizzle-orm';
import type { TipoNota } from '@/shared/alertas';
import { raizCnpj } from '@/shared/cnpj';
import { cadastroIncompleto } from '@/shared/fornecedores';
import { ErroLeituraXml, lerXmlNota, type NotaLida } from '@/shared/nfe/ler-xml';
import {
  codigoLancamento,
  MENSAGEM_FALTA_MOTIVO,
  statusAoLancar,
  type lancamentoSchema,
} from '@/shared/notas';
import type { z } from 'zod';
import { naLista, type Db } from '../db/cliente';
import { registrarAuditoria } from '../db/auditoria';
import { lerConfiguracao } from '../db/configuracoes';
import { arquivos, fornecedores, lancamentos, notas, usuarios, xmlsNotas } from '../db/schema';
import { emitirWebhook, eventosPorNota } from './webhooks';

type Usuario = { id: number; email: string; nome: string };

export type NotaDuplicada = {
  chave: string | null;
  numero: number;
  lancadaEm: number;
  por: string;
  /** Está na lixeira: para usá-la de novo, restaure-a (requisitos §14). */
  naLixeira?: boolean;
};

export type ResultadoLancamento =
  | {
      ok: true;
      lancamentoId: number;
      codigo: string;
      notas: {
        id: number;
        chave: string | null;
        numero: number;
        documento: 'nfd' | 'nf-venda';
        tipo: TipoNota;
        status: ReturnType<typeof statusAoLancar>;
        valorCentavos: number;
        fotos: number;
        fornecedor: { id: number; razaoSocial: string; incompleto: boolean; novo: boolean };
      }[];
    }
  | { ok: false; status: 409; erro: string; duplicadas: NotaDuplicada[] }
  | { ok: false; status: 422; erro: string; chave: string };

/**
 * Lança as notas lidas (requisitos §7): confere cada uma de novo a partir do XML guardado,
 * bloqueia NFD já lançada, cria o fornecedor que ainda não existe (cadastro incompleto) e
 * grava o lançamento.
 */
export async function lancarNotas(
  db: Db,
  dados: z.output<typeof lancamentoSchema>,
  usuario: Usuario,
): Promise<ResultadoLancamento> {
  const chaves = dados.notas.map((n) => n.chave);

  const guardados = await db
    .select({ chave: xmlsNotas.chave, xml: xmlsNotas.xml })
    .from(xmlsNotas)
    .where(naLista(xmlsNotas.chave, chaves))
    .all();
  const xmlPorChave = new Map(guardados.map((g) => [g.chave, g.xml]));
  const regras = await lerConfiguracao(db, 'classificacaoNotas');

  // 1. Cada nota, a partir do XML guardado na leitura.
  const preparadas: {
    informada: z.output<typeof lancamentoSchema>['notas'][number];
    lida: NotaLida;
    tipo: TipoNota;
  }[] = [];
  for (const informada of dados.notas) {
    const xml = xmlPorChave.get(informada.chave);
    const numero = Number(informada.chave.slice(25, 34));
    if (!xml) {
      return falha(`A nota ${numero} não foi lida. Leia o código de barras de novo.`, informada);
    }
    let lida: NotaLida;
    try {
      lida = lerXmlNota(xml, regras);
    } catch (erro) {
      if (erro instanceof ErroLeituraXml) return falha(erro.message, informada);
      throw erro;
    }
    if (lida.documento === 'desconhecido') {
      return falha(
        `A nota ${lida.numero} não é uma NFD da Havan nem uma NF de venda para a Havan.`,
        informada,
      );
    }
    // O tipo escolhido só vale quando o XML não classificou a NFD (requisitos §3.1).
    const tipo = lida.tipo ?? (informada.tipo !== 'rejeicao' ? informada.tipo : null);
    if (!tipo) return falha(`Escolha o tipo da NFD ${lida.numero}: falta ou avaria.`, informada);
    if (tipo === 'rejeicao' && !informada.motivo) return falha(MENSAGEM_FALTA_MOTIVO, informada);

    preparadas.push({ informada, lida, tipo });
  }

  // 2. Bloqueio de duplicidade pela chave.
  const duplicadas = await db
    .select({
      chave: notas.chave,
      numero: notas.numero,
      criadoEm: notas.criadoEm,
      excluidoEm: notas.excluidoEm,
      nome: usuarios.nome,
      email: usuarios.email,
    })
    .from(notas)
    .innerJoin(usuarios, eq(usuarios.id, notas.criadoPor))
    .where(naLista(notas.chave, chaves))
    .all();
  if (duplicadas.length) {
    return {
      ok: false,
      status: 409,
      erro:
        duplicadas.length === 1
          ? duplicadas[0].excluidoEm
            ? `A nota ${duplicadas[0].numero} está na lixeira. Restaure-a na Lixeira ou tire-a da lista para continuar.`
            : `A nota ${duplicadas[0].numero} já foi lançada. Tire-a da lista para continuar.`
          : `${duplicadas.length} notas já foram lançadas. Tire-as da lista para continuar.`,
      duplicadas: duplicadas.map((d) => ({
        chave: d.chave,
        numero: d.numero,
        lancadaEm: d.criadoEm.getTime(),
        por: d.nome || d.email,
        naLixeira: Boolean(d.excluidoEm),
      })),
    };
  }

  // 3. Fotos e comunicado: enviados por este usuário e ainda sem nota.
  const problemaArquivos = await conferirArquivosEnviados(db, usuario.id, dados.notas);
  if (problemaArquivos) return falha(problemaArquivos.erro, problemaArquivos.nota);

  // 4. Fornecedores: cria quem ainda não existe; o cadastro manual recebe os dados do XML.
  const fornecedorPorCnpj = await prepararFornecedores(preparadas.map((p) => p.lida));

  // 5. Grava o lançamento e as notas, e liga os arquivos a elas (tudo junto).
  const lancamento = await db
    .insert(lancamentos)
    .values({ usuarioId: usuario.id })
    .returning({ id: lancamentos.id })
    .get();
  const codigo = codigoLancamento(lancamento.id);

  const valores = preparadas.map(({ informada, lida, tipo }) => ({
    lancamentoId: lancamento.id,
    chave: lida.chave,
    documento: lida.documento as 'nfd' | 'nf-venda',
    tipo,
    status: statusAoLancar(tipo),
    numero: lida.numero,
    serie: lida.serie,
    emissao: new Date(lida.emissao),
    cnpjEmitente: lida.emitente.cnpj,
    fornecedorId: fornecedorPorCnpj.get(lida.fornecedor.cnpj)!.id,
    nfOrigem: lida.nfOrigem,
    fornecedorConfere: lida.fornecedorConfere,
    motivo: tipo === 'rejeicao' ? informada.motivo : (lida.motivo ?? ''),
    percentualDevolvido: lida.percentualDevolvido,
    itens: lida.itens,
    volumes: lida.volumes.quantidade,
    especie: lida.volumes.especie,
    pesoBruto: lida.pesoBruto,
    pesoLiquido: lida.pesoLiquido,
    modalidadeFrete: lida.modalidadeFrete,
    valorCentavos: Math.round(lida.valorTotal * 100),
    pallets: informada.pallets,
    observacoes: informada.observacoes,
    criadoPor: usuario.id,
  }));

  let gravadas: { id: number; chave: string | null }[];
  try {
    const ligarArquivos = dados.notas
      .filter((n) => n.fotos.length || n.comunicados.length)
      .map((n) =>
        db
          .update(arquivos)
          .set({
            notaId: sql`(select ${notas.id} from ${notas} where ${notas.chave} = ${n.chave})`,
          })
          .where(naLista(arquivos.id, [...n.fotos, ...n.comunicados])),
      );
    // Uma nota por comando: o D1 aceita no máximo 100 parâmetros por consulta.
    const inserirNotas = valores.map((v) =>
      db.insert(notas).values(v).returning({ id: notas.id, chave: notas.chave }),
    );
    const [primeira, ...demais] = inserirNotas;
    const resultados = await db.batch([
      primeira,
      ...demais,
      ...ligarArquivos,
      registrarAuditoria(db, {
        usuarioId: usuario.id,
        usuarioEmail: usuario.email,
        usuarioNome: usuario.nome,
        acao: 'lancamento.criado',
        entidade: 'lancamento',
        entidadeId: String(lancamento.id),
        depois: {
          codigo,
          notas: valores.map((v) => ({ chave: v.chave, numero: v.numero, tipo: v.tipo })),
        },
      }),
    ]);
    gravadas = (
      resultados.slice(0, inserirNotas.length) as { id: number; chave: string | null }[][]
    ).flat();
  } catch (erro) {
    // Outra pessoa lançou a mesma nota no mesmo instante (índice único da chave).
    await db.delete(lancamentos).where(eq(lancamentos.id, lancamento.id));
    if (String(erro).includes('UNIQUE')) {
      return {
        ok: false,
        status: 409,
        erro: 'Alguma nota acabou de ser lançada por outra pessoa. Leia as notas de novo.',
        duplicadas: [],
      };
    }
    throw erro;
  }
  await emitirWebhook(
    db,
    usuario,
    await eventosPorNota(
      db,
      'nfd.lancada',
      gravadas.map((g) => g.id),
      { lancamento: codigo },
    ),
  );

  const idPorChave = new Map(gravadas.map((g) => [g.chave, g.id]));
  return {
    ok: true,
    lancamentoId: lancamento.id,
    codigo,
    notas: valores.map((v) => {
      const f = fornecedorPorCnpj.get(
        preparadas.find((p) => p.lida.chave === v.chave)!.lida.fornecedor.cnpj,
      )!;
      return {
        id: idPorChave.get(v.chave)!,
        chave: v.chave,
        numero: v.numero,
        documento: v.documento,
        tipo: v.tipo,
        status: v.status,
        valorCentavos: v.valorCentavos,
        fotos: dados.notas.find((n) => n.chave === v.chave)!.fotos.length,
        fornecedor: f,
      };
    }),
  };

  function falha(erro: string, informada: { chave: string }) {
    return { ok: false, status: 422, erro, chave: informada.chave } as const;
  }

  async function prepararFornecedores(lidas: NotaLida[]) {
    const { copiaContatosPadrao } = await lerConfiguracao(db, 'fornecedores');
    const resultado = new Map<
      string,
      { id: number; razaoSocial: string; incompleto: boolean; novo: boolean }
    >();
    for (const lida of lidas) {
      const dadosXml = lida.fornecedor;
      if (resultado.has(dadosXml.cnpj)) continue;
      const fiscais = {
        razaoSocial: dadosXml.razaoSocial,
        inscricaoEstadual: dadosXml.inscricaoEstadual,
        endereco: dadosXml.endereco,
        cidade: dadosXml.cidade,
        uf: dadosXml.uf,
        codigoHavan: dadosXml.codigoHavan,
      };

      const existente = await db
        .select({
          id: fornecedores.id,
          razaoSocial: fornecedores.razaoSocial,
          codigoHavan: fornecedores.codigoHavan,
          filialId: fornecedores.filialId,
          emails: fornecedores.emails,
          dadosDoXml: fornecedores.dadosDoXml,
        })
        .from(fornecedores)
        .where(eq(fornecedores.cnpj, dadosXml.cnpj))
        .get();

      if (!existente) {
        const criado = await db
          .insert(fornecedores)
          .values({
            cnpj: dadosXml.cnpj,
            raizCnpj: raizCnpj(dadosXml.cnpj),
            ...fiscais,
            copiaContatos: copiaContatosPadrao,
            origem: 'nfd',
            criadoPorNfd: String(lida.numero),
            dadosDoXml: true,
          })
          .returning({ id: fornecedores.id })
          .get();
        await registrarAuditoria(db, {
          usuarioId: usuario.id,
          usuarioEmail: usuario.email,
          usuarioNome: usuario.nome,
          acao: 'fornecedor.criado',
          entidade: 'fornecedor',
          entidadeId: String(criado.id),
          depois: { cnpj: dadosXml.cnpj, ...fiscais, origem: 'nfd', nfd: lida.numero },
        });
        await emitirWebhook(db, usuario, [
          {
            evento: 'fornecedor.criado',
            dados: {
              id: criado.id,
              cnpj: dadosXml.cnpj,
              razaoSocial: fiscais.razaoSocial,
              origem: 'nfd',
              nfd: lida.numero,
            },
          },
        ]);
        resultado.set(dadosXml.cnpj, {
          id: criado.id,
          razaoSocial: fiscais.razaoSocial,
          incompleto: true,
          novo: true,
        });
        continue;
      }

      if (!existente.dadosDoXml) {
        // Cadastro manual: a primeira nota substitui os dados digitados (requisitos §6.3).
        await db
          .update(fornecedores)
          .set({ ...fiscais, dadosDoXml: true, atualizadoEm: new Date() })
          .where(eq(fornecedores.id, existente.id));
        await registrarAuditoria(db, {
          usuarioId: usuario.id,
          usuarioEmail: usuario.email,
          usuarioNome: usuario.nome,
          acao: 'fornecedor.dados-do-xml',
          entidade: 'fornecedor',
          entidadeId: String(existente.id),
          antes: { razaoSocial: existente.razaoSocial, codigoHavan: existente.codigoHavan },
          depois: { ...fiscais, nfd: lida.numero },
        });
      } else if (!existente.codigoHavan && fiscais.codigoHavan) {
        await db
          .update(fornecedores)
          .set({ codigoHavan: fiscais.codigoHavan, atualizadoEm: new Date() })
          .where(eq(fornecedores.id, existente.id));
      }
      resultado.set(dadosXml.cnpj, {
        id: existente.id,
        razaoSocial: existente.dadosDoXml ? existente.razaoSocial : fiscais.razaoSocial,
        incompleto: cadastroIncompleto(existente),
        novo: false,
      });
    }
    return resultado;
  }
}

/**
 * Confere as fotos e os comunicados de cada nota: enviados por este usuário, ainda sem nota e
 * da categoria certa. Devolve o problema (com a nota) ou null.
 */
export async function conferirArquivosEnviados<
  N extends { fotos: number[]; comunicados: number[] },
>(db: Db, usuarioId: number, notasInformadas: N[]): Promise<{ erro: string; nota: N } | null> {
  const ids = notasInformadas.flatMap((n) => [...n.fotos, ...n.comunicados]);
  if (!ids.length) return null;
  if (new Set(ids).size !== ids.length) {
    return { erro: 'O mesmo arquivo aparece em duas notas.', nota: notasInformadas[0] };
  }
  const enviados = await db
    .select({ id: arquivos.id, categoria: arquivos.categoria })
    .from(arquivos)
    .where(
      and(naLista(arquivos.id, ids), eq(arquivos.enviadoPor, usuarioId), isNull(arquivos.notaId)),
    )
    .all();
  const categoria = new Map(enviados.map((a) => [a.id, a.categoria]));
  const errada = notasInformadas.find(
    (n) =>
      !n.fotos.every((id) => categoria.get(id) === 'foto') ||
      !n.comunicados.every((id) => categoria.get(id) === 'comunicado'),
  );
  return errada
    ? {
        erro: 'Uma foto ou um arquivo do comunicado não foi encontrado. Tire-o e envie de novo.',
        nota: errada,
      }
    : null;
}

/** Início do dia de hoje no fuso de Brasília, em milissegundos. */
export function inicioDoDia(agora = Date.now(), fuso = 'America/Sao_Paulo'): number {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: fuso,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(new Date(agora))
      .map((p) => [p.type, Number(p.value)]),
  );
  const local = Date.UTC(
    partes.year,
    partes.month - 1,
    partes.day,
    partes.hour,
    partes.minute,
    partes.second,
  );
  const deslocamento = local - Math.floor(agora / 1000) * 1000;
  return Date.UTC(partes.year, partes.month - 1, partes.day) - deslocamento;
}

/** Início do mês atual no fuso de Brasília, em milissegundos. */
export function inicioDoMes(agora = Date.now()): number {
  const dia = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', day: 'numeric' }).format(
      agora,
    ),
  );
  return inicioDoDia(agora) - (dia - 1) * 86_400_000;
}

/** Notas lançadas hoje, as mais recentes primeiro (tela inicial do lançamento). */
export async function notasLancadasHoje(db: Db, agora = Date.now()) {
  const linhas = await db
    .select({
      id: notas.id,
      numero: notas.numero,
      documento: notas.documento,
      tipo: notas.tipo,
      status: notas.status,
      valorCentavos: notas.valorCentavos,
      fornecedor: fornecedores.razaoSocial,
      criadoEm: notas.criadoEm,
      nome: usuarios.nome,
      email: usuarios.email,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .innerJoin(usuarios, eq(usuarios.id, notas.criadoPor))
    .where(and(gte(notas.criadoEm, new Date(inicioDoDia(agora))), isNull(notas.excluidoEm)))
    .orderBy(desc(notas.criadoEm), desc(notas.id))
    .limit(50)
    .all();
  return linhas.map(({ nome, email, criadoEm, ...linha }) => ({
    ...linha,
    lancadaEm: criadoEm.getTime(),
    por: nome || email,
  }));
}

/** Motivos de rejeição já usados, para sugerir e agrupar textos iguais (requisitos §3). */
export async function motivosDeRejeicao(db: Db) {
  return db
    .select({ motivo: notas.motivo, notas: sql<number>`count(*)` })
    .from(notas)
    .where(
      sql`${notas.tipo} = 'rejeicao' and ${notas.motivo} <> '' and ${notas.excluidoEm} is null`,
    )
    .groupBy(notas.motivo)
    .orderBy(desc(sql`count(*)`), notas.motivo)
    .limit(50)
    .all();
}
