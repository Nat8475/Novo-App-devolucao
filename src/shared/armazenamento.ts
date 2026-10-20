/**
 * Armazenamento de arquivos no R2 (requisitos §17 "Armazenamento" e §18.2): espaço usado por tipo
 * de arquivo e aviso a partir de 80% do limite do plano grátis.
 */

/** Limite do R2 no plano grátis (requisitos §18.2): 10 GB. */
export const LIMITE_R2_BYTES = 10 * 1000 ** 3;

/** A partir desta fração do limite, o Painel Admin avisa (requisitos §17). */
export const AVISO_ARMAZENAMENTO = 0.8;

/**
 * Tipos de arquivo pela pasta do R2 (início da chave: `foto/…`, `comprovante/…`). A ordem é a da
 * tela; o que não casar com nenhuma pasta entra em "Outros".
 */
export const CATEGORIAS_ARMAZENAMENTO = [
  { categoria: 'fotos', nome: 'Fotos', pastas: ['foto/'] },
  { categoria: 'comprovantes', nome: 'Comprovantes de entrega', pastas: ['comprovante/'] },
  { categoria: 'comunicados', nome: 'Comunicados', pastas: ['comunicado/'] },
  { categoria: 'relatorios', nome: 'PDFs de relatório', pastas: ['relatorio/', 'relatorios/'] },
  { categoria: 'assinaturas', nome: 'Assinaturas', pastas: ['assinatura/'] },
  { categoria: 'documentos', nome: 'Papel timbrado', pastas: ['documentos/'] },
] as const;

export type CategoriaArmazenamento =
  (typeof CATEGORIAS_ARMAZENAMENTO)[number]['categoria'] | 'outros';

export function categoriaDaChave(chave: string): CategoriaArmazenamento {
  return (
    CATEGORIAS_ARMAZENAMENTO.find((c) => c.pastas.some((p) => chave.startsWith(p)))?.categoria ??
    'outros'
  );
}

export function nomeCategoria(categoria: CategoriaArmazenamento): string {
  return CATEGORIAS_ARMAZENAMENTO.find((c) => c.categoria === categoria)?.nome ?? 'Outros';
}

/** Fração do limite usada (0 a 1, ou mais se passou) e se já é hora de avisar. */
export function usoArmazenamento(bytes: number, limite = LIMITE_R2_BYTES) {
  const fracao = limite > 0 ? bytes / limite : 0;
  return { fracao, aviso: fracao >= AVISO_ARMAZENAMENTO };
}
