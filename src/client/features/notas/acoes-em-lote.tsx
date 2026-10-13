import { AcoesLoteDocumentos } from '@/client/features/documentos/acoes-lote-notas';
import { AcoesLoteLixeira } from '@/client/features/lixeira/acoes-lote-notas';
import { AcoesLoteTransferencias } from '@/client/features/transferencias/acoes-lote-notas';
import { AcoesLoteVenda } from '@/client/features/venda/acoes-lote-notas';
import type { Permissao } from '@/shared/permissoes';
import type { NotaDaLista } from './usar-notas';

/**
 * Permissões que liberam marcar notas na lista: alguma ação em lote (e-mail, transferência,
 * venda, reabertura, documentos, lixeira).
 */
export const PERMISSOES_SELECAO: readonly Permissao[] = [
  'lancarNfd',
  'lancamentoManual',
  'gerenciarTransferencias',
  'baixaVenda',
  'reabertura',
  'lixeira',
  'consultar',
];

export type PropsAcoesEmLote = {
  notas: NotaDaLista[];
  /** Ação concluída: limpa a seleção. */
  aoConcluir: () => void;
};

/**
 * Ações em lote da Fase 2 na barra das notas selecionadas (rodada 3a, tela 1): cada área cuida
 * das suas (nova transferência; venda e reabertura; Ficha 002 e documentos; excluir) e mostra só
 * o que a pessoa pode fazer com as notas marcadas.
 */
export function AcoesEmLote(props: PropsAcoesEmLote) {
  return (
    <>
      <AcoesLoteTransferencias {...props} />
      <AcoesLoteVenda {...props} />
      <AcoesLoteDocumentos {...props} />
      <AcoesLoteLixeira {...props} />
    </>
  );
}
