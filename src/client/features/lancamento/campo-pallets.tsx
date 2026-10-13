import { Minus, Plus } from 'lucide-react';
import { Campo } from '@/client/components/ui/campo';

/**
 * Quantidade de pallets com − e + grandes para o toque (rodada 8, tablet e coletor). Vazio é
 * "não informado"; o − no 1 volta a vazio.
 */
export function CampoPallets({
  id,
  valor,
  aoMudar,
  erro,
}: {
  id: string;
  valor: string;
  aoMudar: (valor: string) => void;
  erro?: string;
}) {
  const numero = /^\d+$/.test(valor.trim()) ? Number(valor.trim()) : null;
  const botao =
    'grid w-12 shrink-0 place-items-center text-ink2 hover:bg-surface2 disabled:text-ink3 disabled:hover:bg-transparent';
  return (
    <Campo id={id} rotulo="Pallets" erro={erro}>
      <div className="flex h-12 overflow-hidden rounded-m border-(length:--border_w) border-line bg-surface has-[input:focus-visible]:border-focus has-[input[aria-invalid=true]]:border-err">
        <button
          type="button"
          aria-label="Menos um pallet"
          disabled={!numero}
          onClick={() => aoMudar(numero && numero > 1 ? String(numero - 1) : '')}
          className={botao}
        >
          <Minus aria-hidden className="size-4.5" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          value={valor}
          aria-invalid={Boolean(erro)}
          onChange={(e) => aoMudar(e.target.value)}
          className="min-w-0 flex-1 border-x border-line bg-transparent text-center text-[1.1rem] font-bold text-ink tabular-nums"
        />
        <button
          type="button"
          aria-label="Mais um pallet"
          disabled={numero !== null && numero >= 999}
          onClick={() => aoMudar(String((numero ?? 0) + 1))}
          className={botao}
        >
          <Plus aria-hidden className="size-4.5" />
        </button>
      </div>
    </Campo>
  );
}
