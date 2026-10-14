import { Printer } from 'lucide-react';
import type { ReactNode } from 'react';
import { enderecoDocumento } from '@/shared/documentos';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/client/components/ui/dropdown-menu';
import type { OpcaoImprimir } from './opcoes-imprimir';

/** Botão "Imprimir" com o menu dos documentos (cada um abre numa aba nova). */
export function MenuImprimir({ opcoes, gatilho }: { opcoes: OpcaoImprimir[]; gatilho: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{gatilho}</DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {opcoes.map((o) => (
          <DropdownMenuItem key={o.rotulo} asChild>
            <a href={enderecoDocumento(o.pedido)} target="_blank" rel="noopener">
              <Printer aria-hidden />
              {o.rotulo}
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
