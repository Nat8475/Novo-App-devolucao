import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';

/** Folha de baixo (rodada 4, celular 3C e 4E): sobe do rodapé no celular, centralizada no computador. */
export function Folha({
  aberta,
  aoFechar,
  titulo,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={aberta} onOpenChange={(abrir) => !abrir && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-[18px] bg-surface px-4 pt-2.5 pb-5 text-ink md:inset-x-auto md:bottom-auto md:top-1/2 md:left-1/2 md:w-120 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-l [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line"
        >
          <span
            aria-hidden
            className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line md:hidden"
          />
          <Dialog.Title className="font-display text-[1.15rem] font-bold tracking-[0.03em] uppercase">
            {titulo}
          </Dialog.Title>
          <div className="mt-2">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Campo numérico com − e + (fácil no toque e no coletor). */
export function CampoNumero({
  id,
  valor,
  aoMudar,
  min = 1,
}: {
  id: string;
  valor: number;
  aoMudar: (n: number) => void;
  min?: number;
}) {
  const botao =
    'grid h-12 w-14 shrink-0 place-items-center bg-surface2 text-[1.2rem] font-semibold text-ink hover:bg-line2';
  return (
    <div className="flex overflow-hidden rounded-m border-(length:--border_w) border-line">
      <button
        type="button"
        aria-label="Diminuir"
        className={botao}
        onClick={() => aoMudar(Math.max(min, valor - 1))}
      >
        −
      </button>
      <input
        id={id}
        inputMode="numeric"
        value={valor}
        onChange={(e) => aoMudar(Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0))}
        className="h-12 min-w-0 flex-1 bg-surface text-center text-[1.1rem] font-semibold text-ink outline-none"
      />
      <button
        type="button"
        aria-label="Aumentar"
        className={botao}
        onClick={() => aoMudar(valor + 1)}
      >
        +
      </button>
    </div>
  );
}
