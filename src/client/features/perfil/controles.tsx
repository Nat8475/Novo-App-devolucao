import { Lock } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { cn } from '@/client/lib/utils';

/** Escolha entre poucas opções, lado a lado (rodada 3c, "seg"). */
export function Segmentado<T extends string>({
  rotulo,
  valor,
  opcoes,
  aoMudar,
  desativado,
}: {
  rotulo: string;
  valor: T;
  opcoes: readonly { valor: T; rotulo: string }[];
  aoMudar: (valor: T) => void;
  desativado?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={rotulo}
      className="inline-flex flex-wrap rounded-m border-(length:--border_w) border-line bg-surface p-0.75"
    >
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          disabled={desativado}
          onClick={() => valor !== o.valor && aoMudar(o.valor)}
          className={cn(
            'h-[calc(var(--ctl)-10px)] rounded-s px-3 text-[0.84rem] font-semibold disabled:cursor-wait',
            valor === o.valor
              ? 'bg-surface2 text-ink shadow-[inset_0_0_0_1px_var(--line)]'
              : 'text-ink2 hover:text-ink',
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

/**
 * Linha de uma preferência: nome e explicação à esquerda, controle à direita. Travada pelo
 * Admin, mostra o valor com o cadeado no lugar do controle.
 */
export function LinhaPreferencia({
  rotulo,
  dica,
  travada,
  valorTravado,
  children,
}: {
  rotulo: string;
  dica?: string;
  travada?: boolean;
  /** Como o valor travado aparece ("Reduzidas"). */
  valorTravado?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-(length:--border_w) border-line2 py-3.5 last:border-b-0"
    >
      <div className="w-48 shrink-0">
        <p id={id} className="text-[0.9rem] font-semibold text-ink">
          {rotulo}
        </p>
        {dica && <p className="text-[0.78rem] leading-snug text-ink3">{dica}</p>}
      </div>
      <div className="min-w-0 flex-1">
        {travada ? (
          <span className="inline-flex items-center gap-1.5 text-[0.84rem] text-ink3">
            <Lock aria-hidden className="size-3.5" />
            {valorTravado ? `${valorTravado} para todos ` : ''}(definido pelo Admin)
          </span>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
