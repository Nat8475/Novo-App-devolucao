import { XMLParser } from 'fast-xml-parser';
import type { TipoNota } from '../alertas';
import type { Configuracao } from '../configuracoes';
import { normalizarChave, partesDaChave, validarChave } from './chave-acesso';

/** Que documento é o XML (requisitos §3.1). */
export type DocumentoNota = 'nfd' | 'nf-venda' | 'desconhecido';

export type ItemNota = {
  codigo: string;
  descricao: string;
  /** Variação do produto (infAdProd), ex.: "PRETO/BRANCO P". */
  variacao: string;
  quantidade: number;
  unidade: string;
  valor: number;
};

/** Dados extraídos automaticamente da nota (requisitos §3.2). */
export type NotaLida = {
  chave: string;
  numero: number;
  serie: number;
  /** Data e hora de emissão, como vem no XML (ISO com fuso). */
  emissao: string;
  naturezaOperacao: string;
  finalidade: string;
  documento: DocumentoNota;
  /** null = os padrões não reconheceram; o usuário escolhe. */
  tipo: TipoNota | null;
  emitente: { cnpj: string; nome: string };
  fornecedor: {
    cnpj: string;
    razaoSocial: string;
    inscricaoEstadual: string;
    endereco: string;
    cidade: string;
    uf: string;
    /** Código do fornecedor na Havan (do texto das informações complementares). */
    codigoHavan: string;
  };
  /** NF de venda original (na NFD, a referenciada; na rejeição, a própria nota). */
  nfOrigem: { chave: string; numero: number; serie: number; cnpjEmitente: string } | null;
  /** O CNPJ dentro da chave da NF de origem bate com o fornecedor? */
  fornecedorConfere: boolean;
  /** Motivo escrito pela Havan no XML (rejeição: digitado do papel, fora do XML). */
  motivo: string | null;
  /** % devolvido da NF original (só informativo). */
  percentualDevolvido: number | null;
  itens: ItemNota[];
  volumes: { quantidade: number; especie: string };
  pesoBruto: number;
  pesoLiquido: number;
  modalidadeFrete: string;
  valorTotal: number;
  informacoesComplementares: string;
};

export class ErroLeituraXml extends Error {}

type No = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  removeNSPrefix: true,
  // Mantém tudo como texto: códigos com zeros à esquerda não viram número.
  parseTagValue: false,
  parseAttributeValue: false,
  isArray: (nome) => ['det', 'vol', 'NFref'].includes(nome),
});

/** Sem acentos e em minúsculas, para comparar textos. */
export function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Lê o XML da NF-e (com ou sem o `nfeProc` do Meu DANFE), extrai os dados e classifica
 * o tipo (requisitos §3). Lança `ErroLeituraXml` com mensagem pronta para a tela.
 */
