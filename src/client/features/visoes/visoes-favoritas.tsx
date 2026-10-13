import { ChevronDown, Star } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import type { Permissao } from '@/shared/permissoes';
import { queryDaVisao } from '@/shared/visoes';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/client/components/ui/dropdown-menu';
import { useSalvarPreferencias } from '@/client/features/perfil/usar-preferencias';
import { cn } from '@/client/lib/utils';
import { useVisoes, type Visao } from './usar-visoes';

/** Quem pode ver a lista de notas (as mesmas permissões da API de visões). */
const PERMISSOES_NOTAS: Permissao[] = ['consultar', 'lancarNfd', 'lancamentoManual'];

/** Endereço da lista de notas já na visão. */
function caminhoDaVisao(visao: Pick<Visao, 'id' | 'filtros'>): string {
  return `/notas?${new URLSearchParams(queryDaVisao(visao.id, visao.filtros))}`;
}

/**
 * Visões que a pessoa fixou no menu (rodada 8, "Fixar no menu (favoritos)"), com o que fazer ao
 * abrir uma: a visão abre a lista de notas no modo dela (tabela ou quadro), como na aba.
 */
function useFavoritas(permissoes: readonly Permissao[], visaoNotas: Visao['layout']) {
  const podeVer = permissoes.some((p) => PERMISSOES_NOTAS.includes(p));
  const { data } = useVisoes(podeVer);
  const salvarPreferencias = useSalvarPreferencias();
  const { pathname } = useLocation();
  const [parametros] = useSearchParams();
  return {
    favoritas: podeVer ? (data?.visoes.filter((v) => v.favorito) ?? []) : [],
    ativa: (v: Visao) => pathname === '/notas' && parametros.get('visao') === String(v.id),
    aoAbrir: (v: Visao) => {
      if (v.layout !== visaoNotas) salvarPreferencias.mutate({ visaoNotas: v.layout });
    },
  };
}

type PropsFavoritas = {
  permissoes: readonly Permissao[];
  /** Modo da lista (tabela ou quadro) nas preferências da pessoa. */
  visaoNotas: Visao['layout'];
};

/**
 * Grupo "Favoritos" no topo do menu lateral (rodada 8, "Fixar no menu (favoritos)"): as visões
 * que a pessoa fixou, cada uma abre a lista de notas nela. Sem favoritos, o grupo não aparece.
 */
export function VisoesFavoritas({
  permissoes,
  visaoNotas,
  aoNavegar,
}: PropsFavoritas & { aoNavegar?: () => void }) {
  const { favoritas, ativa: estaAtiva, aoAbrir } = useFavoritas(permissoes, visaoNotas);
  if (!favoritas.length) return null;

  return (
    <div className="mt-3.5">
      <p className="px-2.5 pb-1.5 font-display text-[0.72rem] font-semibold tracking-[0.14em] text-sidemut uppercase">
        Favoritos
      </p>
      <ul className="flex flex-col gap-0.5">
        {favoritas.map((v) => {
          const ativa = estaAtiva(v);
          return (
            <li key={v.id}>
              <Link
                to={caminhoDaVisao(v)}
                aria-current={ativa ? 'page' : undefined}
                onClick={() => {
                  aoAbrir(v);
                  aoNavegar?.();
                }}
                className={cn(
                  'flex items-center gap-2.75 rounded-m px-2.5 py-2 text-[0.9rem] font-medium text-sideink no-underline',
                  aoNavegar && 'min-h-11',
                  ativa
                    ? 'bg-sideact font-semibold text-sideactink'
                    : 'hover:bg-sidehover hover:text-white',
                )}
              >
                <Star
                  aria-hidden
                  className={cn('size-4.5 shrink-0', ativa ? 'text-red' : 'text-sidemut')}
                />
                <span className="min-w-0 flex-1 truncate">{v.nome}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Favoritos no trilho do tablet e no menu do topo: um botão com estrela que abre a lista das
 * visões fixadas. Sem favoritos, o botão não aparece.
 */
export function MenuFavoritos({
  permissoes,
  visaoNotas,
  variante,
}: PropsFavoritas & { variante: 'trilho' | 'topo' }) {
  const navigate = useNavigate();
  const { favoritas, ativa, aoAbrir } = useFavoritas(permissoes, visaoNotas);
  if (!favoritas.length) return null;
  const algumaAtiva = favoritas.some(ativa);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Favoritos"
        title="Favoritos"
        className={cn(
          'shrink-0 rounded-m no-underline',
          variante === 'trilho'
            ? 'flex h-13 w-14 flex-col items-center justify-center gap-0.5 rounded-[12px] text-[0.6rem] leading-tight'
            : 'flex items-center gap-2 px-3 py-2 text-[0.9rem] font-medium whitespace-nowrap',
          algumaAtiva
            ? 'bg-sideact font-semibold text-sideactink'
            : 'text-sideink hover:bg-sidehover hover:text-white',
        )}
      >
        <Star
          aria-hidden
          className={cn(
            'shrink-0',
            variante === 'trilho' ? 'size-5' : 'size-4.5',
            algumaAtiva ? 'text-red' : 'text-sidemut',
          )}
        />
        <span
          aria-hidden={variante === 'trilho'}
          className={cn(variante === 'topo' && 'hidden xl:inline')}
        >
          Favoritos
        </span>
        {variante === 'topo' && <ChevronDown aria-hidden className="size-4" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side={variante === 'trilho' ? 'right' : 'bottom'}
        className="max-w-72"
      >
        <DropdownMenuLabel>Favoritos</DropdownMenuLabel>
        {favoritas.map((v) => (
          <DropdownMenuItem
            key={v.id}
            aria-current={ativa(v) ? 'page' : undefined}
            onSelect={() => {
              aoAbrir(v);
              void navigate(caminhoDaVisao(v));
            }}
          >
            <Star aria-hidden />
            <span className="min-w-0 flex-1 truncate">{v.nome}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
