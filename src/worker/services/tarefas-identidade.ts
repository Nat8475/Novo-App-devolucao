import { IMAGENS_IDENTIDADE, PASTA_IDENTIDADE } from '@/shared/identidade';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';

/** Uma imagem enviada há menos que isto pode estar esperando o Admin salvar a configuração. */
const ESPERA_ENVIO_MS = 86_400_000;

/**
 * Apaga do R2 as imagens da identidade (logo, ícone da aba, imagem do login) que não estão em
 * uso: as enviadas que ninguém salvou. As trocadas já saem ao salvar a configuração.
 */
export async function apagarImagensIdentidadeSemUso(db: Db, env: Env, agora = Date.now()) {
  const identidade = await lerConfiguracao(db, 'identidade');
  const emUso = new Set(IMAGENS_IDENTIDADE.map((tipo) => identidade[tipo]).filter(Boolean));
  const sobras: string[] = [];
  let cursor: string | undefined;
  do {
    const pagina = await env.ARQUIVOS.list({ prefix: PASTA_IDENTIDADE, cursor });
    for (const objeto of pagina.objects) {
      if (!emUso.has(objeto.key) && objeto.uploaded.getTime() < agora - ESPERA_ENVIO_MS) {
        sobras.push(objeto.key);
      }
    }
    cursor = pagina.truncated ? pagina.cursor : undefined;
  } while (cursor);
  for (let i = 0; i < sobras.length; i += 1000)
    await env.ARQUIVOS.delete(sobras.slice(i, i + 1000));
  return { apagados: sobras.length };
}
