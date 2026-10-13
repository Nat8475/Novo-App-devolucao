import { AlertDialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { Button } from './button';

/** Confirmação de ação destrutiva (rodada 2): diz o que acontece e pede confirmação. */
export function Confirmacao({
  aberto,
  aoFechar,
  titulo,
  children,
  rotuloConfirmar,
  aoConfirmar,
  ocupado,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  children: ReactNode;
  rotuloConfirmar: string;
  aoConfirmar: () => void;
  ocupado?: boolean;
}) {
  return (
    <AlertDialog.Root open={aberto} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/35" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(28rem,calc(100vw-2rem))] -translate-1/2 rounded-l bg-surface p-6 shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line">
          <AlertDialog.Title className="t-h3 text-title">{titulo}</AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div className="mt-2 text-[0.92rem] text-ink2">{children}</div>
          </AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-3">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary">Cancelar</Button>
            </AlertDialog.Cancel>
            <Button variant="danger" disabled={ocupado} onClick={aoConfirmar}>
              {rotuloConfirmar}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
