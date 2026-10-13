import { cn } from '@/client/lib/utils';

/**
 * Número de dias que pode ficar vazio = "usar padrão" (rodada 3b, "Prazos").
 * `valor` null mostra o placeholder.
 */
export function CampoDias({
  id,
  valor,
  aoMudar,
  desabilitado,
  invalido,
  rotulo,
}: {
  id: string;
  valor: number | null;
  aoMudar: (valor: number | null) => void;
  desabilitado?: boolean;
  invalido?: boolean;
  rotulo?: string;
}) {
  return (
    <label
      className={cn(
        'flex h-ctl w-42 items-center gap-2 rounded-m border-(length:--border_w) border-line bg-surface px-3 focus-within:border-focus',
        desabilitado && 'bg-surface2 text-ink3',
        invalido && 'border-err',
      )}
    >
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        aria-label={rotulo}
        aria-invalid={invalido}
        disabled={desabilitado}
        placeholder="usar padrão"
        value={valor ?? ''}
        onChange={(e) => aoMudar(e.target.value === '' ? null : Number(e.target.value))}
        className="w-full min-w-0 border-0 bg-transparent text-ink tabular-nums outline-none placeholder:text-ink3"
      />
      <span className="text-[0.84rem] text-ink3">dias</span>
    </label>
  );
}
