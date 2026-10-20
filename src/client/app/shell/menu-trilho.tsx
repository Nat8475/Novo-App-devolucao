import { NavLink } from 'react-router';
import { MenuFavoritos } from '@/client/features/visoes/visoes-favoritas';
import type { UsuarioLogado } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import { gruposVisiveis } from './itens-visiveis';
import { MenuUsuario } from './menu-usuario';

/**
 * Menu em trilho de ícones do tablet deitado (rodada 8, `3-lancamento-tablet-e-coletor.html`):
 * ícone e nome curto, alvos grandes para o toque e o usuário no fim. No computador, com o menu
 * recolhido (requisitos §16.1; rodada 2, "Lateral recolhido"), só os ícones: o nome aparece ao
 * passar o mouse.
 */
export function MenuTrilho({
  usuario,
  soIcones = false,
  className,
}: {
  usuario: UsuarioLogado;
  soIcones?: boolean;
  className?: string;
}) {
  const itens = gruposVisiveis(usuario.permissoes).flatMap((grupo) => grupo.itens);
  return (
    <aside
      className={cn('w-19 shrink-0 flex-col items-center bg-side py-2.5 text-sideink', className)}
    >
      <img
        src="/marca/selo-tb.png"
        alt="Transben"
        className="mb-2 w-11 rounded-m bg-white p-1"
        width={44}
        height={44}
      />
      <nav
        aria-label="Menu principal"
        className="flex min-h-0 w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto"
      >
        <MenuFavoritos
          permissoes={usuario.permissoes}
          visaoNotas={usuario.preferencias.visaoNotas}
          variante="trilho"
        />
        {itens.map(({ titulo, tituloCurto, caminho, icone: Icone }) => (
          <NavLink
            key={caminho}
            to={caminho}
            aria-label={titulo}
            title={titulo}
            className={({ isActive }) =>
              cn(
                'flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-[12px] text-[0.6rem] leading-tight no-underline',
                soIcones ? 'size-11' : 'h-13 w-14',
                isActive
                  ? 'bg-sideact font-semibold text-sideactink'
                  : 'text-sideink hover:bg-sidehover hover:text-white',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icone
                  aria-hidden
                  className={cn('size-5 shrink-0', isActive ? 'text-red' : 'text-sidemut')}
                />
                {!soIcones && <span aria-hidden>{tituloCurto}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-2 border-t border-white/12 pt-2.5">
        <MenuUsuario usuario={usuario} variante="trilho" />
      </div>
    </aside>
  );
}
