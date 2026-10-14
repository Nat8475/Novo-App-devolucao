import type { PropsAcoesEmLote } from '@/client/features/notas/acoes-em-lote';
import { ExcluirNotas } from './excluir-notas';

/** Ações em lote na barra das notas selecionadas: "Excluir" (para a lixeira, com motivo). */
export function AcoesLoteLixeira({ notas, aoConcluir }: PropsAcoesEmLote) {
  return <ExcluirNotas notas={notas} aoExcluir={aoConcluir} />;
}
