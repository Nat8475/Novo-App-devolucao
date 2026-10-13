import { cn } from '@/client/lib/utils';

/** Abas com contador e traço vermelho na ativa (rodada 2, "visões"). */
export function Abas<T extends string>({
  abas,
  ativa,
  aoTrocar,
  rotulo,
}: {
  abas: { valor: T; titulo: string; contador?: number }[];
  ativa: T;
  aoTrocar: (valor: T) => void;
  rotulo: string;
}) {
  return (
    <div role="tablist" aria-label={rotulo} className="flex gap-0.5 border-b border-line">
      {abas.map(({ valor, titulo, contador }) => {
        const selecionada = valor === ativa;
        return (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={selecionada}
            onClick={() => aoTrocar(valor)}
            className={cn(
              'relative inline-flex items-center gap-2 px-3.5 pt-2.5 pb-3 text-[0.9rem] font-semibold',
              selecionada
                ? 'text-ink after:absolute after:inset-x-2.5 after:-bottom-px after:h-0.75 after:rounded-t-[3px] after:bg-red'
                : 'text-ink2 hover:text-ink',
            )}
          >
            {titulo}
            {contador !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.75 py-px text-[0.78rem] font-medium tabular-nums',
                  selecionada ? 'bg-primary text-onprimary' : 'bg-surface2 text-ink3',
                )}
              >
                {contador}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
