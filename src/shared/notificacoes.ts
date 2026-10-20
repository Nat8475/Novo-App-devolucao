import { z } from 'zod';

/**
 * Tipos de aviso da central de notificações (requisitos §11.3; `docs/fase-3-contratos.md`,
 * tabela `notificacoes`). A mesma lista vale para a coluna `notificacoes.tipo` e para as
 * preferências de cada usuário.
 */
export const TIPOS_NOTIFICACAO = {
  mencao: 'Quando me mencionarem',
  'nfd-nova': 'NFD nova lançada',
  'email-falha': 'E-mail com falha',
  'prazo-vencendo': 'Prazo vencendo',
  'entrega-confirmada': 'Entrega confirmada pela filial',
  'transferencia-vencida': 'Transferência vencida',
  /** "Falar com o administrador" da ajuda: só quem gerencia usuários recebe. */
  'mensagem-admin': 'Mensagem de um usuário pela ajuda',
} as const;

export type TipoNotificacao = keyof typeof TIPOS_NOTIFICACAO;

export const IDS_TIPOS_NOTIFICACAO = Object.keys(TIPOS_NOTIFICACAO) as [
  TipoNotificacao,
  ...TipoNotificacao[],
];

/** Por e-mail: não, na hora ou no resumo diário. */
export const ENVIOS_EMAIL_NOTIFICACAO = {
  nao: 'Não',
  'na-hora': 'Na hora',
  resumo: 'No resumo diário',
} as const;

/** Como a pessoa quer ser avisada de um tipo: no sininho e/ou por e-mail. */
export const canalNotificacaoSchema = z.object({
  sistema: z.boolean(),
  email: z.enum(Object.keys(ENVIOS_EMAIL_NOTIFICACAO) as ['nao', 'na-hora', 'resumo']),
});

export type CanalNotificacao = z.infer<typeof canalNotificacaoSchema>;

/** Preferência `notificacoes` de cada usuário: um canal por tipo. */
export const preferenciasNotificacoesSchema = z.partialRecord(
  z.enum(IDS_TIPOS_NOTIFICACAO),
  canalNotificacaoSchema,
);

/** Tipo sem escolha da pessoa: só no sininho. */
export const CANAL_NOTIFICACAO_PADRAO: CanalNotificacao = { sistema: true, email: 'nao' };

/** Canal que vale para o tipo, com o padrão quando a pessoa não escolheu. */
export function canalDoTipo(
  preferencias: z.infer<typeof preferenciasNotificacoesSchema>,
  tipo: TipoNotificacao,
): CanalNotificacao {
  return preferencias[tipo] ?? CANAL_NOTIFICACAO_PADRAO;
}

/** Tipos que a pessoa vê no sininho (os pedidos só por e-mail ficam fora). */
export function tiposNoSininho(
  preferencias: z.infer<typeof preferenciasNotificacoesSchema>,
): TipoNotificacao[] {
  return IDS_TIPOS_NOTIFICACAO.filter((t) => canalDoTipo(preferencias, t).sistema);
}

/** Abas da lista de notificações (rodada 5): todas, menções e falhas. */
export const FILTROS_NOTIFICACOES = { todas: 'Todas', mencoes: 'Menções', falhas: 'Falhas' };

export type FiltroNotificacoes = keyof typeof FILTROS_NOTIFICACOES;

/** Tipos de cada aba. */
export function tiposDoFiltro(filtro: FiltroNotificacoes, tipos: readonly TipoNotificacao[]) {
  if (filtro === 'mencoes') return tipos.filter((t) => t === 'mencao');
  if (filtro === 'falhas') return tipos.filter((t) => t === 'email-falha');
  return [...tipos];
}

/** Filtros da lista (da URL da API): valor inválido volta ao padrão. */
export const filtroNotificacoesSchema = z.object({
  filtro: z.enum(['todas', 'mencoes', 'falhas']).catch('todas'),
  /** Paginação: notificações com id menor que este. */
  antesDe: z.coerce.number().int().positive().optional().catch(undefined),
});

/** Marcar como lidas: as escolhidas ou, sem `ids`, todas. */
export const marcarLidasSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(200).optional(),
});
