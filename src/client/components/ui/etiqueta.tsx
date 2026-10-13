import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/client/lib/utils';

/** Etiqueta pequena (rodada 3c, `.tag`): situação, cargo em destaque etc. */
const etiqueta = cva(
  'inline-flex h-5.5 items-center gap-1.25 rounded-s px-2 text-[0.75rem] font-semibold whitespace-nowrap [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-current',
  {
    variants: {
      tom: {
        ok: 'bg-ok-bg text-ok',
        aviso: 'bg-warn-bg text-warn',
        neutro: 'border border-line bg-surface2 text-ink2',
        destaque: 'bg-navy text-white',
      },
    },
    defaultVariants: { tom: 'neutro' },
  },
);

export function Etiqueta({
  tom,
  className,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof etiqueta>) {
  return <span className={cn(etiqueta({ tom }), className)} {...props} />;
}
