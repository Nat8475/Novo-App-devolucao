import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { codigoTransferencia } from '@/shared/transferencias';
import type { DocumentoEmpresa } from '@/shared/empresas-emissoras';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  conferencias,
  empresasEmissoras,
  filiais,
  fornecedores,
  notas,
  transferencias,
  transferenciasNotas,
  vendas,
} from '../db/schema';

/**
 * Dados dos documentos impressos (requisitos §12). Só o que não está na lixeira
 * (`excluido_em is null`). A página `/imprimir/:documento` monta o documento com isto.
 */

export type EmpresaDocumento = {
  razaoSocial: string;
  cnpj: string;
  inscricaoEstadual: string;
  endereco: string;
  cidade: string;
  uf: string;
  telefone: string;
  email: string;
};

/** Empresa do timbrado, do carimbo e do "local e data" de um documento (requisitos §6.7). */
export async function empresasDoDocumento(db: Db, documento: DocumentoEmpresa) {
  const uso = (await lerConfiguracao(db, 'documentosEmpresas'))[documento];
  const ids = [uso.timbrado, uso.carimbo, uso.local].filter((id): id is number => id != null);
  const lista = ids.length
    ? await db
        .select({
          id: empresasEmissoras.id,
          razaoSocial: empresasEmissoras.razaoSocial,
          cnpj: empresasEmissoras.cnpj,
          inscricaoEstadual: empresasEmissoras.inscricaoEstadual,
          endereco: empresasEmissoras.endereco,
          cidade: empresasEmissoras.cidade,
          uf: empresasEmissoras.uf,
          telefone: empresasEmissoras.telefone,
          email: empresasEmissoras.email,
        })
        .from(empresasEmissoras)
        .where(inArray(empresasEmissoras.id, ids))
    : [];
  const achar = (id: number | null): EmpresaDocumento | null => {
    const empresa = lista.find((e) => e.id === id);
    if (!empresa) return null;
    const { id: _id, ...dados } = empresa;
    return dados;
  };
  return { timbrado: achar(uso.timbrado), carimbo: achar(uso.carimbo), local: achar(uso.local) };
}

const colunasNota = {
  id: notas.id,
  numero: notas.numero,
  documento: notas.documento,
  tipo: notas.tipo,
  status: notas.status,
  chave: notas.chave,
  nfOrigem: notas.nfOrigem,
  volumes: notas.volumes,
  pallets: notas.pallets,
  pesoBruto: notas.pesoBruto,
  valorCentavos: notas.valorCentavos,
  vendaId: notas.vendaId,
  saidaEm: notas.saidaEm,
  criadoEm: notas.criadoEm,
  fornecedorId: notas.fornecedorId,
  fornecedor: fornecedores.razaoSocial,
  cnpjFornecedor: fornecedores.cnpj,
  filialCodigo: filiais.codigo,
  filialNome: filiais.nome,
};

async function selecionarNotas(db: Db, condicao: ReturnType<typeof eq>) {
  const linhas = await db
    .select(colunasNota)
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .leftJoin(filiais, eq(filiais.id, fornecedores.filialId))
    .where(and(condicao, isNull(notas.excluidoEm)))
    .orderBy(asc(notas.numero));
  return linhas.map(({ nfOrigem, criadoEm, saidaEm, filialCodigo, filialNome, ...nota }) => ({
    ...nota,
    nfOrigem: nfOrigem?.numero ?? null,
    entradaEm: criadoEm.getTime(),
    saidaEm: saidaEm?.getTime() ?? null,
    /** Filial que atende o fornecedor (destino da devolução). */
    filialDestino: filialCodigo ? `${filialCodigo} · ${filialNome}` : null,
  }));
}

export type NotaDoDocumento = Awaited<ReturnType<typeof selecionarNotas>>[number];

/** Notas pedidas (as que estão na lixeira ficam de fora), por número. */
export function notasPorId(db: Db, ids: number[]) {
  return selecionarNotas(db, inArray(notas.id, ids));
}

const colunasTransferencia = {
  id: transferencias.id,
  status: transferencias.status,
  agendadaPara: transferencias.agendadaPara,
  tipoFrete: transferencias.tipoFrete,
  freteCentavos: transferencias.freteCentavos,
  transportadora: transferencias.transportadora,
  pedido: transferencias.pedido,
  motorista: transferencias.motorista,
  frota: transferencias.frota,
  pallets: transferencias.pallets,
  observacoes: transferencias.observacoes,
  fornecedor: fornecedores.razaoSocial,
  cnpjFornecedor: fornecedores.cnpj,
  filialCodigo: filiais.codigo,
  filialNome: filiais.nome,
};

/** Transferências pedidas (fora da lixeira), com as notas de cada uma. */
export async function transferenciasPorId(db: Db, ids: number[]) {
  const lista = await db
    .select(colunasTransferencia)
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
    .where(and(inArray(transferencias.id, ids), isNull(transferencias.excluidoEm)))
    .orderBy(asc(transferencias.agendadaPara), asc(transferencias.id));
  if (!lista.length) return [];
  const ligacoes = await db
    .select({
      transferenciaId: transferenciasNotas.transferenciaId,
      notaId: transferenciasNotas.notaId,
    })
    .from(transferenciasNotas)
    .where(
      inArray(
        transferenciasNotas.transferenciaId,
        lista.map((t) => t.id),
      ),
    );
  const todas = await notasPorId(db, [...new Set(ligacoes.map((l) => l.notaId))]);
  return lista.map(({ agendadaPara, filialCodigo, filialNome, ...t }) => {
    const ids = new Set(ligacoes.filter((l) => l.transferenciaId === t.id).map((l) => l.notaId));
    return {
      ...t,
      codigo: codigoTransferencia(t.id),
      agendadaPara: agendadaPara.getTime(),
      filial: filialCodigo ? `${filialCodigo} · ${filialNome}` : null,
      notas: todas.filter((n) => ids.has(n.id)),
    };
  });
}

/** Última conferência da transferência (só o resumo: concluída e se teve divergência). */
export async function conferenciaDaTransferencia(db: Db, transferenciaId: number) {
  const conferencia = await db
    .select({
      status: conferencias.status,
      divergente: conferencias.divergente,
      concluidaEm: conferencias.concluidaEm,
    })
    .from(conferencias)
    .where(eq(conferencias.transferenciaId, transferenciaId))
    .orderBy(desc(conferencias.iniciadaEm), desc(conferencias.id))
    .get();
  return conferencia
    ? {
        status: conferencia.status,
        divergente: conferencia.divergente,
        concluidaEm: conferencia.concluidaEm?.getTime() ?? null,
      }
    : null;
}

/** Venda com as notas dela (fora da lixeira). */
export async function vendaPorId(db: Db, id: number) {
  const venda = await db
    .select({
      id: vendas.id,
      motivo: vendas.motivo,
      valorCentavos: vendas.valorCentavos,
      data: vendas.data,
      numeroDocumento: vendas.numeroDocumento,
      observacoes: vendas.observacoes,
    })
    .from(vendas)
    .where(eq(vendas.id, id))
    .get();
  if (!venda) return null;
  return {
    ...venda,
    data: venda.data.getTime(),
    notas: await selecionarNotas(db, eq(notas.vendaId, id)),
  };
}
