import type { ComponentProps, ReactNode } from 'react';
import { NavLink } from 'react-router';
import type { UsuarioLogado } from '@/client/features/acesso/usar-sessao';
import { VisoesFavoritas } from '@/client/features/visoes/visoes-favoritas';
import { cn } from '@/client/lib/utils';
import { gruposVisiveis } from './itens-visiveis';
import { MenuUsuario } from './menu-usuario';

/**
 * Menu lateral expandido, com o usuário no fim (rodada 2). No tablet vira o trilho de ícones e
 * no coletor a gaveta do ☰ (rodada 8), que usa o mesmo conteúdo.
 * No modo recolhido usa o trilho só com ícones; no oculto, o mesmo menu abre por cima do
 * conteúdo (`app-shell.tsx`), com o alfinete em `acao`.
 */
export function MenuLateral({
  usuario,
  acao,
  className,
  ...props
}: {
  usuario: UsuarioLogado;
  acao?: ReactNode;
  className?: string;
} & Omit<ComponentProps<'aside'>, 'children'>) {
  return (
    <aside
      className={cn('w-63 shrink-0 flex-col bg-side px-3 pt-4.5 pb-3.5 text-sideink', className)}
      {...props}
    >
      <ConteudoMenuLateral usuario={usuario} acao={acao} />
    </aside>
  );
}

/**
 * Logo, grupos do menu e o usuário no fim. Na gaveta, `aoNavegar` fecha ao escolher uma tela e os
 * itens ficam com pelo menos 44 px de altura para o toque (design.md §14).
 */
export function ConteudoMenuLateral({
  usuario,
  aoNavegar,
  acao,
}: {
  usuario: UsuarioLogado;
  aoNavegar?: () => void;
  /** Botão no alto, ao lado da logo (o alfinete do menu oculto). */
  acao?: ReactNode;
}) {
  return (
    <>
      <div className="flex min-h-11 items-center px-1.5 pb-1">
        <img
          src="/marca/logo.png"
          alt="Transben"
          className="h-9 rounded-s bg-white px-2 py-1"
          width={150}
          height={26}
        />
        {acao && <span className="ml-auto">{acao}</span>}
      </div>
      <p className="px-1.5 pt-3 font-display text-[0.84rem] font-bold tracking-[0.08em] whitespace-nowrap text-white uppercase">
        Controle de devoluções
      </p>

      <nav aria-label="Menu principal" className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        <VisoesFavoritas
          permissoes={usuario.permissoes}
          visaoNotas={usuario.preferencias.visaoNotas}
          aoNavegar={aoNavegar}
        />
        {gruposVisiveis(usuario.permissoes).map((grupo) => (
          <div key={grupo.titulo} className="mt-3.5">
            <p className="px-2.5 pb-1.5 font-display text-[0.72rem] font-semibold tracking-[0.14em] text-sidemut uppercase">
              {grupo.titulo}
            </p>
            <ul className="flex flex-col gap-0.5">
              {grupo.itens.map(({ titulo, caminho, icone: Icone }) => (
                <li key={caminho}>
                  <NavLink
                    to={caminho}
                    onClick={aoNavegar}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.75 rounded-m px-2.5 py-2 text-[0.9rem] font-medium whitespace-nowrap text-sideink no-underline',
                        aoNavegar && 'min-h-11',
                        isActive
                          ? 'bg-sideact font-semibold text-sideactink'
                          : 'hover:bg-sidehover hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icone
                          aria-hidden
                          className={cn(
                            'size-4.5 shrink-0',
                            isActive ? 'text-red' : 'text-sidemut',
                          )}
                        />
                        <span className="flex-1">{titulo}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-2 border-t border-white/12 pt-2.5">
        <MenuUsuario usuario={usuario} variante="lateral" />
      </div>
    </>
  );
}
