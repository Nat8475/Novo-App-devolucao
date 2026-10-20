import { HoverCard } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { formatarMoeda, formatarNumeroNota } from '@/shared/formatacao';
import { SituacaoNota } from '@/client/components/situacao';
import { useSessao } from '@/client/features/acesso/usar-sessao';
import { useNota } from './usar-notas';

/**
 * Prévia da NFD ao passar o mouse no número (requisitos §16.2): fornecedor, NF de origem, valor,
 * itens e motivo. Só busca a nota quando a prévia abre; desligada em Meu perfil, não aparece.
 */
export function PreviaNota({ id, children }: { id: number; children: ReactNode }) {
  const { data: usuario } = useSessao();
  const [aberta, setAberta] = useState(false);
  const { data: nota } = useNota(aberta ? id : null);
  if (!usuario?.preferencias.previaNota) return children;

  return (
    <HoverCard.Root openDelay={400} closeDelay={100} open={aberta} onOpenChange={setAberta}>
      <HoverCard.Trigger asChild>{children}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="right"
          align="start"
          sideOffset={8}
          data-testid="previa-nota"
          className="z-50 w-72 rounded-m border-(length:--border_w) border-line bg-surface p-3.5 text-[0.84rem] text-ink2 shadow-[0_12px_32px_-10px_rgba(var(--shadow),0.35)]"
        >
          {!nota ? (
            <p className="text-ink3">Carregando…</p>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <SituacaoNota status={nota.status} />
                <span className="ml-auto font-semibold text-ink tabular-nums">
                  {formatarMoeda(nota.valorCentavos)}
                </span>
              </div>
              <p className="mt-2 font-semibold text-ink">{nota.fornecedor.razaoSocial}</p>
              <p>
                NF de origem {nota.nfOrigem ? formatarNumeroNota(nota.nfOrigem.numero) : '—'} ·{' '}
                {nota.itens.length} {nota.itens.length === 1 ? 'item' : 'itens'}
              </p>
              {nota.motivo && <p className="mt-1 line-clamp-2 text-ink3">{nota.motivo}</p>}
            </>
          )}
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
