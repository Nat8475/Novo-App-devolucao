import {
  interpretarCodigo,
  resolverLeitura,
  type GtinCatalogo,
  type ItemEsperado,
  type LeituraContada,
  type SituacaoLeitura,
} from '@/shared/conferencia';

/**
 * Fila de leituras guardadas no aparelho (requisitos §9.5, "funciona sem internet"): cada leitura
 * entra aqui primeiro e sai quando o servidor confirma. Fica no localStorage (sobrevive a recarregar
 * a página); sem acesso ao armazenamento, fica só na memória.
 */
export type LeituraNaFila = {
  idCliente: string;
  codigo: string;
  lidaEm: number;
  manual: boolean;
  codigoItem: string | null;
  pecas: number | null;
  motivo: string;
};

const chave = (conferenciaId: number) => `rms.conferencia.${conferenciaId}.fila`;
const memoria = new Map<number, LeituraNaFila[]>();

export function lerFila(conferenciaId: number): LeituraNaFila[] {
  try {
    const texto = localStorage.getItem(chave(conferenciaId));
    if (texto) return JSON.parse(texto) as LeituraNaFila[];
  } catch {
    // Armazenamento bloqueado ou corrompido: usa a memória.
  }
  return memoria.get(conferenciaId) ?? [];
}

export function gravarFila(conferenciaId: number, fila: LeituraNaFila[]) {
  memoria.set(conferenciaId, fila);
  try {
    if (fila.length) localStorage.setItem(chave(conferenciaId), JSON.stringify(fila));
    else localStorage.removeItem(chave(conferenciaId));
  } catch {
    // Sem armazenamento: a fila fica na memória enquanto a página estiver aberta.
  }
}

export function novoIdCliente(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

/** Leitura como a tela mostra (enviada ou ainda no aparelho). */
export type LeituraNaTela = LeituraContada & {
  idCliente: string;
  lidaEm: number;
  situacao: SituacaoLeitura | 'manual';
  enviada: boolean;
};

type LeituraDoServidor = LeituraContada & { idCliente: string; lidaEm: number };

/**
 * Junta as leituras do servidor com as da fila, resolvendo as da fila com o catálogo que a tela
 * já tem (a contagem continua certa sem internet).
 */
export function juntarLeituras(
  doServidor: readonly LeituraDoServidor[],
  fila: readonly LeituraNaFila[],
  catalogo: readonly GtinCatalogo[],
  itens: readonly ItemEsperado[],
): LeituraNaTela[] {
  const enviadas = new Set(doServidor.map((l) => l.idCliente));
  const todas: LeituraNaTela[] = doServidor.map((l) => ({
    ...l,
    enviada: true,
    situacao: l.manual
      ? 'manual'
      : l.repetida
        ? 'repetida'
        : l.codigoItem
          ? 'contada'
          : 'desconhecida',
  }));
  for (const l of fila) {
    if (enviadas.has(l.idCliente)) continue;
    if (l.manual) {
      todas.push({
        idCliente: l.idCliente,
        lidaEm: l.lidaEm,
        gtin: null,
        serie: null,
        codigoItem: l.codigoItem,
        pecas: l.pecas ?? 0,
        manual: true,
        repetida: false,
        situacao: 'manual',
        enviada: false,
      });
      continue;
    }
    const lido = interpretarCodigo(l.codigo);
    if (!lido) continue;
    const r = resolverLeitura(lido, catalogo, itens, todas);
    todas.push({
      idCliente: l.idCliente,
      lidaEm: l.lidaEm,
      gtin: lido.gtin,
      serie: lido.serie,
      codigoItem: r.codigoItem,
      pecas: r.pecas,
      manual: false,
      repetida: r.situacao === 'repetida',
      situacao: r.situacao,
      enviada: false,
    });
  }
  return todas;
}
