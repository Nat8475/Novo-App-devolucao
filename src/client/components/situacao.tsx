import type { ReactNode } from 'react';
import { ROTULOS_TIPO_NOTA, type TipoNota } from '@/shared/alertas';
import { ROTULOS_STATUS_NOTA, type StatusNota } from '@/shared/notas';
import { cn } from '@/client/lib/utils';

const TONS = {
  pendente: 'bg-pend-bg text-pend',
  transf: 'bg-transf-bg text-transf',
  ok: 'bg-dev-bg text-dev',
  venda: 'bg-venda-bg text-venda',
  arquivada: 'bg-arq-bg text-arq',
  cancelada: 'bg-canc-bg text-canc',
} as const;

export type TomSituacao = keyof typeof TONS;

const TOM_STATUS: Record<StatusNota, TomSituacao> = {
  pendente: 'pendente',
  'em-transferencia': 'transf',
  devolvido: 'ok',
  venda: 'venda',
  arquivada: 'arquivada',
};

/** Pílula de situação com ponto (rodada 2, `.status`): cor e texto, nunca só cor. */
export function Situacao({ tom, children }: { tom: TomSituacao; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.75 rounded-full py-1 pr-2.5 pl-2 text-[0.84rem] font-semibold whitespace-nowrap before:size-2 before:rounded-full before:bg-current [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-current',
        TONS[tom],
      )}
    >
      {children}
    </span>
  );
}

/** Situação da nota de retorno (requisitos §8). */
export function SituacaoNota({ status }: { status: StatusNota }) {
  return <Situacao tom={TOM_STATUS[status]}>{ROTULOS_STATUS_NOTA[status]}</Situacao>;
}

const COR_TIPO: Record<TipoNota, string> = {
  falta: 'text-falta',
  avaria: 'text-avaria',
  rejeicao: 'text-rej',
};

/** Tipo da nota em versalete colorido (rodada 2, `.tipo`). */
export function TipoDaNota({ tipo }: { tipo: TipoNota }) {
  return (
    <span
      className={cn(
        'font-display text-[0.84rem] font-semibold tracking-[0.06em] uppercase',
        COR_TIPO[tipo],
      )}
    >
      {ROTULOS_TIPO_NOTA[tipo]}
    </span>
  );
}
