import { Hono } from 'hono';
import { proximaLimpeza } from '@/shared/retencao';
import { criarDb } from '../db/cliente';
import { exigirPermissao } from '../middleware/sessao';
import { previaRetencaoAcessos } from '../services/tarefas-retencao-acessos';
import { previaRetencaoFotos } from '../services/tarefas-retencao-fotos';
import { previaRetencaoXmls, previaXmlsNaoLancados } from '../services/tarefas-retencao-xmls';
import type { AppEnv } from '../tipos';

/**
 * Painel Admin › Retenção (rodada 7): prévia da próxima limpeza (fotos, XMLs e registros de
 * acesso), com os prazos já salvos. Os prazos são lidos e gravados por `/api/configuracoes/retencao`.
 */
export const rotasRetencao = new Hono<AppEnv>()
  .use(exigirPermissao('painelAdmin'))

  .get('/previa', async (c) => {
    const agora = Date.now();
    const db = criarDb(c.env.DB);
    const [fotos, xmls, xmlsNaoLancados, acessos] = await Promise.all([
      previaRetencaoFotos(db, agora),
      previaRetencaoXmls(db, agora),
      previaXmlsNaoLancados(db, agora),
      previaRetencaoAcessos(db, agora),
    ]);
    return c.json({
      proximaLimpeza: proximaLimpeza(agora).getTime(),
      ...fotos,
      xmls,
      xmlsNaoLancados,
      acessos,
    });
  });
