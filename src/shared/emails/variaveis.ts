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

/** Variáveis do e-mail de transferência e das respostas na mesma conversa (requisitos §9.2). */
export const VARIAVEIS_EMAIL_TRANSFERENCIA = {
  codigo: 'Código da transferência (TR-000124)',
  fornecedor: 'Razão social do fornecedor',
  cnpj: 'CNPJ do fornecedor',
  nfds: '"1 NFD" ou "2 NFDs"',
  data: 'Data agendada (10/10)',
  filial: 'Filial que entrega (vazio sem filial)',
  motorista: 'Motorista',
  frota: 'Frota (2856/1365)',
  valor_total: 'Valor total das notas',
  usuario: 'Quem enviou',
} as const;

/** Variáveis do e-mail de baixa para venda (requisitos §8.2). */
export const VARIAVEIS_EMAIL_VENDA = {
  codigo: 'Código da venda (VEN-000031)',
  fornecedor: 'Fornecedor das notas (ou "3 fornecedores")',
  notas: '"1 nota" ou "2 notas"',
  valor_venda: 'Valor da venda',
  valor_total: 'Valor das notas',
  motivo: 'Motivo da venda',
  documento: 'Nº do documento de venda',
  usuario: 'Quem registrou',
} as const;

/** Variáveis do e-mail de reabertura (requisitos §8.3). */
export const VARIAVEIS_EMAIL_REABERTURA = {
  nf: 'Número da nota quando é uma só ("NFD 3.179.922"); senão, "3 notas"',
  fornecedor: 'Fornecedor das notas (ou "3 fornecedores")',
  notas: '"1 nota" ou "3 notas"',
  motivo: 'Motivo da reabertura',
  usuario: 'Quem reabriu',
} as const;

/** Conjunto de variáveis aceitas num modelo. */
export type ConjuntoVariaveis = Readonly<Record<string, string>>;

/** Variáveis usadas no texto que não existem (ex.: `{valor}`). */
export function variaveisDesconhecidas(
  texto: string,
  conjunto: ConjuntoVariaveis = VARIAVEIS_EMAIL_NFD,
): string[] {
  return [...texto.matchAll(/\{([a-z_]+)\}/g)]
    .map((m) => m[1])
    .filter((nome) => !Object.hasOwn(conjunto, nome));
}
