import { Popover } from 'radix-ui';
import type { ReactNode } from 'react';

/**
 * Ícone "?" ao lado de um campo ou ação menos óbvia (rodada 7, tela 3): o clique abre a
 * explicação. `rotulo` diz a que se refere, para o leitor de tela.
 */
export function DicaCampo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`O que é ${rotulo}?`}
        className="ml-1 inline-grid size-4.5 place-items-center rounded-full border-(length:--border_w) border-line align-middle text-[0.7rem] font-bold text-ink3 hover:border-primary hover:text-primary"
      >
        ?
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={6}
          className="z-40 w-[min(20rem,calc(100vw-2rem))] rounded-l bg-surface p-3.5 text-[0.86rem] text-ink2 shadow-[0_12px_32px_-8px_rgba(var(--shadow),0.35)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
