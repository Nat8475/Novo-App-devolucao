import { AcoesNotaDocumentos } from '@/client/features/documentos/acoes-nota';
import { AcoesNotaLixeira } from '@/client/features/lixeira/acoes-nota';
import { AcoesNotaTransferencias } from '@/client/features/transferencias/acoes-nota';
import { AcoesNotaVenda } from '@/client/features/venda/acoes-nota';
import type { DetalheDaNota } from './usar-notas';

export type PropsAcoesDaNota = {
  nota: DetalheDaNota;
  /** Formato do celular (botões em grade no rodapé). */
  celular?: boolean;
};

/**
 * Ações da Fase 2 no rodapé do detalhe da nota: cada área cuida das suas e mostra só o que vale
 * para a situação da nota e as permissões da pessoa.
 */
export function AcoesDaNota(props: PropsAcoesDaNota) {
  return (
    <>
      <AcoesNotaTransferencias {...props} />
      <AcoesNotaVenda {...props} />
      <AcoesNotaDocumentos {...props} />
      <AcoesNotaLixeira {...props} />
    </>
  );
}
