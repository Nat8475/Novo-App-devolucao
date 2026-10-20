import { Search } from 'lucide-react';
import { Teclas } from '@/client/components/teclas';
import { BotaoAjuda } from '@/client/features/ajuda/botao-ajuda';
import { Sininho } from '@/client/features/notificacoes/sininho';
import { cn } from '@/client/lib/utils';

/** Barra superior do layout com menu lateral: busca rápida e notificações. */
export function BarraSuperior({
  aoBuscar,
  atalhoBusca = 'Ctrl+K',
  className,
}: {
  aoBuscar: () => void;
  /** Combinação da busca rápida da pessoa (Meu perfil › Atalhos). */
  atalhoBusca?: string;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'h-15 shrink-0 items-center gap-3.5 border-b-(length:--border_w) border-line bg-surface px-6',
        className,
      )}
    >
      {/* Parece um campo, mas abre a busca rápida (rodada 3a, tela 4). */}
      <button
        type="button"
        onClick={aoBuscar}
        aria-keyshortcuts={atalhoBusca.replace('Ctrl', 'Control')}
        className="flex h-9.5 w-105 max-w-full items-center gap-2.5 rounded-m bg-bg px-3 text-left text-ink3 hover:text-ink2"
      >
        <Search aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          Buscar NFD, fornecedor, chave…
          <span className="sr-only"> (busca rápida)</span>
        </span>
        <Teclas combinacao={atalhoBusca} className="[&_kbd]:h-5 [&_kbd]:text-[0.7rem]" />
      </button>
      <div className="ml-auto flex items-center gap-1.5">
        <BotaoAjuda
          className="grid size-ctl place-items-center rounded-m text-ink2 hover:bg-surface2 hover:text-ink"
          classeIcone="size-4.5"
        />
        <Sininho
          className="grid size-ctl place-items-center rounded-m text-ink2 hover:bg-surface2 hover:text-ink"
          classeIcone="size-4.5"
        />
      </div>
    </header>
  );
}
