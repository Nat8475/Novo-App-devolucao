/**
 * "Excluir" (manda para a lixeira, com motivo) de uma transferência ou de um arquivo, para as
 * telas das outras áreas usarem. Só aparece para quem tem a permissão "lixeira".
 * Encaixe da Fase 2: Lixeira.
 */
export function BotaoExcluir(_props: {
  entidade: 'transferencia' | 'arquivo';
  id: number;
  /** Texto do que será excluído, para a confirmação (ex.: "TR-000120"). */
  descricao: string;
  /** Depois de excluir (ex.: voltar para a lista). */
  aoExcluir?: () => void;
  /** Botão só com o ícone (miniaturas). */
  compacto?: boolean;
}) {
  return null;
}
