import { PASTA_TIMBRADO } from '@/shared/documentos-config';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';

/** Uma imagem enviada há menos que isto pode estar esperando o Admin salvar a configuração. */
const ESPERA_ENVIO_MS = 86_400_000;

/**
 * Apaga do R2 as imagens de papel timbrado que não estão em uso: a anterior, depois de uma
 * troca, e as enviadas que ninguém salvou (Painel Admin › Visual dos documentos). Fica só a
 * da configuração `documentos` e as enviadas há menos de um dia.
 */
export async function apagarTimbradosSemUso(db: Db, env: Env, agora = Date.now()) {
  const atual = (await lerConfiguracao(db, 'documentos')).comunicado.timbrado;
  const sobras: string[] = [];
  let cursor: string | undefined;
  do {
    const pagina = await env.ARQUIVOS.list({ prefix: PASTA_TIMBRADO, cursor });
    for (const objeto of pagina.objects) {
      if (objeto.key !== atual && objeto.uploaded.getTime() < agora - ESPERA_ENVIO_MS) {
        sobras.push(objeto.key);
      }
    }
    cursor = pagina.truncated ? pagina.cursor : undefined;
  } while (cursor);
  // O R2 apaga até 1.000 objetos por chamada.
  for (let i = 0; i < sobras.length; i += 1000)
    await env.ARQUIVOS.delete(sobras.slice(i, i + 1000));
  return { apagados: sobras.length };
}
