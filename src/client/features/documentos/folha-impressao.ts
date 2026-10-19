import type { Documento } from '@/shared/documentos';
import type { FormatoEtiqueta } from '@/shared/documentos-config';
import type { NotaDoDocumento } from './usar-documento';

/** Tamanho da folha de cada documento (CSS `@page`). */
export function tamanhoDaFolha(
  documento: Documento,
  etiqueta?: { formato: FormatoEtiqueta; larguraMm: number; alturaMm: number },
) {
  if (documento === 'ficha-002') return 'A4 landscape';
  if (documento === 'etiquetas' && etiqueta?.formato === 'zebra') {
    return `${etiqueta.larguraMm}mm ${etiqueta.alturaMm}mm`;
  }
  return 'A4 portrait';
}

/** Nota de exemplo das etiquetas de teste e da prévia (Painel Admin › Visual dos documentos). */
export function notaDeExemplo(volumes: number, entradaEm: number): NotaDoDocumento {
  return {
    id: 0,
    numero: 3199447,
    documento: 'nfd',
    tipo: 'avaria',
    status: 'pendente',
    chave: '42260911222333000181550010031994471100000017',
    nfOrigem: 21005,
    volumes,
    pallets: 1,
    pesoBruto: 120.5,
    valorCentavos: 1128375,
    vendaId: null,
    saidaEm: null,
    fornecedorId: 0,
    fornecedor: 'Têxtil Vale Azul Ltda',
    cnpjFornecedor: '11222333000181',
    entradaEm,
    filialDestino: 'F3 · Filial 3',
  };
}
