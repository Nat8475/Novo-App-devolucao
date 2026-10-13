import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { formatarMoeda, formatarNumeroNota, formatarPeso } from '@/shared/formatacao';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import { lerXmlNota, type NotaLida } from '@/shared/nfe/ler-xml';
import { registrarAuditoria } from '../db/auditoria';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { fornecedores, notas, xmlsNotas } from '../db/schema';
import { lerNotaPorChave } from './leitura-notas';
import type { ClienteMeuDanfe } from './meu-danfe';
import { MENSAGEM_XML_APAGADO, xmlPassouDoPrazo } from './tarefas-retencao-xmls';

/** Campos que o usuário escolhe atualizar com o XML (rodada 3a, tela 6). */
export const CAMPOS_COMPLETAR = [
  'valor',
  'pesoBruto',
  'volumes',
  'itens',
  'motivo',
  'tipo',
  'nfOrigem',
  'emissao',
] as const;

export type CampoCompletar = (typeof CAMPOS_COMPLETAR)[number];

export const completarSchema = z.object({
  /** Vazio = "Manter o digitado". */
  campos: z.array(z.enum(CAMPOS_COMPLETAR)).max(CAMPOS_COMPLETAR.length),
});

const ROTULOS: Record<CampoCompletar, string> = {
  valor: 'Valor total',
  pesoBruto: 'Peso bruto',
  volumes: 'Volumes',
  itens: 'Itens',
  motivo: 'Motivo',
  tipo: 'Tipo',
  nfOrigem: 'NF de origem',
  emissao: 'Emissão',
};

type Nota = typeof notas.$inferSelect;

const dataBr = (data: Date) => data.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const contarItens = (n: number) => (n ? `${n} ${n === 1 ? 'item' : 'itens'}` : 'não detalhados');

/** Valor digitado e valor do XML de cada campo, já prontos para a tela. */
function comparar(nota: Nota, xml: NotaLida) {
  const itensXml = xml.itens.map((i) => [i.descricao, i.quantidade, i.valor]);
  const itensNota = nota.itens.map((i) => [i.descricao, i.quantidade, i.valor]);
  const emissaoXml = new Date(xml.emissao);
  const campos: Record<CampoCompletar, { igual: boolean; digitado: string; noXml: string }> = {
    valor: {
      igual: nota.valorCentavos === Math.round(xml.valorTotal * 100),
      digitado: formatarMoeda(nota.valorCentavos),
      noXml: formatarMoeda(Math.round(xml.valorTotal * 100)),
    },
    pesoBruto: {
      igual: nota.pesoBruto.toFixed(1) === xml.pesoBruto.toFixed(1),
      digitado: formatarPeso(nota.pesoBruto),
      noXml: formatarPeso(xml.pesoBruto),
    },
    volumes: {
      igual: nota.volumes === xml.volumes.quantidade,
      digitado: String(nota.volumes),
      noXml: `${xml.volumes.quantidade} ${xml.volumes.especie.toLowerCase()}`.trim(),
    },
    itens: {
      igual: JSON.stringify(itensNota) === JSON.stringify(itensXml),
      digitado: contarItens(nota.itens.length),
      noXml: contarItens(xml.itens.length),
    },
    // Na rejeição o motivo não vem no XML: fica o digitado do papel.
    motivo: {
      igual: nota.tipo === 'rejeicao' || nota.motivo.trim() === (xml.motivo ?? '').trim(),
      digitado: nota.motivo || '—',
      noXml: xml.motivo || '—',
    },
    tipo: {
      igual: !xml.tipo || xml.tipo === nota.tipo,
      digitado: ROTULOS_TIPO_NOTA[nota.tipo],
      noXml: xml.tipo ? ROTULOS_TIPO_NOTA[xml.tipo] : '—',
    },
    nfOrigem: {
      igual: (nota.nfOrigem?.numero ?? null) === (xml.nfOrigem?.numero ?? null),
      digitado: nota.nfOrigem ? formatarNumeroNota(nota.nfOrigem.numero) : '—',
      noXml: xml.nfOrigem ? formatarNumeroNota(xml.nfOrigem.numero) : '—',
    },
    emissao: {
      igual: dataBr(nota.emissao) === dataBr(emissaoXml),
      digitado: dataBr(nota.emissao),
      noXml: dataBr(emissaoXml),
    },
  };
  return campos;
}

async function buscarNota(db: Db, id: number) {
  return db.select().from(notas).where(eq(notas.id, id)).get();
}

/**
 * Busca o XML da nota lançada à mão (pela chave: banco → Meu DANFE) e mostra as diferenças
 * com o que foi digitado (requisitos §7.1).
 */
