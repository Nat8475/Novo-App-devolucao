import { Check, Columns3 } from 'lucide-react';
import { DropdownMenu as Primitivo } from 'radix-ui';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/client/components/ui/dropdown-menu';
import { COLUNAS_NOTAS, ROTULOS_COLUNAS_NOTAS, type ColunaNotas } from '@/shared/lista-notas';

/**
 * Colunas visíveis da tabela de notas (botão "Colunas" da rodada 3a). Ficam na URL e entram na
 * visão salva. A NFD aparece sempre e ao menos uma outra fica marcada.
 */
export function EscolherColunas({
  colunas,
  aoMudar,
}: {
  /** `undefined` = todas. */
  colunas: ColunaNotas[] | undefined;
  aoMudar: (colunas: ColunaNotas[] | undefined) => void;
}) {
  const visiveis = colunas ?? [...COLUNAS_NOTAS];

  function alternar(coluna: ColunaNotas, marcar: boolean) {
    const novas = COLUNAS_NOTAS.filter((c) => (c === coluna ? marcar : visiveis.includes(c)));
    if (!novas.length) return;
    aoMudar(novas.length === COLUNAS_NOTAS.length ? undefined : novas);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Colunas"
        title="Colunas"
        className="grid size-ctl-s place-items-center rounded-m border-(length:--border_w) border-line bg-surface text-ink2 hover:text-ink"
      >
        <Columns3 aria-hidden className="size-4.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="t-label text-ink3">Colunas visíveis</DropdownMenuLabel>
        {COLUNAS_NOTAS.map((coluna) => {
          const marcada = visiveis.includes(coluna);
          return (
            <Primitivo.CheckboxItem
              key={coluna}
              checked={marcada}
              disabled={marcada && visiveis.length === 1}
              onSelect={(e) => e.preventDefault()}
              onCheckedChange={(marcar) => alternar(coluna, marcar === true)}
              className="flex cursor-pointer items-center gap-2.5 rounded-m px-2.5 py-1.5 text-[0.9rem] font-medium text-ink outline-none select-none data-[disabled]:opacity-50 data-[highlighted]:bg-surface2"
            >
              <span
                className="grid size-4 place-items-center rounded-s border-(length:--border_w) border-line data-[on=true]:border-primary data-[on=true]:bg-primary data-[on=true]:text-onprimary"
                data-on={marcada}
              >
                {marcada && <Check aria-hidden className="size-3" />}
              </span>
              {ROTULOS_COLUNAS_NOTAS[coluna]}
            </Primitivo.CheckboxItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
