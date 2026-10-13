import { Switch } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/client/lib/utils';

/**
 * Interruptor liga/desliga (rodada 2). No alto contraste, desligado = trilho branco
 * com borda preta (design.md §4.7).
 */
export function Interruptor({ className, ...props }: ComponentProps<typeof Switch.Root>) {
  return (
    <Switch.Root
      className={cn(
        'relative inline-flex h-5.5 w-9.5 shrink-0 items-center rounded-full bg-line transition-colors duration-(--dur) data-[state=checked]:bg-primary disabled:cursor-not-allowed disabled:opacity-60',
        '[[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line [[data-tema=alto-contraste]_&]:data-[state=unchecked]:bg-white',
        className,
      )}
      {...props}
    >
      <Switch.Thumb className="block size-4 translate-x-0.75 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] transition-transform duration-(--dur) data-[state=checked]:translate-x-4.75 [[data-tema=alto-contraste]_&]:data-[state=unchecked]:bg-black" />
    </Switch.Root>
  );
}
