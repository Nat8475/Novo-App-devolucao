import { ChevronDown, Printer } from 'lucide-react';
import type { PropsAcoesDaNota } from '@/client/features/notas/acoes-da-nota';
import { Button } from '@/client/components/ui/button';
import { MenuImprimir } from './menu-imprimir';
import { opcoesDasNotas, usePodeImprimirNotas } from './opcoes-imprimir';

/** Ações no rodapé do detalhe da nota (computador e celular): Ficha 002 e etiquetas. */
export function AcoesNotaDocumentos({ nota }: PropsAcoesDaNota) {
  const pode = usePodeImprimirNotas();
  if (!pode) return null;
  return (
    <MenuImprimir
      opcoes={opcoesDasNotas([nota.id], false)}
      gatilho={
        <Button variant="secondary">
          <Printer aria-hidden />
          Imprimir
          <ChevronDown aria-hidden />
        </Button>
      }
    />
  );
}