export async function compararComXml(
  db: Db,
  cliente: ClienteMeuDanfe,
  id: number,
  usuarioId: number,
) {
  const nota = await buscarNota(db, id);
  if (!nota) return { situacao: 'nao-encontrada-nota' as const };
  if (!nota.manual || !nota.chave || nota.xmlConferidoEm) {
    return {
      situacao: 'nao-se-aplica' as const,
      mensagem: 'Esta nota não está esperando o XML.',
    };
  }
  // Passado o prazo de guarda, o XML não volta a ser buscado (requisitos §19.4).
  if (await xmlPassouDoPrazo(db, id)) {
    return { situacao: 'nao-se-aplica' as const, mensagem: MENSAGEM_XML_APAGADO };
  }

  const leitura = await lerNotaPorChave(db, cliente, nota.chave, usuarioId);
  if (leitura.situacao === 'erro') return { situacao: 'erro' as const, mensagem: leitura.mensagem };
  if (leitura.situacao !== 'lida')
    return { situacao: leitura.situacao, mensagem: leitura.mensagem };

  const xml = leitura.nota;
  const fornecedor = await db
    .select({ cnpj: fornecedores.cnpj })
    .from(fornecedores)
    .where(eq(fornecedores.id, nota.fornecedorId))
    .get();
  const campos = comparar(nota, xml);
  return {
    situacao: 'encontrado' as const,
    numero: nota.numero,
    documento: nota.documento,
    diferencas: CAMPOS_COMPLETAR.filter((c) => !campos[c].igual).map((campo) => ({
      campo,
      rotulo: ROTULOS[campo],
      digitado: campos[campo].digitado,
      noXml: campos[campo].noXml,
    })),
    iguais: CAMPOS_COMPLETAR.filter((c) => campos[c].igual).map((c) => ROTULOS[c]),
    /** O fornecedor do XML é outro: não se troca por aqui, só avisa. */
    fornecedorDiferente:
      fornecedor && fornecedor.cnpj !== xml.fornecedor.cnpj ? xml.fornecedor.razaoSocial : null,
  };
}

/**
 * Atualiza os campos escolhidos com o XML e marca a nota como conferida, para não perguntar de
 * novo. Também completa o que o lançamento manual não tem (% devolvido, peso líquido, frete).
 */
export async function completarComXml(
  db: Db,
  id: number,
  campos: CampoCompletar[],
  usuario: { id: number; email: string; nome: string },
) {
  const nota = await buscarNota(db, id);
  if (!nota) return { ok: false as const, status: 404 as const, erro: 'Nota não encontrada.' };
  if (!nota.manual || !nota.chave || nota.xmlConferidoEm) {
    return {
      ok: false as const,
      status: 409 as const,
      erro: 'Esta nota não está esperando o XML.',
    };
  }
  const guardado = await db
    .select({ xml: xmlsNotas.xml })
    .from(xmlsNotas)
    .where(eq(xmlsNotas.chave, nota.chave))
    .get();
  if (!guardado) {
    return {
      ok: false as const,
      status: 409 as const,
      erro: (await xmlPassouDoPrazo(db, id))
        ? MENSAGEM_XML_APAGADO
        : 'O XML desta nota ainda não foi encontrado. Abra a nota e tente de novo.',
    };
  }
  const xml = lerXmlNota(guardado.xml, await lerConfiguracao(db, 'classificacaoNotas'));
  const comparacao = comparar(nota, xml);
  const escolhidos = new Set(campos.filter((c) => !comparacao[c].igual));

  const mudancas: Partial<typeof notas.$inferInsert> = {
    xmlConferidoEm: new Date(),
    atualizadoEm: new Date(),
    // O que o manual não tem vem do XML sempre.
    percentualDevolvido: nota.percentualDevolvido ?? xml.percentualDevolvido,
    pesoLiquido: nota.pesoLiquido || xml.pesoLiquido,
    modalidadeFrete: nota.modalidadeFrete || xml.modalidadeFrete,
    fornecedorConfere: xml.fornecedorConfere,
  };
  if (escolhidos.has('valor')) mudancas.valorCentavos = Math.round(xml.valorTotal * 100);
  if (escolhidos.has('pesoBruto')) mudancas.pesoBruto = xml.pesoBruto;
  if (escolhidos.has('volumes') || comparacao.volumes.igual) {
    mudancas.volumes = xml.volumes.quantidade;
    mudancas.especie = xml.volumes.especie;
  }
  if (escolhidos.has('itens')) mudancas.itens = xml.itens;
  if (escolhidos.has('motivo')) mudancas.motivo = xml.motivo ?? '';
  if (escolhidos.has('tipo') && xml.tipo) mudancas.tipo = xml.tipo;
  if (escolhidos.has('nfOrigem') || comparacao.nfOrigem.igual) mudancas.nfOrigem = xml.nfOrigem;
  if (escolhidos.has('emissao')) mudancas.emissao = new Date(xml.emissao);

  const lista = [...escolhidos];
  await db.batch([
    db.update(notas).set(mudancas).where(eq(notas.id, id)),
    registrarAuditoria(db, {
      usuarioId: usuario.id,
      usuarioEmail: usuario.email,
      usuarioNome: usuario.nome,
      acao: 'nota.completada',
      entidade: 'nota',
      entidadeId: String(id),
      antes: Object.fromEntries(lista.map((c) => [c, comparacao[c].digitado])),
      depois: {
        campos: lista,
        detalhe: lista.length
          ? `com o XML: ${lista.map((c) => ROTULOS[c].toLowerCase()).join(', ')}`
          : 'XML conferido, mantido o digitado',
      },
    }),
  ]);
  return { ok: true as const, atualizados: lista };
}
