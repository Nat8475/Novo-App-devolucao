import { ChevronDown, Printer } from 'lucide-react';
import type { PropsAcoesEmLote } from '@/client/features/notas/acoes-em-lote';
import { MenuImprimir } from './menu-imprimir';
import { opcoesDasNotas, usePodeImprimirNotas } from './opcoes-imprimir';

/**
 * Ações em lote na barra das notas selecionadas (rodada 3a, tela 1): Ficha 002, relação de
 * notas e etiquetas das notas marcadas.
 */
export function AcoesLoteDocumentos({ notas }: PropsAcoesEmLote) {
  const pode = usePodeImprimirNotas();
  if (!pode || !notas.length) return null;
  return (
    <MenuImprimir
      opcoes={opcoesDasNotas(
        notas.map((n) => n.id),
        true,
      )}
      gatilho={
        <button
          type="button"
          className="inline-flex h-ctl-s items-center gap-2 rounded-m bg-white/12 px-3 text-[0.84rem] font-semibold hover:bg-white/20"
        >
          <Printer aria-hidden className="size-4" />
          Imprimir
          <ChevronDown aria-hidden className="size-4" />
        </button>
      }
    />
  );
}
