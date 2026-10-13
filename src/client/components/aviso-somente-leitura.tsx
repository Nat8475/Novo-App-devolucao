import { Aviso } from '@/client/components/ui/aviso';

/**
 * Tela aberta só para consulta (design.md, estado "Somente leitura"): quem tem "Consultar" vê
 * os cadastros, mas só altera com a permissão de cadastro.
 */
export function AvisoSomenteLeitura({ oQue, className }: { oQue: string; className?: string }) {
  return (
    <Aviso className={className}>
      <b>Somente leitura.</b> Seu cargo pode consultar {oQue}, mas não alterar. Para mudar algo,
      fale com o administrador.
    </Aviso>
  );
}
