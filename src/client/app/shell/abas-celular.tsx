import { NavLink } from 'react-router';
import type { Permissao } from '@/shared/permissoes';
import { cn } from '@/client/lib/utils';
import { abasVisiveis } from './itens-visiveis';

const COLUNAS: Record<number, string> = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' };

/**
 * Barra de abas embaixo do celular (design.md §14; rodada 7, `4-celular-consulta.html`): Notas,
 * Transferências, Conferência e Avisos, com ícone e nome; a aba da tela aberta fica destacada.
 * Fica no fim da coluna do layout (o conteúdo rola acima dela, sem ficar coberto) e deixa a área
 * segura do iPhone livre embaixo.
 */
export function AbasCelular({
  permissoes,
  className,
}: {
  permissoes: readonly Permissao[];
  className?: string;
}) {
  const abas = abasVisiveis(permissoes);
  return (
    <nav
      aria-label="Abas"
      className={cn(
        COLUNAS[abas.length] ?? 'grid-cols-4',
        'shrink-0 border-t-(length:--border_w) border-line bg-surface px-1 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))]',
        className,
      )}
    >
      {abas.map(({ titulo, caminho, icone: Icone }) => (
        <NavLink
          key={caminho}
          to={caminho}
          className={({ isActive }) =>
            cn(
              'flex min-h-12 flex-col items-center justify-center gap-0.75 rounded-m text-[0.7rem] leading-tight tracking-[-0.01em] no-underline',
              isActive
                ? 'font-bold text-primary [[data-tema=escuro]_&]:text-ink'
                : 'text-ink3 hover:text-ink',
            )
          }
        >
          <Icone aria-hidden className="size-5.5 shrink-0" />
          <span className="max-w-full truncate">{titulo}</span>
        </NavLink>
      ))}
    </nav>
  );
}
