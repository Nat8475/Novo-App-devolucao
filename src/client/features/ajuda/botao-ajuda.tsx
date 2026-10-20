import { CircleHelp } from 'lucide-react';
import { abrirAjuda } from './eventos';

/** Botão "Ajuda" das barras do topo (rodada 7, tela 6): abre a ajuda da tela atual. */
export function BotaoAjuda({
  className,
  classeIcone,
}: {
  className?: string;
  classeIcone?: string;
}) {
  return (
    <button
      type="button"
      aria-label="Ajuda"
      data-tour="ajuda"
      onClick={abrirAjuda}
      className={className}
    >
      <CircleHelp aria-hidden className={classeIcone} />
    </button>
  );
}
