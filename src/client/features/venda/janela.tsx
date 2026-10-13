import { TriangleAlert, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { formatarMoeda, formatarNumeroNota } from '@/shared/formatacao';
import { Placa } from '@/client/components/placa';

/** Nota mostrada no topo das janelas de venda, reabertura e "Localizada no CD". */
export type NotaDaJanela = {
  id: number;
  numero: number;
  fornecedor: string;
  valorCentavos: number;
  /** Complemento após o fornecedor (ex.: "12 cxs", "Devolvido"). */
  complemento?: string;
};

/** Janela modal das movimentações (rodada 4, `3-venda-reabertura-e-apoio.html`). */
export function Janela({
  titulo,
  descricao,
  aoFechar,
  largura = 'w-[min(720px,calc(100vw-32px))]',
  children,
}: {
  titulo: string;
  descricao: string;
  aoFechar: () => void;
  largura?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content
          className={`fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-32px)] -translate-1/2 overflow-y-auto rounded-l bg-surface p-6 shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line ${largura}`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="t-h3 text-title">{titulo}</Dialog.Title>
              <Dialog.Description className="mt-1 text-[0.86rem] text-ink2">
                {descricao}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Fechar"
              className="grid size-ctl-s shrink-0 place-items-center rounded-m text-ink2 hover:bg-surface2"
            >
              <X aria-hidden className="size-4.5" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Lista das notas escolhidas, com o valor de cada uma. */
export function NotasDaJanela({ notas }: { notas: NotaDaJanela[] }) {
  return (
    <ul className="mt-4 max-h-56 overflow-y-auto rounded-l border-(length:--border_w) border-line">
      {notas.map((n) => (
        <li
          key={n.id}
          className="flex items-center gap-3 border-b border-line2 px-3 py-2.5 text-[0.86rem] last:border-b-0"
        >
          <Placa>{formatarNumeroNota(n.numero)}</Placa>
          <span className="min-w-0 flex-1 truncate">
            {n.fornecedor}
            {n.complemento && <span className="text-ink3"> · {n.complemento}</span>}
          </span>
          <b className="tabular-nums">{formatarMoeda(n.valorCentavos)}</b>
        </li>
      ))}
    </ul>
  );
}

export function ErroDaJanela({ erro }: { erro: Error | null | undefined | string }) {
  if (!erro) return null;
  return (
    <p role="alert" className="mt-3 flex gap-1.5 text-[0.84rem] font-medium text-err">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {typeof erro === 'string' ? erro : erro.message}
    </p>
  );
}
