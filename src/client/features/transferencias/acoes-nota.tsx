import { Truck } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/client/components/ui/button';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import type { PropsAcoesDaNota } from '@/client/features/notas/acoes-da-nota';
import { cn } from '@/client/lib/utils';
import { useTransferenciaDaNota } from './usar-transferencias';

/**
 * Ações no rodapé do detalhe da nota (computador e celular): "Nova transferência" na nota
 * pendente; "Ver transferência" quando ela está em uma.
 */
export function AcoesNotaTransferencias({ nota, celular }: PropsAcoesDaNota) {
  const { data: usuario } = useSessao();
  const permissoes = usuario?.permissoes ?? [];
  const podeVer = ['consultar', 'gerenciarTransferencias', 'registrarEntrega'].some((p) =>
    permissoes.includes(p as never),
  );
  const emTransferencia = nota.status === 'em-transferencia';
  const da = useTransferenciaDaNota(nota.id, emTransferencia && podeVer);
  const classe = cn(celular && 'w-full');

  if (nota.status === 'pendente' && permissoes.includes('gerenciarTransferencias')) {
    return (
      <Button asChild variant="secondary" className={classe}>
        <Link to={`/transferencias/nova?notas=${nota.id}`}>
          <Truck aria-hidden />
          Nova transferência
        </Link>
      </Button>
    );
  }
  const t = da.data?.transferencia;
  if (emTransferencia && t) {
    return (
      <Button asChild variant="secondary" className={classe}>
        <Link to={`/transferencias/${t.id}`}>
          <Truck aria-hidden />
          Ver transferência
        </Link>
      </Button>
    );
  }
  return null;
}
