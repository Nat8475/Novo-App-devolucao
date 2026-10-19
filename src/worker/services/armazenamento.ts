import { categoriaDaChave, type CategoriaArmazenamento } from '@/shared/armazenamento';

/** Páginas de 1.000 objetos lidas do bucket por consulta; acima disso, o total é parcial. */
export const PAGINAS_DO_BUCKET = 10;

/**
 * Quantidade e tamanho dos arquivos do bucket R2, no total e por tipo de arquivo (pela pasta da
 * chave). Lê no máximo `PAGINAS_DO_BUCKET` páginas, para caber no limite de CPU do Worker.
 */
export async function medirArquivos(bucket: R2Bucket) {
  let objetos = 0;
  let bytes = 0;
  const porCategoria = new Map<CategoriaArmazenamento, { objetos: number; bytes: number }>();
  let cursor: string | undefined;
  let parcial = true;
  for (let pagina = 0; pagina < PAGINAS_DO_BUCKET; pagina++) {
    const lote = await bucket.list({ limit: 1000, cursor });
    for (const o of lote.objects) {
      objetos++;
      bytes += o.size;
      const categoria = categoriaDaChave(o.key);
      const atual = porCategoria.get(categoria) ?? { objetos: 0, bytes: 0 };
      porCategoria.set(categoria, { objetos: atual.objetos + 1, bytes: atual.bytes + o.size });
    }
    if (!lote.truncated) {
      parcial = false;
      break;
    }
    cursor = lote.cursor;
  }
  return { objetos, bytes, parcial, porCategoria };
}
