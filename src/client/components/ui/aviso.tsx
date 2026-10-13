import { cva, type VariantProps } from 'class-variance-authority';
import { Info, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/client/lib/utils';

const aviso = cva(
  'flex gap-3 rounded-l px-4 py-3 text-[0.88rem] leading-relaxed [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-current [[data-tema=alto-contraste]_&]:text-ink',
  {
    variants: {
      tom: {
        info: 'bg-info-bg text-info',
        alerta: 'bg-warn-bg text-warn',
        protecao: 'bg-warn-bg text-warn',
      },
    },
    defaultVariants: { tom: 'info' },
  },
);

const ICONES = { info: Info, alerta: TriangleAlert, protecao: ShieldCheck };

/** Alerta na página (rodada 2): ícone + texto, nunca só cor. */
export function Aviso({
  tom = 'info',
  children,
  className,
}: VariantProps<typeof aviso> & { children: ReactNode; className?: string }) {
  const Icone = ICONES[tom ?? 'info'];
  return (
    <div className={cn(aviso({ tom }), className)}>
      <Icone aria-hidden className="mt-0.5 size-4.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