export function lerXmlNota(xml: string, regras: Configuracao<'classificacaoNotas'>): NotaLida {
  let raiz: No;
  // NF-e não tem DOCTYPE; recusá-lo evita entidades que se multiplicam ao ler (XML bomb).
  if (/<!DOCTYPE/i.test(xml)) throw new ErroLeituraXml('O arquivo não é um XML de NF-e válido.');
  try {
    raiz = parser.parse(xml) as No;
  } catch {
    throw new ErroLeituraXml('O arquivo não é um XML válido.');
  }

  const proc = (raiz.nfeProc as No | undefined) ?? raiz;
  const infNFe = no(no(proc.NFe).infNFe);
  if (!Object.keys(infNFe).length) {
    throw new ErroLeituraXml('O XML não é de uma NF-e (falta o bloco infNFe).');
  }

  const chave = normalizarChave(texto(no(no(proc.protNFe).infProt).chNFe) || texto(infNFe['@Id']));
  if (!validarChave(chave)) {
    throw new ErroLeituraXml('A chave de acesso do XML é inválida.');
  }

  const ide = no(infNFe.ide);
  const emit = no(infNFe.emit);
  const dest = no(infNFe.dest);
  const transp = no(infNFe.transp);
  const vol = no(lista(transp.vol)[0]);
  const infCpl = texto(no(infNFe.infAdic).infCpl);
  const finalidade = texto(ide.finNFe);

  const ehHavan = (cnpj: string) => cnpj.startsWith(regras.raizCnpjHavan);
  const cnpjEmit = texto(emit.CNPJ);
  const cnpjDest = texto(dest.CNPJ);

  let documento: DocumentoNota = 'desconhecido';
  let tipo: TipoNota | null = null;
  if (finalidade === '4' && ehHavan(cnpjEmit)) {
    documento = 'nfd';
    tipo = classificarNfd(infCpl, regras);
  } else if (finalidade === '1' && ehHavan(cnpjDest) && !ehHavan(cnpjEmit)) {
    documento = 'nf-venda';
    tipo = 'rejeicao';
  }

  // Na NFD o fornecedor é o destinatário; na NF de venda rejeitada, o emitente.
  const pessoa = documento === 'nf-venda' ? emit : dest;
  const endereco = no(pessoa.enderDest ?? pessoa.enderEmit);

  const refNFe = texto(no(lista(ide.NFref)[0]).refNFe);
  const chaveOrigem = documento === 'nf-venda' ? chave : refNFe;
  const nfOrigem =
    chaveOrigem && validarChave(chaveOrigem)
      ? (() => {
          const partes = partesDaChave(chaveOrigem);
          return {
            chave: chaveOrigem,
            numero: partes.numero,
            serie: partes.serie,
            cnpjEmitente: partes.cnpjEmitente,
          };
        })()
      : null;

  const fornecedorCnpj = texto(pessoa.CNPJ);
  const itens = lista(infNFe.det).map((d) => {
    const det = no(d);
    const prod = no(det.prod);
    return {
      codigo: texto(prod.cProd),
      descricao: texto(prod.xProd),
      variacao: texto(det.infAdProd),
      quantidade: numero(prod.qCom),
      unidade: texto(prod.uCom),
      valor: numero(prod.vProd),
    };
  });
  const pDevol = lista(infNFe.det)
    .map((d) => texto(no(no(d).impostoDevol).pDevol))
    .find(Boolean);

  return {
    chave,
    numero: Number(texto(ide.nNF)),
    serie: Number(texto(ide.serie)),
    emissao: texto(ide.dhEmi) || texto(ide.dEmi),
    naturezaOperacao: texto(ide.natOp),
    finalidade,
    documento,
    tipo,
    emitente: { cnpj: cnpjEmit, nome: texto(emit.xNome) },
    fornecedor: {
      cnpj: fornecedorCnpj,
      razaoSocial: texto(pessoa.xNome),
      inscricaoEstadual: texto(pessoa.IE),
      endereco: [
        [texto(endereco.xLgr), texto(endereco.nro)].filter(Boolean).join(', '),
        texto(endereco.xBairro),
      ]
        .filter(Boolean)
        .join(' · '),
      cidade: texto(endereco.xMun),
      uf: texto(endereco.UF),
      codigoHavan: documento === 'nfd' ? extrairCodigoHavan(infCpl) : '',
    },
    nfOrigem,
    fornecedorConfere:
      documento !== 'nfd' || (nfOrigem !== null && nfOrigem.cnpjEmitente === fornecedorCnpj),
    motivo: documento === 'nfd' ? extrairMotivo(infCpl) : null,
    percentualDevolvido: pDevol ? Number(pDevol) : null,
    itens,
    volumes: { quantidade: numero(vol.qVol), especie: texto(vol.esp) },
    pesoBruto: numero(vol.pesoB),
    pesoLiquido: numero(vol.pesoL),
    modalidadeFrete: texto(transp.modFrete),
    valorTotal: numero(no(no(infNFe.total).ICMSTot).vNF),
    informacoesComplementares: infCpl,
  };
}

/** Tipo da NFD pelo texto das informações complementares (padrões do Admin). */
export function classificarNfd(
  infCpl: string,
  regras: Pick<Configuracao<'classificacaoNotas'>, 'padroesFalta' | 'padroesAvaria'>,
): TipoNota | null {
  const textoNormal = normalizarTexto(infCpl);
  const casa = (padroes: string[]) => padroes.some((p) => textoNormal.includes(normalizarTexto(p)));
  const falta = casa(regras.padroesFalta);
  const avaria = casa(regras.padroesAvaria);
  if (falta === avaria) return null; // nenhum ou os dois: o usuário decide
  return falta ? 'falta' : 'avaria';
}

/** "… do fornecedor: NOME (90000001) …" ou "Ent: 90000001". */
export function extrairCodigoHavan(infCpl: string): string {
  return (
    /fornecedor:\s*.*?\((\d{4,})\)/i.exec(infCpl)?.[1] ??
    /\bEnt:\s*(\d{4,})/i.exec(infCpl)?.[1] ??
    ''
  );
}

/** "-Motivo: DEVOLUCAO - PRODUTO TROCADO- TBN Ent: …" → "DEVOLUCAO - PRODUTO TROCADO". */
export function extrairMotivo(infCpl: string): string | null {
  const trecho = /Motivo:\s*(.*?)\s*-?\s*(?:\b(?:TBN|TRANSBEN)\b|\bEnt:|$)/i.exec(infCpl)?.[1];
  const motivo = trecho?.replace(/\s*-\s*$/, '').trim();
  return motivo ? motivo : null;
}

function no(valor: unknown): No {
  return valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as No) : {};
}

function lista(valor: unknown): unknown[] {
  if (valor == null) return [];
  return Array.isArray(valor) ? valor : [valor];
}

function texto(valor: unknown): string {
  if (valor == null) return '';
  if (typeof valor === 'object') return texto((valor as No)['#text']);
  return String(valor).trim();
}

function numero(valor: unknown): number {
  const n = Number(texto(valor));
  return Number.isFinite(n) ? n : 0;
}
