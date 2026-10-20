import { ArrowDown, ArrowUp, Columns3 } from 'lucide-react';
import { Popover } from 'radix-ui';
import { COLUNAS_NOTAS, ROTULOS_COLUNAS_NOTAS, type ColunaNotas } from '@/shared/lista-notas';

/**
 * Colunas visíveis da tabela de notas e a ordem delas (botão "Colunas" da rodada 3a). Ficam na
 * URL e entram na visão salva; sem nada na URL, valem as de Meu perfil › Preferências.
 */
export function EscolherColunas({
  colunas,
  aoMudar,
}: {
  colunas: readonly ColunaNotas[];
  aoMudar: (colunas: ColunaNotas[]) => void;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Colunas"
        title="Colunas"
        className="grid size-ctl-s place-items-center rounded-m border-(length:--border_w) border-line bg-surface text-ink2 hover:text-ink"
      >
        <Columns3 aria-hidden className="size-4.5" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          aria-label="Colunas visíveis"
          className="z-50 min-w-60 rounded-l bg-surface p-2 text-ink shadow-[0_12px_32px_-8px_rgba(var(--shadow),0.35)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line"
        >
          <p className="t-label px-1.5 pb-1 text-ink3">Colunas visíveis</p>
          <EditorColunas colunas={colunas} aoMudar={aoMudar} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/**
 * Marca as colunas e muda a ordem com as setas (a NFD fica sempre na frente e ao menos uma outra
 * fica marcada). As escondidas aparecem depois das visíveis; marcada, a coluna vai para o fim.
 */
export function EditorColunas({
  colunas,
  aoMudar,
  desativado,
}: {
  colunas: readonly ColunaNotas[];
  aoMudar: (colunas: ColunaNotas[]) => void;
  desativado?: boolean;
}) {
  const escondidas = COLUNAS_NOTAS.filter((c) => !colunas.includes(c));

  function mover(indice: number, passo: -1 | 1) {
    const novas = [...colunas];
    [novas[indice], novas[indice + passo]] = [novas[indice + passo], novas[indice]];
    aoMudar(novas);
  }

  const botaoSeta =
    'grid size-7 place-items-center rounded-s text-ink2 hover:bg-surface2 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent';

  return (
    <ul className="grid gap-0.5">
      {[...colunas, ...escondidas].map((coluna, i) => {
        const marcada = i < colunas.length;
        const rotulo = ROTULOS_COLUNAS_NOTAS[coluna];
        return (
          <li key={coluna} className="flex items-center gap-1 rounded-m pl-1.5">
            <label className="flex flex-1 cursor-pointer items-center gap-2.5 py-1 text-[0.9rem] font-medium">
              <input
                type="checkbox"
                checked={marcada}
                disabled={desativado || (marcada && colunas.length === 1)}
                onChange={(e) =>
                  aoMudar(
                    e.target.checked ? [...colunas, coluna] : colunas.filter((c) => c !== coluna),
                  )
                }
                className="size-4 accent-(--primary)"
              />
              {rotulo}
            </label>
            {marcada && (
              <>
                <button
                  type="button"
                  aria-label={`Subir ${rotulo}`}
                  title="Subir"
                  disabled={desativado || i === 0}
                  onClick={() => mover(i, -1)}
                  className={botaoSeta}
                >
                  <ArrowUp aria-hidden className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Descer ${rotulo}`}
                  title="Descer"
                  disabled={desativado || i === colunas.length - 1}
                  onClick={() => mover(i, 1)}
                  className={botaoSeta}
                >
                  <ArrowDown aria-hidden className="size-4" />
                </button>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
