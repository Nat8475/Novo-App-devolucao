import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import {
  blocoPorId,
  blocosDoUsuario,
  PERIODOS_DASHBOARD,
  periodoDoUsuario,
  preferenciaDosBlocos,
  ROTULOS_PERIODO,
  type IdBloco,
  type PeriodoDashboard,
} from '@/shared/dashboard';
import { moverItem } from '@/shared/ordem';
import { Button } from '@/client/components/ui/button';
import { Campo, Selecao } from '@/client/components/ui/campo';
import { AlcaArrastar, useListaOrdenavel } from '@/client/components/ui/lista-ordenavel';
import { PainelLateral } from '@/client/components/ui/painel-lateral';
import { useSalvarPreferencias } from '@/client/features/perfil/usar-preferencias';

type Preferencia = { blocos: string[] | null; periodo: string | null };

/**
 * Editar painel (rodada 5, tela 3; requisitos §16.2): cada usuário escolhe os blocos, a ordem e o
 * período padrão. Fica na preferência `dashboard`. A ordem muda arrastando ou pelas setas (estas
 * funcionam no teclado e no toque).
 */
export function EditarPainel({
  aberto,
  aoFechar,
  preferencia,
}: {
  aberto: boolean;
  aoFechar: () => void;
  preferencia: Preferencia | undefined;
}) {
  const salvar = useSalvarPreferencias();
  const [blocos, setBlocos] = useState(() => blocosDoUsuario(preferencia?.blocos));
  const [periodo, setPeriodo] = useState<PeriodoDashboard>(() =>
    periodoDoUsuario(preferencia?.periodo),
  );

  const arrastar = useListaOrdenavel();
  const mover = (de: number, para: number) => setBlocos(moverItem(blocos, de, para));

  function alternar(id: IdBloco) {
    setBlocos(blocos.map((b) => (b.id === id ? { ...b, ligado: !b.ligado } : b)));
  }

  async function gravar(valor: Preferencia) {
    await salvar.mutateAsync({ dashboard: valor });
    aoFechar();
  }

  return (
    <PainelLateral
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Editar painel"
      rodape={
        <>
          <Button
            disabled={salvar.isPending}
            onClick={() =>
              void gravar({ blocos: preferenciaDosBlocos(blocos), periodo }).catch(() => null)
            }
          >
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button
            variant="ghost"
            disabled={salvar.isPending}
            onClick={() => void gravar({ blocos: null, periodo: null }).catch(() => null)}
          >
            Restaurar padrão
          </Button>
        </>
      }
    >
      <p className="t-caption -mt-2 mb-4 text-ink3">
        Só para você. Arraste ou use as setas para mudar a ordem.
      </p>
      <Campo id="dashboard-periodo" rotulo="Período padrão">
        <Selecao
          id="dashboard-periodo"
          value={periodo}
          onChange={(e) => setPeriodo(e.target.value as PeriodoDashboard)}
        >
          {PERIODOS_DASHBOARD.map((p) => (
            <option key={p} value={p}>
              {ROTULOS_PERIODO[p]}
            </option>
          ))}
        </Selecao>
      </Campo>
      <div className="t-label mt-5 mb-2">Blocos · {blocos.length} disponíveis</div>
      <ul className="flex flex-col gap-1.5">
        {blocos.map((b, i) => {
          const bloco = blocoPorId(b.id);
          return (
            <li
              key={b.id}
              {...arrastar.item(
                i,
                mover,
                b.ligado
                  ? 'flex items-center gap-2 rounded-m border-(length:--border_w) border-line bg-surface px-2.5 py-1.5 text-[0.875rem]'
                  : 'flex items-center gap-2 rounded-m border-(length:--border_w) border-line bg-surface2 px-2.5 py-1.5 text-[0.875rem] text-ink3',
              )}
            >
              <AlcaArrastar rotulo={bloco.titulo} />
              <input
                id={`bloco-${b.id}`}
                type="checkbox"
                checked={b.ligado}
                onChange={() => alternar(b.id)}
              />
              <label htmlFor={`bloco-${b.id}`} className="min-w-0 flex-1 truncate">
                {bloco.titulo}
              </label>
              <small className="text-[0.75rem] text-ink3">
                {bloco.visao === 'situacao' ? 'Situação' : 'Análise'}
              </small>
              <button
                type="button"
                aria-label={`Subir ${bloco.titulo}`}
                disabled={i === 0}
                onClick={() => mover(i, i - 1)}
                className="grid size-7 place-items-center rounded-s text-ink2 hover:bg-surface2 disabled:opacity-30"
              >
                <ArrowUp aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Descer ${bloco.titulo}`}
                disabled={i === blocos.length - 1}
                onClick={() => mover(i, i + 1)}
                className="grid size-7 place-items-center rounded-s text-ink2 hover:bg-surface2 disabled:opacity-30"
              >
                <ArrowDown aria-hidden className="size-4" />
              </button>
            </li>
          );
        })}
      </ul>
      {salvar.error && (
        <p role="alert" className="mt-3 text-[0.9rem] font-medium text-err">
          {salvar.error.message}
        </p>
      )}
    </PainelLateral>
  );
}
