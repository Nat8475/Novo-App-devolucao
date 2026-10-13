import { Star } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router';
import type { Permissao } from '@/shared/permissoes';
import { queryDaVisao } from '@/shared/visoes';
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
 * Grupo "Favoritos" no topo do menu lateral (rodada 8, "Fixar no menu (favoritos)"): as visões
 * que a pessoa fixou, cada uma abre a lista de notas nela. Sem favoritos, o grupo não aparece.
 */
export function VisoesFavoritas({
  permissoes,
  visaoNotas,
  aoNavegar,
}: {
  permissoes: readonly Permissao[];
  /** Modo da lista (tabela ou quadro) nas preferências da pessoa. */
  visaoNotas: Visao['layout'];
  aoNavegar?: () => void;
}) {
  const podeVer = permissoes.some((p) => PERMISSOES_NOTAS.includes(p));
  const { data } = useVisoes(podeVer);
  const salvarPreferencias = useSalvarPreferencias();
  const { pathname } = useLocation();
  const [parametros] = useSearchParams();
  const favoritas = podeVer ? (data?.visoes.filter((v) => v.favorito) ?? []) : [];
  if (!favoritas.length) return null;

  return (
    <div className="mt-3.5">
      <p className="px-2.5 pb-1.5 font-display text-[0.72rem] font-semibold tracking-[0.14em] text-sidemut uppercase">
        Favoritos
      </p>
      <ul className="flex flex-col gap-0.5">
        {favoritas.map((v) => {
          const ativa = pathname === '/notas' && parametros.get('visao') === String(v.id);
          return (
            <li key={v.id}>
              <Link
                to={caminhoDaVisao(v)}
                aria-current={ativa ? 'page' : undefined}
                onClick={() => {
                  // Como na aba: a visão abre no modo dela (tabela ou quadro).
                  if (v.layout !== visaoNotas) salvarPreferencias.mutate({ visaoNotas: v.layout });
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
