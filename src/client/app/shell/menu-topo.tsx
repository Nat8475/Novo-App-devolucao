import { ChevronDown, Search } from 'lucide-react';
import { BotaoAjuda } from '@/client/features/ajuda/botao-ajuda';
import { Sininho } from '@/client/features/notificacoes/sininho';
import type { ComponentProps, ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/client/components/ui/dropdown-menu';
import type { UsuarioLogado } from '@/client/features/acesso/usar-sessao';
import { MenuFavoritos } from '@/client/features/visoes/visoes-favoritas';
import { cn } from '@/client/lib/utils';
import { gruposVisiveis } from './itens-visiveis';
import { MenuUsuario } from './menu-usuario';

/** Quantos itens ficam à mostra no topo; os demais vão para "Mais" (rodada 2). */
const ITENS_A_MOSTRA = 5;

const classeItem =
  'flex items-center gap-2 rounded-m px-3 py-2 text-[0.9rem] font-medium whitespace-nowrap no-underline';

/**
 * Menu no topo: marca, itens, busca, notificações e a foto do usuário. Compacto (modo recolhido,
 * rodada 2): barra mais baixa, só ícones. No modo oculto, desce por cima do conteúdo e leva o
 * alfinete em `acao`.
 */
export function MenuTopo({
  usuario,
  aoBuscar,
  compacto = false,
  acao,
  className,
  ...props
}: {
  usuario: UsuarioLogado;
  aoBuscar: () => void;
  compacto?: boolean;
  acao?: ReactNode;
  className?: string;
} & Omit<ComponentProps<'header'>, 'children'>) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const itens = gruposVisiveis(usuario.permissoes).flatMap((grupo) => grupo.itens);
  const aMostra = itens.slice(0, ITENS_A_MOSTRA);
  const mais = itens.slice(ITENS_A_MOSTRA);
  const maisAtivo = mais.some((item) => pathname.startsWith(item.caminho));

  return (
    <header
      className={cn(
        'shrink-0 items-center gap-1.5 bg-side px-4.5 text-sideink',
        compacto ? 'h-12' : 'h-15',
        className,
      )}
      {...props}
    >
      <img
        src="/marca/logo.png"
        alt="Transben"
        className="mr-3 h-8 rounded-s bg-white px-1.5 py-1"
        width={120}
        height={21}
      />

      <nav aria-label="Menu principal" className="flex min-w-0 items-center gap-1">
        <MenuFavoritos
          permissoes={usuario.permissoes}
          visaoNotas={usuario.preferencias.visaoNotas}
          variante="topo"
        />
        {aMostra.map(({ titulo, caminho, icone: Icone }) => (
          <NavLink
            key={caminho}
            to={caminho}
            title={compacto ? titulo : undefined}
            className={({ isActive }) =>
              cn(
                classeItem,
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
                  className={cn('size-4.5 shrink-0', isActive ? 'text-red' : 'text-sidemut')}
                />
                <span className={compacto ? 'sr-only' : 'hidden xl:inline'}>{titulo}</span>
              </>
            )}
          </NavLink>
        ))}

        {mais.length > 0 && (
          <>
            <span aria-hidden className="mx-1.5 h-6 w-px bg-white/14" />
            <DropdownMenu>
              <DropdownMenuTrigger
                className={cn(
                  classeItem,
                  maisAtivo
                    ? 'bg-sideact font-semibold text-sideactink'
                    : 'text-sideink hover:bg-sidehover hover:text-white',
                )}
              >
                Mais
                <ChevronDown aria-hidden className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {mais.map(({ titulo, caminho, icone: Icone }) => (
                  <DropdownMenuItem key={caminho} onSelect={() => navigate(caminho)}>
                    <Icone aria-hidden />
                    {titulo}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={aoBuscar}
          aria-keyshortcuts="Control+K"
          className="hidden h-8.5 w-50 items-center gap-2 rounded-m bg-white/8 px-2.5 text-left text-sidemut hover:text-white lg:flex"
        >
          <Search aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">
            Buscar…<span className="sr-only"> (busca rápida)</span>
          </span>
        </button>
        <button
          type="button"
          onClick={aoBuscar}
          aria-label="Busca rápida"
          aria-keyshortcuts="Control+K"
          className="grid size-ctl place-items-center rounded-m text-sideink hover:bg-sidehover hover:text-white lg:hidden"
        >
          <Search aria-hidden className="size-4" />
        </button>
        <BotaoAjuda
          className="grid size-ctl place-items-center rounded-m text-sideink hover:bg-sidehover hover:text-white"
          classeIcone="size-4"
        />
        <Sininho
          className="grid size-ctl place-items-center rounded-m text-sideink hover:bg-sidehover hover:text-white"
          classeIcone="size-4"
        />
        {acao}
        <MenuUsuario usuario={usuario} variante="topo" />
      </div>
    </header>
  );
}
