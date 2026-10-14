import { inicioDoPrazo } from '@/shared/retencao';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import type { AppEnv } from '../tipos';
import { apagarDaLixeira, contarNaLixeira } from './lixeira';

/**
 * Itens de cada tipo apagados por execução (limites do plano grátis e dos parâmetros do D1;
 * requisitos §18). O que sobrar sai nas próximas execuções.
 */
export const LOTE_LIXEIRA = 40;

/**
 * Esvazia da lixeira o que passou do prazo `retencao.lixeira` (requisitos §14 e §19.4): apaga de
 * vez, com as dependências e os objetos do R2, e registra na auditoria.
 */
export async function apagarLixeiraVencida(
  db: Db,
  env: AppEnv['Bindings'],
  agora: number,
): Promise<{ apagados: number }> {
  const { lixeira } = await lerConfiguracao(db, 'retencao');
  const apagados = await apagarDaLixeira(db, env.ARQUIVOS, {
    limite: LOTE_LIXEIRA,
    ate: inicioDoPrazo(agora, lixeira),
    autor: null,
    origem: 'prazo',
  });
  return { apagados };
}

/** Quantos itens a próxima limpeza apagaria (prévia em Painel Admin › Retenção). */
export async function contarLixeiraVencida(db: Db, agora: number): Promise<number> {
  const { lixeira } = await lerConfiguracao(db, 'retencao');
  return contarNaLixeira(db, inicioDoPrazo(agora, lixeira));
}
