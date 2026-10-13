import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';

/**
 * Painel lateral (sheet) do design system: entra pela direita, com título,
 * conteúdo que rola e ações fixas no rodapé (rodada 3c, "Novo usuário").
 */
export function PainelLateral({
  aberto,
  aoFechar,
  titulo,
  children,
  rodape,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  children: ReactNode;
  rodape?: ReactNode;
}) {
  return (
    <Dialog.Root open={aberto} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-120 flex-col bg-surface shadow-[-24px_0_60px_-20px_rgba(var(--shadow),0.45)] data-[state=open]:animate-in data-[state=open]:slide-in-from-right [[data-tema=alto-contraste]_&]:border-l-2 [[data-tema=alto-contraste]_&]:border-line"
        >
          <div className="flex items-center justify-between px-6 pt-6 pb-2">
            <Dialog.Title className="t-h3 text-title">{titulo}</Dialog.Title>
            <Dialog.Close
              aria-label="Fechar"
              className="grid size-ctl-s place-items-center rounded-m text-ink2 hover:bg-surface2 hover:text-ink"
            >
              <X aria-hidden className="size-4.5" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
          {rodape && (
            <div className="flex items-center gap-3 border-t-(length:--border_w) border-line px-6 py-4">
              {rodape}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
