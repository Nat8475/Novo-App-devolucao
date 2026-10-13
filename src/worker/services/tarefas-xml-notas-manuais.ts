import { and, asc, eq, gte, isNotNull, isNull, notExists } from 'drizzle-orm';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { consultasMeuDanfe, notas, xmlsNotas } from '../db/schema';
import { lerNotaPorChave } from './leitura-notas';
import { prepararMeuDanfe, type ClienteMeuDanfe } from './meu-danfe';

/** Notas consultadas por execução (requisitos §4: até 2 requisições por segundo). */
export const LOTE_XML_MANUAIS = 5;

/** A mesma chave é tentada no máximo uma vez a cada 20 horas (uma vez por dia). */
const INTERVALO_TENTATIVAS = 20 * 3_600_000;

/** Pausa entre uma nota e a outra (cada nota faz até 3 chamadas ao Meu DANFE). */
const PAUSA_ENTRE_NOTAS = 1_500;

const esperarDePadrao = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Busca o XML das notas lançadas à mão com a chave (requisitos §7.1, "Completar depois"), só
 * com o Meu DANFE de verdade configurado. Usa a mesma leitura do lançamento (banco → `get/xml`
 * grátis → busca na SEFAZ, cobrada só na primeira vez da chave) e só guarda o XML em
 * `xmls_notas`: os dados da nota não mudam aqui. Quem abre a nota vê as diferenças e escolhe o
 * que atualizar ("Completar com o XML"); a nota já conferida não entra.
 */
export async function buscarXmlsNotasManuais(
  db: Db,
  env: Env & { MEUDANFE_API_KEY?: string },
  opcoes: {
    agora?: number;
    cliente?: ClienteMeuDanfe;
    esperar?: (ms: number) => Promise<void>;
  } = {},
) {
  const agora = opcoes.agora ?? Date.now();
  const esperar = opcoes.esperar ?? esperarDePadrao;
  let cliente = opcoes.cliente;
  if (!cliente) {
    // Sem endereço de pedido: o modo simulado (só testes e computador local) não entra aqui.
    const meuDanfe = await prepararMeuDanfe(db, env, 'https://tarefa-agendada.invalid');
    if (meuDanfe.modo !== 'real') return { consultadas: 0, encontradas: 0 };
    cliente = meuDanfe.cliente;
  }

  // Até quantos dias depois do lançamento a tarefa ainda tenta buscar o XML.
  const { diasBuscandoXmlManual } = await lerConfiguracao(db, 'meuDanfe');
  const pendentes = await db
    .select({ id: notas.id, chave: notas.chave })
    .from(notas)
    .where(
      and(
        eq(notas.manual, true),
        isNotNull(notas.chave),
        isNull(notas.xmlConferidoEm),
        gte(notas.criadoEm, new Date(agora - diasBuscandoXmlManual * 86_400_000)),
        notExists(
          db
            .select({ chave: xmlsNotas.chave })
            .from(xmlsNotas)
            .where(eq(xmlsNotas.chave, notas.chave)),
        ),
        notExists(
          db
            .select({ id: consultasMeuDanfe.id })
            .from(consultasMeuDanfe)
            .where(
              and(
                eq(consultasMeuDanfe.chave, notas.chave),
                gte(consultasMeuDanfe.realizadaEm, new Date(agora - INTERVALO_TENTATIVAS)),
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(notas.criadoEm))
    .limit(LOTE_XML_MANUAIS)
    .all();

  let consultadas = 0;
  let encontradas = 0;
  for (const [i, nota] of pendentes.entries()) {
    if (i > 0) await esperar(PAUSA_ENTRE_NOTAS);
    const leitura = await lerNotaPorChave(db, cliente, nota.chave!, null, agora);
    consultadas++;
    if (leitura.situacao === 'lida') encontradas++;
    // Sem saldo, chave da API recusada ou limite: as próximas falhariam do mesmo jeito.
    if (leitura.situacao === 'erro' && [402, 429, 503].includes(leitura.status)) break;
  }
  return { consultadas, encontradas };
}
