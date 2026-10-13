import { X } from 'lucide-react';
import { cn } from '@/client/lib/utils';

type Opcao = { valor: number; rotulo: string; detalhe?: string };

/**
 * Vários itens em "chips" com uma lista para adicionar (rodada 3b: comerciais do
 * fornecedor, fornecedores do comercial). As opções escolhidas somem da lista.
 */
export function SelecaoMultipla({
  id,
  opcoes,
  valor,
  aoMudar,
  rotuloAdicionar,
  desabilitado,
  aoAbrir,
}: {
  id: string;
  opcoes: Opcao[];
  valor: number[];
  aoMudar: (valor: number[]) => void;
  rotuloAdicionar: string;
  desabilitado?: boolean;
  /** Chamado ao entrar na lista (ex.: recarregar as opções, que podem ter mudado em outra aba). */
  aoAbrir?: () => void;
}) {
  const escolhidas: Opcao[] = valor.map(
    (v) => opcoes.find((o) => o.valor === v) ?? { valor: v, rotulo: `#${v}` },
  );
  const disponiveis = opcoes.filter((o) => !valor.includes(o.valor));

  return (
    <div
      className={cn(
        'flex min-h-ctl flex-wrap items-center gap-1.5 rounded-m border-(length:--border_w) border-line bg-surface px-2 py-1.25 focus-within:border-focus',
        desabilitado && 'bg-surface2',
      )}
    >
      {escolhidas.map((o) => (
        <span
          key={o.valor}
          className="inline-flex h-6.5 max-w-full items-center gap-1.5 rounded-s border border-line bg-surface2 pr-1.5 pl-2.5 text-[0.84rem] text-ink"
        >
          <span className="truncate">
            {o.rotulo}
            {'detalhe' in o && o.detalhe && (
              <span className="ml-1.5 text-[0.76rem] text-ink3 tabular-nums">{o.detalhe}</span>
            )}
          </span>
          {!desabilitado && (
            <button
              type="button"
              aria-label={`Remover ${o.rotulo}`}
              onClick={() => aoMudar(valor.filter((v) => v !== o.valor))}
              className="grid size-4.5 shrink-0 place-items-center rounded-s text-ink3 hover:text-ink"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          )}
        </span>
      ))}
      {!desabilitado && disponiveis.length > 0 && (
        <select
          id={id}
          aria-label={rotuloAdicionar}
          value=""
          onFocus={aoAbrir}
          onChange={(e) => e.target.value && aoMudar([...valor, Number(e.target.value)])}
          className="h-7 min-w-40 flex-1 border-0 bg-transparent px-1 text-ink3 outline-none"
        >
          <option value="">{rotuloAdicionar}</option>
          {disponiveis.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.detalhe ? `${o.rotulo} · ${o.detalhe}` : o.rotulo}
            </option>
          ))}
        </select>
      )}
      {!desabilitado && disponiveis.length === 0 && escolhidas.length === 0 && (
        <span className="px-1 text-[0.84rem] text-ink3">Nenhuma opção disponível.</span>
      )}
    </div>
  );
}
