import { useNavigate } from 'react-router';
import type { PropsAcoesDaNota } from '@/client/features/notas/acoes-da-nota';
import { ExcluirNotas } from './excluir-notas';

/** Ações no rodapé do detalhe da nota: "Excluir" (para a lixeira, com motivo). */
export function AcoesNotaLixeira({ nota, celular }: PropsAcoesDaNota) {
  const navigate = useNavigate();
  return (
    <ExcluirNotas
      notas={[nota]}
      celular={celular}
      aoExcluir={() => navigate('/notas', { replace: true })}
    />
  );
}
