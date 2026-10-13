/**
 * Documentos impressos gerados no navegador (requisitos §12; rodada 4, `4-documentos-impressos.html`).
 * Cada tela abre o documento pelo endereço daqui; a página `/imprimir/:documento` busca os dados
 * e chama a impressão do navegador.
 */

export const DOCUMENTOS = [
  'comunicado',
  'carga-transferencia',
  'carga-venda',
  'protocolo',
  'ficha-002',
  'relacao-notas',
  'etiquetas',
] as const;

export type Documento = (typeof DOCUMENTOS)[number];

export const TITULOS_DOCUMENTO: Record<Documento, string> = {
  comunicado: 'Comunicado de retorno',
  'carga-transferencia': 'Documento de carga da transferência',
  'carga-venda': 'Documento de carga da venda',
  protocolo: 'Protocolo de notas entregues',
  'ficha-002': 'Ficha 002 – Depósito',
  'relacao-notas': 'Relação de notas',
  etiquetas: 'Etiquetas',
};

/** O que cada documento recebe. */
export type PedidoDocumento =
  | { documento: 'comunicado' | 'carga-transferencia'; transferencia: number }
  | { documento: 'carga-venda'; venda: number }
  | { documento: 'protocolo'; transferencias: number[] }
  | { documento: 'ficha-002' | 'relacao-notas'; notas: number[] }
  | { documento: 'etiquetas'; notas: number[]; modelo: 'caixa' | 'nf' };

/** Endereço da página que imprime o documento (abre numa aba nova). */
export function enderecoDocumento(pedido: PedidoDocumento): string {
  const { documento, ...resto } = pedido;
  const parametros = new URLSearchParams(
    Object.entries(resto).map(([chave, valor]) => [
      chave,
      Array.isArray(valor) ? valor.join(',') : String(valor),
    ]),
  );
  return `/imprimir/${documento}?${parametros}`;
}
