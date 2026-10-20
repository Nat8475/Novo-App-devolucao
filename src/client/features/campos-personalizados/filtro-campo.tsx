import { cn } from '@/client/lib/utils';
import { useCamposPersonalizados } from './usar-campos';

const classe = (ativo: boolean) =>
  cn(
    'h-ctl-s max-w-48 rounded-m border-(length:--border_w) px-2.5 text-[0.84rem] font-semibold',
    ativo ? 'border-primary bg-primary text-onprimary' : 'border-line bg-surface text-ink2',
  );

/**
 * Filtro da lista de notas por campo personalizado da NFD (requisitos §17): escolhe o campo e o
 * valor; os dois ficam na URL (`campo`, `valorCampo`). Sem campos ativos, não aparece.
 */
export function FiltroCampo({
  campo,
  valor,
  aoMudar,
}: {
  campo?: number;
  valor?: string;
  aoMudar: (mudanca: { campo?: number; valorCampo?: string }) => void;
}) {
  const { data } = useCamposPersonalizados('nota');
  const campos = (data ?? []).filter((c) => c.ativo || c.id === campo);
  const escolhido = campos.find((c) => c.id === campo);
  if (!campos.length) return null;

  const ativo = Boolean(escolhido && valor);
  const aplicar = (v: string) => aoMudar({ campo, valorCampo: v.trim() || undefined });

  return (
    <span className="flex items-center gap-1.5">
      <select
        aria-label="Campo personalizado"
        className={classe(ativo)}
        value={campo ?? ''}
        onChange={(e) =>
          aoMudar({ campo: Number(e.target.value) || undefined, valorCampo: undefined })
        }
      >
        <option value="">Campo: nenhum</option>
        {campos.map((c) => (
          <option key={c.id} value={c.id}>
            Campo: {c.nome}
          </option>
        ))}
      </select>
      {escolhido &&
        (escolhido.tipo === 'lista' || escolhido.tipo === 'sim-nao' ? (
          <select
            aria-label={`Valor de ${escolhido.nome}`}
            className={classe(ativo)}
            value={valor ?? ''}
            onChange={(e) => aplicar(e.target.value)}
          >
            <option value="">Qualquer valor</option>
            {(escolhido.tipo === 'lista' ? escolhido.opcoes : ['Sim', 'Não']).map((o) => (
              <option
                key={o}
                value={escolhido.tipo === 'sim-nao' ? (o === 'Sim' ? 'sim' : 'nao') : o}
              >
                {o}
              </option>
            ))}
          </select>
        ) : (
          <input
            aria-label={`Valor de ${escolhido.nome}`}
            type={
              escolhido.tipo === 'data' ? 'date' : escolhido.tipo === 'numero' ? 'number' : 'search'
            }
            placeholder="Valor"
            // Sem estado: recria a entrada quando o valor da URL muda.
            key={`${campo}-${valor ?? ''}`}
            defaultValue={valor ?? ''}
            onBlur={(e) =>
              e.currentTarget.value !== (valor ?? '') && aplicar(e.currentTarget.value)
            }
            onKeyDown={(e) => e.key === 'Enter' && aplicar(e.currentTarget.value)}
            className="h-ctl-s w-36 rounded-m border-(length:--border_w) border-line bg-surface px-2.5 text-[0.84rem] focus-visible:border-focus"
          />
        ))}
    </span>
  );
}
