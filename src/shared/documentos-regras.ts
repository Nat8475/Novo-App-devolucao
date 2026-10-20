/**
 * Regras puras dos documentos impressos (requisitos §12 e §9.6): leitura do endereço, datas,
 * linhas do protocolo, etiquetas e tamanho das barras nos pontos da impressora.
 */
import { DOCUMENTOS, type Documento, type PedidoDocumento } from './documentos';
import { formatarData as formatarDataNoFormato } from './formatacao';
import { formatarFrota } from './transferencias';

const FUSO = 'America/Sao_Paulo';

/** Máximo de itens num documento (notas ou transferências). */
export const MAXIMO_ITENS_DOCUMENTO = 500;

function lerIds(valor: string | null): number[] {
  if (!valor) return [];
  const ids = valor.split(',').map((parte) => Number(parte.trim()));
  return ids.every((id) => Number.isInteger(id) && id > 0)
    ? [...new Set(ids)].slice(0, MAXIMO_ITENS_DOCUMENTO)
    : [];
}

/** Lê o pedido do endereço de `/imprimir/:documento` (o inverso de `enderecoDocumento`). */
export function lerPedidoDocumento(
  documento: string,
  parametros: URLSearchParams,
): PedidoDocumento | null {
  if (!DOCUMENTOS.includes(documento as Documento)) return null;
  const doc = documento as Documento;
  const um = (chave: string) => lerIds(parametros.get(chave)).slice(0, 1)[0];
  switch (doc) {
    case 'comunicado':
    case 'carga-transferencia': {
      const transferencia = um('transferencia');
      return transferencia ? { documento: doc, transferencia } : null;
    }
    case 'carga-venda': {
      const venda = um('venda');
      return venda ? { documento: doc, venda } : null;
    }
    case 'protocolo': {
      const transferencias = lerIds(parametros.get('transferencias'));
      return transferencias.length ? { documento: doc, transferencias } : null;
    }
    case 'ficha-002':
    case 'relacao-notas': {
      const notas = lerIds(parametros.get('notas'));
      return notas.length ? { documento: doc, notas } : null;
    }
    case 'etiquetas': {
      const notas = lerIds(parametros.get('notas'));
      const modelo = parametros.get('modelo');
      return notas.length && (modelo === 'caixa' || modelo === 'nf')
        ? { documento: doc, notas, modelo }
        : null;
    }
  }
}

/** "10/10/2026" no fuso de Brasília, no formato de data do Painel Admin. */
export function formatarData(momento: number | Date): string {
  return formatarDataNoFormato(momento, { timeZone: FUSO });
}

/** "10/10" (dia e mês) no fuso de Brasília, para colunas estreitas. */
export function formatarDiaMes(momento: number | Date): string {
  return formatarDataNoFormato(momento, { timeZone: FUSO, formato: 'dd/mm/aaaa' }).slice(0, 5);
}

/** "10/10/2026 07:12" no fuso de Brasília. */
export function formatarDataHora(momento: number | Date): string {
  const d = new Date(momento);
  const hora = d.toLocaleTimeString('pt-BR', {
    timeZone: FUSO,
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${formatarData(d)} ${hora}`;
}

/** "Barra Velha, 07 de OUTUBRO de 2026" (local e data do comunicado, como no modelo da Transben). */
export function localEDataPorExtenso(cidade: string, momento: number | Date): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO,
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).formatToParts(new Date(momento));
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  const data = `${parte('day')} de ${parte('month').toUpperCase()} de ${parte('year')}`;
  return cidade ? `${cidade}, ${data}` : data;
}

/** "Barra Velha, 10/10/2026" (local e data curtos). */
export function localEData(cidade: string, momento: number | Date): string {
  return cidade ? `${cidade}, ${formatarData(momento)}` : formatarData(momento);
}

export type TransferenciaDoProtocolo = {
  frota: readonly string[];
  motorista: string;
  fornecedor: string;
  nfds: readonly number[];
};

export type LinhaProtocolo = {
  frota: string;
  motorista: string;
  /** "GALLO: 24305, 24306", um por fornecedor. */
  clientes: string[];
};

/**
 * Linhas do protocolo (requisitos §9.6): transferências no mesmo veículo (mesma frota e
 * motorista) ficam na mesma linha; cada fornecedor vira "FORNECEDOR: NFDs".
 */
export function linhasProtocolo(
  transferencias: readonly TransferenciaDoProtocolo[],
): LinhaProtocolo[] {
  const veiculos = new Map<
    string,
    { frota: string; motorista: string; clientes: Map<string, number[]> }
  >();
  for (const t of transferencias) {
    const frota = formatarFrota(t.frota);
    const motorista = t.motorista.trim().toUpperCase();
    const chave = `${frota}|${motorista}`;
    const veiculo = veiculos.get(chave) ?? { frota, motorista, clientes: new Map() };
    veiculos.set(chave, veiculo);
    const fornecedor = t.fornecedor.trim().toUpperCase();
    const nfds = veiculo.clientes.get(fornecedor) ?? [];
    veiculo.clientes.set(fornecedor, [...new Set([...nfds, ...t.nfds])]);
  }
  return [...veiculos.values()].map((v) => ({
    frota: v.frota,
    motorista: v.motorista,
    clientes: [...v.clientes].map(([fornecedor, nfds]) => `${fornecedor}: ${nfds.join(', ')}`),
  }));
}

/** Etiqueta de caixa: uma por volume ("VOL. 3/75"); nota sem volumes sai com uma. */
export function volumesDaNota(volumes: number): { volume: number; total: number }[] {
  const total = Math.max(1, Math.floor(volumes) || 0);
  return Array.from({ length: total }, (_, i) => ({ volume: i + 1, total }));
}

/** Etiquetas por folha A4 (2 colunas × 5 linhas, com linhas de corte). */
export const ETIQUETAS_POR_FOLHA_A4 = 10;

/** Divide em páginas de `tamanho` itens. */
export function emPaginas<T>(itens: readonly T[], tamanho: number): T[][] {
  const paginas: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) paginas.push(itens.slice(i, i + tamanho));
  return paginas;
}

/**
 * Largura de cada módulo (barra mais fina) em mm, em número inteiro de pontos da impressora,
 * para a leitura não falhar (rodada 7): o maior que cabe na largura disponível, no mínimo 1 ponto.
 */
export function moduloEmMm(modulos: number, larguraMm: number, dpi: number): number {
  const ponto = 25.4 / dpi;
  const pontos = Math.max(1, Math.floor(larguraMm / (modulos * ponto)));
  return pontos * ponto;
}

/** Marca da Ficha 002: Venda quando a nota saiu por venda; senão, Devolução (requisitos §12). */
export function marcaDaFicha(nota: {
  status: string;
  vendaId: number | null;
}): 'devolucao' | 'venda' {
  return nota.status === 'venda' || nota.vendaId != null ? 'venda' : 'devolucao';
}

/** Dias em armazenagem: da entrada até a saída (ou até agora). */
export function diasArmazenagem(entrada: number, saida: number | null, agora = Date.now()): number {
  return Math.max(0, Math.floor(((saida ?? agora) - entrada) / 86_400_000));
}
