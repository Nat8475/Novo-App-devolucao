import type { PedidoDocumento } from '@/shared/documentos';
import type { Permissao } from '@/shared/permissoes';
import { useSessao } from '@/client/features/acesso/usar-sessao';

/** Quem pode abrir os documentos das notas (a API exige o mesmo). */
export const PERMISSOES_DOCUMENTOS_NOTAS: readonly Permissao[] = [
  'consultar',
  'lancarNfd',
  'lancamentoManual',
];

export function usePodeImprimirNotas(): boolean {
  const { data: usuario } = useSessao();
  return PERMISSOES_DOCUMENTOS_NOTAS.some((p) => usuario?.permissoes.includes(p));
}

export type OpcaoImprimir = { rotulo: string; pedido: PedidoDocumento };

/** Documentos das notas, abertos numa aba nova (contrato `enderecoDocumento`). */
export function opcoesDasNotas(notas: number[], comRelacao: boolean): OpcaoImprimir[] {
  return [
    { rotulo: 'Ficha 002', pedido: { documento: 'ficha-002', notas } },
    ...(comRelacao
      ? [{ rotulo: 'Relação de notas', pedido: { documento: 'relacao-notas', notas } } as const]
      : []),
    { rotulo: 'Etiquetas de caixa', pedido: { documento: 'etiquetas', notas, modelo: 'caixa' } },
    { rotulo: 'Etiqueta da NF (QR)', pedido: { documento: 'etiquetas', notas, modelo: 'nf' } },
  ];
}
