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

/**
 * O coletor é compartilhado: a fila fica na chave do usuário logado e guarda quem leu. Só quem
 * leu envia (a auditoria sai em nome dele); fila de outro usuário é descartada.
 */
const chave = (usuarioId: number, conferenciaId: number) =>
  `rms.conferencia.${usuarioId}.${conferenciaId}.fila`;
const memoria = new Map<string, LeituraNaFila[]>();
type FilaGuardada = { usuarioId: number; leituras: LeituraNaFila[] };

export function lerFila(usuarioId: number, conferenciaId: number): LeituraNaFila[] {
  const k = chave(usuarioId, conferenciaId);
  try {
    const texto = localStorage.getItem(k);
    if (texto) {
      const guardada = JSON.parse(texto) as FilaGuardada;
      if (guardada.usuarioId === usuarioId && Array.isArray(guardada.leituras)) {
        return guardada.leituras;
      }
      localStorage.removeItem(k);
      return [];
    }
  } catch {
    // Armazenamento bloqueado ou corrompido: usa a memória.
  }
  return memoria.get(k) ?? [];
}

export function gravarFila(usuarioId: number, conferenciaId: number, fila: LeituraNaFila[]) {
  const k = chave(usuarioId, conferenciaId);
  memoria.set(k, fila);
  try {
    if (fila.length) {
      const guardada: FilaGuardada = { usuarioId, leituras: fila };
      localStorage.setItem(k, JSON.stringify(guardada));
    } else localStorage.removeItem(k);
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
