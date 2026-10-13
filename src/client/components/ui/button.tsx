import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/client/lib/utils';

/** Botão do design system (rodada 2, "botões"). */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-m border-(length:--border_w) border-transparent font-semibold transition-colors duration-(--dur-fast) ease-padrao disabled:cursor-not-allowed disabled:border-dashed disabled:border-ink3 disabled:bg-surface2 disabled:text-ink3 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-onprimary hover:bg-primary2',
        secondary: 'border-line bg-surface text-ink hover:bg-surface2',
        ghost: 'bg-transparent text-ink2 hover:bg-surface2 hover:text-ink',
        danger: 'bg-err text-white',
      },
      size: {
        md: 'h-ctl px-4 text-[0.9rem]',
        sm: 'h-ctl-s px-3 text-[0.84rem]',
        icon: 'size-ctl',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    /** Renderiza o filho (ex.: um link) com o visual do botão. */
    asChild?: boolean;
  };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
