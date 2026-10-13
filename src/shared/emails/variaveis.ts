/**
 * Variáveis dos modelos do e-mail de NFD (rodada 3c, "Modelos e envio"): escritas entre chaves
 * no assunto e nos textos, trocadas pelo valor de cada e-mail.
 */
export const VARIAVEIS_EMAIL_NFD = {
  tipo: 'Tipo das notas (Falta, Avaria, Rejeição ou Devoluções)',
  fornecedor: 'Razão social do fornecedor',
  cnpj: 'CNPJ do fornecedor',
  qtd_notas: 'Quantidade de notas (só o número)',
  notas: '"1 nota" ou "20 notas"',
  nf: 'Número da nota quando é uma só ("NF 7.745"); senão, "20 notas"',
  valor_total: 'Valor total das notas',
  usuario: 'Quem lançou ou enviou',
  filial: 'Filial do fornecedor',
  comercial: 'Comerciais do fornecedor',
} as const;

export type VariavelEmailNfd = keyof typeof VARIAVEIS_EMAIL_NFD;

/** Variáveis usadas no texto que não existem (ex.: `{valor}`). */
export function variaveisDesconhecidas(texto: string): string[] {
  return [...texto.matchAll(/\{([a-z_]+)\}/g)]
    .map((m) => m[1])
    .filter((nome) => !Object.hasOwn(VARIAVEIS_EMAIL_NFD, nome));
}
