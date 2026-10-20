import { ChevronsUpDown, LogOut, Settings } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Avatar } from '@/client/components/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/client/components/ui/dropdown-menu';
import { useSair, type UsuarioLogado } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';

/** Onde as opções abrem: acima no fim do menu lateral, abaixo no topo, ao lado no trilho. */
const POSICAO_OPCOES = {
  lateral: { side: 'top', align: 'start' },
  topo: { side: 'bottom', align: 'end' },
  trilho: { side: 'right', align: 'end' },
} as const;

/**
 * Usuário logado, sempre junto do menu:
 * - lateral: no fim do menu, com foto, nome e cargo;
 * - topo e trilho do tablet: só a foto.
 * Ao clicar abre as opções Configurações e Sair.
 */
export function MenuUsuario({
  usuario,
  variante,
}: {
  usuario: UsuarioLogado;
  variante: 'lateral' | 'topo' | 'trilho';
}) {
  const navigate = useNavigate();
  const sair = useSair();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Conta de ${usuario.nome}`}
        className={cn(
          'flex items-center gap-2.5 rounded-m text-left text-sideink outline-offset-2 hover:bg-sidehover',
          variante === 'lateral' ? 'w-full px-1.5 py-2' : 'p-1',
        )}
      >
        <Avatar nome={usuario.nome} fotoUrl={usuario.fotoUrl} />
        {variante === 'lateral' && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[0.84rem] font-semibold text-white">
                {usuario.nome}
              </span>
              <span className="block truncate text-[0.75rem] text-sidemut">
                {usuario.cargo.nome}
              </span>
            </span>
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-sidemut" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent {...POSICAO_OPCOES[variante]}>
        <DropdownMenuLabel className="flex items-center gap-2.5">
          <Avatar nome={usuario.nome} fotoUrl={usuario.fotoUrl} />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[0.88rem] font-semibold text-ink">
              {usuario.nome}
            </span>
            <span className="block truncate text-[0.78rem] text-ink3">{usuario.email}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/perfil?aba=preferencias')}>
          <Settings aria-hidden />
          Configurações
        </DropdownMenuItem>
        <DropdownMenuItem disabled={sair.isPending} onSelect={() => sair.mutate()}>
          <LogOut aria-hidden />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
