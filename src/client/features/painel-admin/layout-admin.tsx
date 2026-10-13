import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { SemPermissao } from '@/client/features/acesso/requer-permissao';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { cn } from '@/client/lib/utils';
import { GRUPOS_ADMIN } from './secoes';

/** Painel Admin: navegação das seções à esquerda e a seção aberta à direita (rodada 3c). */
export function LayoutAdmin() {
  const { data: usuario } = useSessao();
  const { pathname } = useLocation();
  const permissoes = usuario?.permissoes ?? [];

  const grupos = GRUPOS_ADMIN.map((grupo) => ({
    ...grupo,
    secoes: grupo.secoes.filter((secao) => permissoes.includes(secao.permissao)),
  })).filter((grupo) => grupo.secoes.length > 0);
  const primeira = grupos[0]?.secoes[0];

  if (pathname === '/painel-admin' || pathname === '/painel-admin/') {
    return primeira ? (
      <Navigate to={primeira.caminho} replace />
    ) : (
      <SemPermissao permissao="painelAdmin" cargo={usuario?.cargo.nome ?? ''} />
    );
  }

  return (
    <div>
      <h1 className="t-display text-title">Painel Admin</h1>
      <p className="mt-1.5 text-ink2">Configurações que valem para todos os usuários.</p>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start">
        <nav
          aria-label="Seções do Painel Admin"
          className="shrink-0 rounded-l border-(length:--border_w) border-line bg-surface p-2.5 lg:w-57"
        >
          {grupos.map((grupo) => (
            <div key={grupo.titulo} className="mb-2 last:mb-0">
              <p className="t-label px-2.5 pt-2 pb-1.5">{grupo.titulo}</p>
              <ul className="flex flex-col gap-0.5">
                {grupo.secoes.map(({ titulo, caminho, icone: Icone }) => (
                  <li key={caminho}>
                    <NavLink
                      to={caminho}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-m px-2.5 py-2 text-[0.9rem] font-medium text-ink2 no-underline',
                          isActive
                            ? 'bg-sel font-semibold text-ink'
                            : 'hover:bg-surface2 hover:text-ink',
                        )
                      }
                    >
                      <Icone aria-hidden className="size-4.5 shrink-0 text-ink3" />
                      {titulo}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="min-w-0 flex-1">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
