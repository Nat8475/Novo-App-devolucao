import { z } from 'zod';
import { normalizarChave, validarChave } from './nfe/chave-acesso';

/**
 * Busca rápida (`Ctrl+K`; requisitos §16.3; rodada 3a, `2-notas.html` tela 4): notas,
 * fornecedores, telas e ações. Aceita a leitura do código de barras do DANFE.
 */

/** Texto da busca (vem da URL: vazio ou longo demais não consulta nada). */
export const buscaSchema = z.object({
  q: z.string().trim().max(80).catch(''),
});

/** Quantos resultados de cada grupo aparecem na janela. */
export const LIMITE_NOTAS_BUSCA = 5;
export const LIMITE_FORNECEDORES_BUSCA = 4;

/** Mínimo de caracteres para consultar o servidor (um só já traria quase tudo). */
export const MINIMO_BUSCA = 2;

export type TermoBusca =
  /** Chave de acesso completa e válida (leitura do DANFE): procura só a nota com essa chave. */
  | { tipo: 'chave'; chave: string }
  /** Só números (e pontuação): número da nota, CNPJ ou parte da chave. */
  | { tipo: 'numero'; digitos: string }
  /** Texto: cada palavra precisa aparecer no nome do fornecedor. */
  | { tipo: 'texto'; palavras: string[] }
  | { tipo: 'vazio' };

/** Entende o que foi digitado ou lido. */
export function interpretarBusca(texto: string): TermoBusca {
  const limpo = texto.trim();
  if (limpo.length < MINIMO_BUSCA) return { tipo: 'vazio' };
  // Números com pontos, barras, traços ou espaços: "3.199.447", "11.222.333/0001-81", chave em blocos.
  if (/^[\d\s./-]+$/.test(limpo)) {
    const digitos = normalizarChave(limpo);
    if (digitos.length === 44 && validarChave(digitos)) return { tipo: 'chave', chave: digitos };
    return { tipo: 'numero', digitos };
  }
  const palavras = limpo.split(/\s+/).filter(Boolean).slice(0, 6);
  return { tipo: 'texto', palavras };
}

/** Escapa os curingas do LIKE (`%` e `_`); use com `escape '\'`. */
export function escaparLike(valor: string): string {
  return valor.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Compara textos sem diferenciar maiúsculas nem acentos ("textil" acha "Têxtil"). */
export function normalizarTexto(valor: string): string {
  return valor.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}

/** O texto contém todas as palavras da busca (sem diferenciar maiúsculas nem acentos)? */
export function contemPalavras(texto: string, busca: string): boolean {
  const alvo = normalizarTexto(texto);
  return normalizarTexto(busca)
    .split(/\s+/)
    .filter(Boolean)
    .every((palavra) => alvo.includes(palavra));
}
