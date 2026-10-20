import { z } from 'zod';
import { alteracaoPreferenciasSchema, type ChavePreferencia } from './preferencias';

/**
 * Opções que o Admin define para os usuários e pode travar (requisitos §16 e §17; rodada 3c,
 * "Identidade e padrões"). Na ordem em que aparecem no Painel Admin.
 */
export const OPCOES_PADRAO_USUARIOS = [
  { chave: 'posicaoMenu', rotulo: 'Posição do menu' },
  { chave: 'modoMenu', rotulo: 'Modo do menu' },
  { chave: 'tema', rotulo: 'Tema' },
  { chave: 'altoContraste', rotulo: 'Alto contraste' },
  { chave: 'corDestaque', rotulo: 'Cor de destaque' },
  { chave: 'densidade', rotulo: 'Densidade' },
  { chave: 'fonte', rotulo: 'Tamanho da fonte' },
  { chave: 'animacoes', rotulo: 'Animações' },
  { chave: 'telaInicial', rotulo: 'Tela inicial' },
  { chave: 'detalheNota', rotulo: 'Detalhe da nota' },
  { chave: 'previaNota', rotulo: 'Prévia ao passar o mouse' },
  { chave: 'tabelaPorPagina', rotulo: 'Itens por página' },
  { chave: 'tabelaCabecalhoFixo', rotulo: 'Cabeçalho fixo nas tabelas' },
  { chave: 'tabelaZebrada', rotulo: 'Linhas zebradas' },
  { chave: 'tabelaQuebraTexto', rotulo: 'Quebra de texto' },
  { chave: 'tabelaPrimeiraColunaFixa', rotulo: 'Primeira coluna fixa' },
] as const satisfies readonly { chave: ChavePreferencia; rotulo: string }[];

export type ChaveTravavel = (typeof OPCOES_PADRAO_USUARIOS)[number]['chave'];

export const CHAVES_TRAVAVEIS = OPCOES_PADRAO_USUARIOS.map((o) => o.chave) as [
  ChaveTravavel,
  ...ChaveTravavel[],
];

/**
 * Padrões das preferências dos usuários e travas (configuração `padroesUsuarios`):
 * - `valores`: o que vale para quem ainda não escolheu (opção ausente = padrão do sistema);
 * - `travadas`: opções que o usuário não pode mudar ("definido pelo Admin").
 */
export const padroesUsuariosSchema = z.object({
  valores: alteracaoPreferenciasSchema
    .pick(Object.fromEntries(CHAVES_TRAVAVEIS.map((c) => [c, true])) as Record<ChaveTravavel, true>)
    .default({}),
  travadas: z
    .array(z.enum(CHAVES_TRAVAVEIS))
    .max(CHAVES_TRAVAVEIS.length)
    .transform((lista) => [...new Set(lista)])
    .default([]),
});

export type PadroesUsuarios = z.infer<typeof padroesUsuariosSchema>;

/** Valores do Admin sem os `null` (opção sem padrão próprio). */
export function valoresDoAdmin(padroes: PadroesUsuarios) {
  return Object.fromEntries(
    Object.entries(padroes.valores).filter(([, v]) => v !== null && v !== undefined),
  ) as Partial<Record<ChavePreferencia, unknown>>;
}
