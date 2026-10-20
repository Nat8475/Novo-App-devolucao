import { partesCombinacao } from '@/shared/atalhos';
import { cn } from '@/client/lib/utils';

/** Combinação de teclas em `<kbd>` (rodada 7, "Lista de atalhos"): `Ctrl+K` → [Ctrl] [K]. */
export function Teclas({ combinacao, className }: { combinacao: string; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1', className)}>
      {partesCombinacao(combinacao).map((parte, i) => (
        <kbd
          key={i}
          className="inline-grid h-6 min-w-6 place-items-center rounded-s border-(length:--border_w) border-line bg-surface px-1.5 font-sans text-[0.76rem] font-medium text-ink2 shadow-[0_1px_0_var(--line)]"
        >
          {parte}
        </kbd>
      ))}
    </span>
  );
}
