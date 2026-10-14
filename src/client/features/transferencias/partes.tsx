import { CircleCheck, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Situacao, type TomSituacao } from '@/client/components/situacao';
import {
  ROTULOS_CONFERENCIA_TRANSFERENCIA,
  ROTULOS_STATUS_TRANSFERENCIA,
  type SituacaoConferenciaTransferencia,
  type StatusTransferencia,
} from '@/shared/transferencias';

const TOM_STATUS: Record<StatusTransferencia, TomSituacao> = {
  'em-transferencia': 'transf',
  concluida: 'ok',
  cancelada: 'cancelada',
};

/** Situação da transferência (pílula com ponto). */
export function SituacaoTransferencia({ status }: { status: StatusTransferencia }) {
  return <Situacao tom={TOM_STATUS[status]}>{ROTULOS_STATUS_TRANSFERENCIA[status]}</Situacao>;
}

/** Resultado da conferência por bipagem (ícone e texto, nunca só cor). */
export function ConferenciaTransferencia({
  situacao,
}: {
  situacao: SituacaoConferenciaTransferencia | null;
}) {
  if (!situacao) return <span className="text-ink3">—</span>;
  const Icone =
    situacao === 'divergente'
      ? TriangleAlert
      : situacao === 'conferida'
        ? CircleCheck
        : LoaderCircle;
  const cor =
    situacao === 'divergente' ? 'text-warn' : situacao === 'conferida' ? 'text-ok' : 'text-ink2';
  return (
    <span className={`inline-flex items-center gap-1.5 text-[0.88rem] whitespace-nowrap ${cor}`}>
      <Icone aria-hidden className="size-4" />
      {ROTULOS_CONFERENCIA_TRANSFERENCIA[situacao]}
    </span>
  );
}
