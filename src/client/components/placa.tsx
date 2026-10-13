import type { ReactNode } from 'react';

/** "Placa de frota" (rodada 1): número da NFD, código da filial etc. */
export function Placa({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded-plate border-[1.5px] border-(--plate-line) bg-surface px-1.75 pt-0.5 pb-px font-display text-[1rem] leading-[1.3] font-bold tracking-[0.04em] text-(--plate-ink) whitespace-nowrap tabular-nums">
      {children}
    </span>
  );
}
