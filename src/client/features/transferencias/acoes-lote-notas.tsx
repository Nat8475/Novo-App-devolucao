import { Truck } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import type { PropsAcoesEmLote } from '@/client/features/notas/acoes-em-lote';

/**
 * Ações em lote na barra das notas selecionadas (rodada 3a, tela 1): "Nova transferência" com as
 * notas marcadas, quando todas estão pendentes e são do mesmo fornecedor.
 */
export function AcoesLoteTransferencias({ notas }: PropsAcoesEmLote) {
  const navigate = useNavigate();
  const { data: usuario } = useSessao();
  if (!usuario?.permissoes.includes('gerenciarTransferencias') || !notas.length) return null;
  const pendentes = notas.every((n) => n.status === 'pendente');
  const mesmoFornecedor = new Set(notas.map((n) => n.fornecedorId)).size === 1;
  const motivo = !pendentes
    ? 'Só notas pendentes entram numa transferência.'
    : !mesmoFornecedor
      ? 'Uma transferência leva notas de um só fornecedor.'
      : undefined;
  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={Boolean(motivo)}
      title={motivo}
      onClick={() => navigate(`/transferencias/nova?notas=${notas.map((n) => n.id).join(',')}`)}
    >
      <Truck aria-hidden />
      Nova transferência
    </Button>
  );
}
