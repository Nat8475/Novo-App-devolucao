import { DropdownMenu as Primitivo } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/client/lib/utils';

/** Menu suspenso (Radix), no visual do design system: superfície com sombra, sem borda. */
export const DropdownMenu = Primitivo.Root;
export const DropdownMenuTrigger = Primitivo.Trigger;

export function DropdownMenuContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentProps<typeof Primitivo.Content>) {
  return (
    <Primitivo.Portal>
      <Primitivo.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 min-w-52 rounded-l bg-surface p-1.5 text-ink shadow-[0_12px_32px_-8px_rgba(var(--shadow),0.35)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line',
          'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
          className,
        )}
        {...props}
      />
    </Primitivo.Portal>
  );
}

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof Primitivo.Item>) {
  return (
    <Primitivo.Item
      className={cn(
        'flex cursor-pointer items-center gap-2.5 rounded-m px-2.5 py-2 text-[0.9rem] font-medium text-ink outline-none select-none data-[highlighted]:bg-surface2 data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink3',
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuLabel({ className, ...props }: ComponentProps<typeof Primitivo.Label>) {
  return <Primitivo.Label className={cn('px-2.5 py-2', className)} {...props} />;
}

export function DropdownMenuSeparator({
  className,
  ...props
}: ComponentProps<typeof Primitivo.Separator>) {
  return <Primitivo.Separator className={cn('my-1.5 h-px bg-line2', className)} {...props} />;
}
