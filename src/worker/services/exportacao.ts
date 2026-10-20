import { and, asc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import { formatarCnpj } from '@/shared/cnpj';
import {
  CAMPOS_EXPORTACAO,
  ehCampoFixo,
  idCampoPersonalizado,
  MAXIMO_LINHAS_EXPORTACAO,
  type CampoFixo,
  type LinhaExportacao,
} from '@/shared/exportacao';
import { formatarData } from '@/shared/formatacao';
import { filtrosNotasSchema } from '@/shared/lista-notas';
import { ROTULOS_STATUS_NOTA } from '@/shared/notas';
import { codigoTransferencia } from '@/shared/transferencias';
import type { CelulaXlsx } from '@/shared/xlsx';
import type { Db } from '../db/cliente';
import {
  camposPersonalizados,
  comerciais,
  filiais,
  fornecedores,
  fornecedoresComerciais,
  notas,
  transferencias,
  transferenciasNotas,
  vendas,
} from '../db/schema';
import { condicaoDaListaDeNotas } from './notas';

/**
 * Linhas da exportação da lista de notas (requisitos §12; rodada 4, tela 6): as notas dos filtros
 * da lista, com os campos escolhidos, uma linha por nota ou por item.
 */

const FUSO = 'America/Sao_Paulo';
/** O D1 aceita até 100 parâmetros por comando. */
const BLOCO = 90;

const data = (d: Date | null | undefined) => (d ? formatarData(d, { timeZone: FUSO }) : null);

async function emBlocos<T>(ids: number[], buscar: (bloco: number[]) => Promise<T[]>) {
  const saida: T[] = [];
  for (let i = 0; i < ids.length; i += BLOCO)
    saida.push(...(await buscar(ids.slice(i, i + BLOCO))));
  return saida;
}

export type TabelaExportada = {
  colunas: { rotulo: string; formato?: 'moeda' | 'numero' }[];
  linhas: CelulaXlsx[][];
  notas: number;
};

export async function montarExportacao(
  db: Db,
  pedido: { filtros: Record<string, string>; campos: string[]; linhaPor: LinhaExportacao },
  agora = Date.now(),
): Promise<TabelaExportada | { erro: string }> {
  const filtros = filtrosNotasSchema.parse(pedido.filtros);
  const { onde, dias } = await condicaoDaListaDeNotas(db, filtros, agora);

  // Campos personalizados: só as definições ativas de nota; os outros saem da lista.
  const idsPersonalizados = pedido.campos
    .map(idCampoPersonalizado)
    .filter((id): id is number => id != null);
  const definicoes = idsPersonalizados.length
    ? await db
        .select({ id: camposPersonalizados.id, nome: camposPersonalizados.nome })
        .from(camposPersonalizados)
        .where(
          and(
            inArray(camposPersonalizados.id, idsPersonalizados),
            eq(camposPersonalizados.entidade, 'nota'),
            eq(camposPersonalizados.ativo, true),
          ),
        )
    : [];
  const campos = pedido.campos.filter(
    (c) => ehCampoFixo(c) || definicoes.some((d) => d.id === idCampoPersonalizado(c)),
  );
  if (!campos.length) return { erro: 'Os campos escolhidos não existem mais. Escolha outros.' };

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(onde);
  if (total > MAXIMO_LINHAS_EXPORTACAO) {
    return {
      erro: `A lista tem ${total.toLocaleString('pt-BR')} notas; exporte até ${MAXIMO_LINHAS_EXPORTACAO.toLocaleString('pt-BR')} de uma vez. Use os filtros para dividir.`,
    };
  }

  const lista = await db
    .select({
      id: notas.id,
      numero: notas.numero,
      tipo: notas.tipo,
      status: notas.status,
      chave: notas.chave,
      nfOrigem: sql<number | null>`json_extract(${notas.nfOrigem}, '$.numero')`,
      percentualDevolvido: notas.percentualDevolvido,
      motivo: notas.motivo,
      criadoEm: notas.criadoEm,
      itens: notas.itens,
      volumes: notas.volumes,
      pallets: notas.pallets,
      pesoBruto: notas.pesoBruto,
      valorCentavos: notas.valorCentavos,
      vendaId: notas.vendaId,
      valores: notas.camposPersonalizados,
      fornecedorId: fornecedores.id,
      razaoSocial: fornecedores.razaoSocial,
      cnpj: fornecedores.cnpj,
      codigoHavan: fornecedores.codigoHavan,
      filial: filiais.codigo,
      dias,
    })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
    .where(onde)
    .orderBy(asc(notas.criadoEm), asc(notas.id));

  const usa = (...c: CampoFixo[]) => c.some((x) => campos.includes(x));
  const idsNotas = lista.map((n) => n.id);

  const comerciaisPorFornecedor = new Map<number, string[]>();
  if (usa('comerciais')) {
    const ids = [...new Set(lista.map((n) => n.fornecedorId))];
    for (const c of await emBlocos(ids, (b) =>
      db
        .select({ fornecedorId: fornecedoresComerciais.fornecedorId, nome: comerciais.nome })
        .from(fornecedoresComerciais)
        .innerJoin(comerciais, eq(comerciais.id, fornecedoresComerciais.comercialId))
        .where(inArray(fornecedoresComerciais.fornecedorId, b)),
    )) {
      comerciaisPorFornecedor.set(c.fornecedorId, [
        ...(comerciaisPorFornecedor.get(c.fornecedorId) ?? []),
        c.nome,
      ]);
    }
  }

  // A transferência mais recente (não cancelada) de cada nota.
  type Tr = typeof transferencias.$inferSelect;
  const transferenciaDaNota = new Map<number, Tr>();
  if (usa('transferencia', 'frete', 'valorFrete', 'motoristaFrota', 'dataEntrega')) {
    for (const t of await emBlocos(idsNotas, (b) =>
      db
        .select({ notaId: transferenciasNotas.notaId, t: transferencias })
        .from(transferenciasNotas)
        .innerJoin(transferencias, eq(transferencias.id, transferenciasNotas.transferenciaId))
        .where(
          and(
            inArray(transferenciasNotas.notaId, b),
            ne(transferencias.status, 'cancelada'),
            isNull(transferencias.excluidoEm),
          ),
        )
        .orderBy(asc(transferencias.id)),
    )) {
      transferenciaDaNota.set(t.notaId, t.t);
    }
  }

  const vendaPorId = new Map<number, typeof vendas.$inferSelect>();
  if (usa('vendaMotivo', 'vendaValor', 'vendaDocumento')) {
    const ids = [...new Set(lista.map((n) => n.vendaId).filter((v): v is number => v != null))];
    for (const v of await emBlocos(ids, (b) =>
      db.select().from(vendas).where(inArray(vendas.id, b)),
    )) {
      vendaPorId.set(v.id, v);
    }
  }

  type Nota = (typeof lista)[number];
  type Item = Nota['itens'][number];
  const valorFixo = (campo: CampoFixo, n: Nota, item: Item | null): CelulaXlsx => {
    const t = transferenciaDaNota.get(n.id);
    const v = n.vendaId != null ? vendaPorId.get(n.vendaId) : undefined;
    switch (campo) {
      case 'nfd':
        return n.numero;
      case 'tipo':
        return ROTULOS_TIPO_NOTA[n.tipo];
      case 'status':
        return ROTULOS_STATUS_NOTA[n.status];
      case 'chave':
        return n.chave;
      case 'nfOrigem':
        return n.nfOrigem;
      case 'percentualDevolvido':
        return n.percentualDevolvido;
      case 'motivo':
        return n.motivo;
      case 'entrada':
        return data(n.criadoEm);
      case 'razaoSocial':
        return n.razaoSocial;
      case 'cnpj':
        return formatarCnpj(n.cnpj);
      case 'codigoHavan':
        return n.codigoHavan;
      case 'filial':
        return n.filial;
      case 'comerciais':
        return (comerciaisPorFornecedor.get(n.fornecedorId) ?? []).join(', ');
      case 'valor':
        return n.valorCentavos / 100;
      case 'pecas':
        return n.itens.reduce((s, i) => s + i.quantidade, 0);
      case 'volumes':
        return n.volumes;
      case 'pallets':
        return n.pallets;
      case 'pesoBruto':
        return n.pesoBruto;
      case 'dias':
        return Number(n.dias);
      case 'itemCodigo':
        return item ? [item.codigo, item.variacao].filter(Boolean).join(' ') : null;
      case 'itemDescricao':
        return item?.descricao ?? null;
      case 'itemQuantidade':
        return item?.quantidade ?? null;
      case 'itemValor':
        return item?.valor ?? null;
      case 'transferencia':
        return t ? codigoTransferencia(t.id) : null;
      case 'frete':
        return t?.tipoFrete ?? null;
      case 'valorFrete':
        return t?.freteCentavos != null ? t.freteCentavos / 100 : null;
      case 'motoristaFrota':
        return t ? [t.motorista, t.frota.join(', ')].filter(Boolean).join(' · ') : null;
      case 'dataEntrega':
        return data(t?.entregueEm);
      case 'vendaMotivo':
        return v?.motivo ?? null;
      case 'vendaValor':
        return v ? v.valorCentavos / 100 : null;
      case 'vendaDocumento':
        return v?.numeroDocumento ?? null;
    }
  };

  const valor = (campo: string, n: Nota, item: Item | null): CelulaXlsx => {
    if (ehCampoFixo(campo)) return valorFixo(campo, n, item);
    const v = n.valores[String(idCampoPersonalizado(campo))];
    if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
    return v ?? null;
  };

  const linhas: CelulaXlsx[][] = [];
  for (const n of lista) {
    const itens: (Item | null)[] = pedido.linhaPor === 'item' && n.itens.length ? n.itens : [null];
    for (const item of itens) linhas.push(campos.map((c) => valor(c, n, item)));
  }

  return {
    colunas: campos.map((c) =>
      ehCampoFixo(c)
        ? { rotulo: CAMPOS_EXPORTACAO[c].rotulo, formato: CAMPOS_EXPORTACAO[c].formato }
        : { rotulo: definicoes.find((d) => d.id === idCampoPersonalizado(c))!.nome },
    ),
    linhas,
    notas: lista.length,
  };
}
