import { WifiOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { cn } from '@/client/lib/utils';

function assinar(aoMudar: () => void) {
  window.addEventListener('online', aoMudar);
  window.addEventListener('offline', aoMudar);
  return () => {
    window.removeEventListener('online', aoMudar);
    window.removeEventListener('offline', aoMudar);
  };
}

/**
 * Aviso de falta de internet (rodada 7, "Erro inesperado"). As consultas voltam sozinhas quando a
 * conexão volta, e nada do que está na tela é apagado. No celular, fica acima da barra de abas.
 */
export function AvisoSemConexao({ acimaDasAbas = false }: { acimaDasAbas?: boolean }) {
  const online = useSyncExternalStore(
    assinar,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div
      role="status"
      className={cn(
        'fixed right-4 bottom-4 z-30 flex w-[min(23.75rem,calc(100vw-2rem))] items-start gap-3 rounded-l border-(length:--border_w) border-line bg-surface px-4 py-3.5 shadow-[0_16px_40px_-12px_rgba(var(--shadow),0.32)] md:right-6 md:bottom-6',
        acimaDasAbas && 'max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))]',
      )}
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-err-bg text-err">
        <WifiOff aria-hidden className="size-4" />
      </span>
      <div>
        <strong className="block text-[0.9rem] text-ink">Sem conexão com a internet</strong>
        <span className="mt-0.5 block text-[0.84rem] leading-[1.45] text-ink2">
          Assim que a conexão voltar, o sistema tenta de novo. O que você digitou fica guardado.
        </span>
      </div>
    </div>
  );
}
