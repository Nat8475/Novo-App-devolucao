import type { TipoNota } from '../alertas';

/**
 * Padrões de texto que classificam a NFD em falta ou avaria (requisitos §3.1 e §17, "Listas
 * editáveis"). Procurados nas informações complementares, sem diferenciar maiúsculas e acentos.
 */

/** Sem acentos e em minúsculas, para comparar textos. */
export function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export const MENSAGEM_PADRAO_CURTO = 'Cada texto de classificação tem pelo menos 3 letras.';
export const MENSAGEM_PADRAO_LONGO = 'Cada texto de classificação tem até 80 letras.';

/**
 * Texto que aparece duas vezes (na mesma lista ou nas duas). Na falta e na avaria ao mesmo tempo,
 * toda nota com ele ficaria sem tipo. Devolve a mensagem para a tela, ou `null`.
 */
export function repetidoNosPadroes(falta: string[], avaria: string[]): string | null {
  const vistos = new Map<string, 'falta' | 'avaria'>();
  for (const [tipo, lista] of [
    ['falta', falta],
    ['avaria', avaria],
  ] as const) {
    for (const padrao of lista) {
      const chave = normalizarTexto(padrao.trim());
      const anterior = vistos.get(chave);
      if (anterior && anterior !== tipo) {
        return `"${padrao.trim()}" está na falta e na avaria. Deixe o texto em um tipo só.`;
      }
      if (anterior) return `"${padrao.trim()}" aparece duas vezes. Tire a repetição.`;
      vistos.set(chave, tipo);
    }
  }
  return null;
}

/** Tipo da NFD pelo texto das informações complementares (padrões do Admin). */
export function classificarNfd(
  infCpl: string,
  regras: { padroesFalta: string[]; padroesAvaria: string[] },
): TipoNota | null {
  const textoNormal = normalizarTexto(infCpl);
  const casa = (padroes: string[]) => padroes.some((p) => textoNormal.includes(normalizarTexto(p)));
  const falta = casa(regras.padroesFalta);
  const avaria = casa(regras.padroesAvaria);
  if (falta === avaria) return null; // nenhum ou os dois: o usuário decide
  return falta ? 'falta' : 'avaria';
}
