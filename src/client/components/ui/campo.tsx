import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/client/lib/utils';

const classeControle =
  'h-ctl w-full rounded-m border-(length:--border_w) border-line bg-surface px-3 text-ink transition-[border-color,box-shadow] duration-(--dur-fast) focus-visible:border-focus disabled:bg-surface2 disabled:text-ink3 aria-invalid:border-err';

/** Campo com rótulo, dica e mensagem de erro abaixo (rodada 2, "campos"). */
export function Campo({
  id,
  rotulo,
  dica,
  erro,
  children,
}: {
  id: string;
  rotulo: string;
  dica?: ReactNode;
  erro?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[0.84rem] font-semibold text-ink2">
        {rotulo}
      </label>
      {children}
      {erro ? (
        <p id={`${id}-erro`} role="alert" className="text-[0.8rem] font-medium text-err">
          {erro}
        </p>
      ) : (
        dica && <p className="text-[0.8rem] text-ink3">{dica}</p>
      )}
    </div>
  );
}

export function Entrada({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(classeControle, className)} {...props} />;
}

export function Selecao({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(classeControle, 'pr-8', className)} {...props} />;
}
