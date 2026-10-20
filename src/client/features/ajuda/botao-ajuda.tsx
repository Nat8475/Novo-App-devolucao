import { CircleHelp } from 'lucide-react';
import { temNovidadeNaoVista } from '@/shared/ajuda/novidades';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import { abrirAjuda } from './eventos';

/**
 * Botão "Ajuda" das barras do topo (rodada 7, tela 6): abre a ajuda da tela atual. Bolinha
 * enquanto houver novidade que a pessoa não viu.
 */
export function BotaoAjuda({
  className,
  classeIcone,
}: {
  className?: string;
  classeIcone?: string;
}) {
  const { data: usuario } = useSessao();
  const novidade = usuario ? temNovidadeNaoVista(usuario.preferencias.novidadesVistasEm) : false;
  return (
    <button
      type="button"
      aria-label={novidade ? 'Ajuda (há novidades)' : 'Ajuda'}
      data-tour="ajuda"
      onClick={abrirAjuda}
      className={cn('relative', className)}
    >
      <CircleHelp aria-hidden className={classeIcone} />
      {novidade && (
        <span aria-hidden className="absolute top-1 right-1 size-2 rounded-full bg-primary" />
      )}
    </button>
  );
}
