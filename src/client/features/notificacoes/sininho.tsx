import { Bell } from 'lucide-react';

/**
 * Sininho da central de notificações (requisitos §11.3; rodada 5), nas barras do topo.
 * Provisório: só o botão.
 */
export function Sininho({ className, classeIcone }: { className?: string; classeIcone?: string }) {
  return (
    <button type="button" aria-label="Notificações" className={className}>
      <Bell aria-hidden className={classeIcone} />
    </button>
  );
}
