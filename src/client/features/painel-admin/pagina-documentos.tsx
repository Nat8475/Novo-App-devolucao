import { PaginaEmConstrucao } from '@/client/app/pagina-em-construcao';

/**
 * Visual dos documentos (requisitos §12 e §17): papel timbrado, texto do comunicado e etiquetas.
 * Encaixe da Fase 2: Documentos.
 */
export function PaginaDocumentos() {
  return <PaginaEmConstrucao titulo="Documentos impressos" fase={2} />;
}
