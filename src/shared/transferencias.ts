/**
 * Transferências (requisitos §9; rodada 4): regras puras usadas nas telas, na API e nos
 * documentos impressos.
 */

/** Situação da transferência (requisitos §8): em transferência → concluída ou cancelada. */
export const STATUS_TRANSFERENCIA = ['em-transferencia', 'concluida', 'cancelada'] as const;

export type StatusTransferencia = (typeof STATUS_TRANSFERENCIA)[number];

export const ROTULOS_STATUS_TRANSFERENCIA: Record<StatusTransferencia, string> = {
  'em-transferencia': 'Em Transferência',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

/** Código mostrado nas telas, nos e-mails e nos documentos (ex.: `TR-000124`). */
export function codigoTransferencia(id: number): string {
  return `TR-${String(id).padStart(6, '0')}`;
}

/**
 * Eventos da linha do tempo da transferência (requisitos §9.3; rodada 4, detalhe). Cada área grava
 * na auditoria com `entidade = 'transferencia'`, `entidade_id` = id da transferência e, em
 * `depois.detalhe`, a frase pronta para a tela (ex.: "motivo: veículo em manutenção"). A tela
 * mostra o título daqui (ação desconhecida aparece com o próprio nome).
 */
export const EVENTOS_TRANSFERENCIA: Record<string, string> = {
  'transferencia.criada': 'Transferência criada',
  'transferencia.reagendada': 'Reagendada',
  'transferencia.cancelada': 'Transferência cancelada',
  'transferencia.entregue': 'Entrega registrada',
  'transferencia.protocolo': 'Protocolo gerado',
  'transferencia.nota-reaberta': 'Nota reaberta',
  'transferencia.excluida': 'Enviada para a lixeira',
  'transferencia.restaurada': 'Restaurada da lixeira',
  'conferencia.iniciada': 'Conferência iniciada',
  'conferencia.concluida': 'Conferência concluída',
  'conferencia.divergente': 'Conferência com divergência',
  'email.enviado': 'E-mail enviado',
  'link-filial.criado': 'Link da filial criado',
  'link-filial.aberto': 'Link da filial aberto',
  'link-filial.revogado': 'Link da filial revogado',
  'filial.confirmou': 'Entrega confirmada pela filial via link',
  'filial.confirmacao-validada': 'Confirmação da filial validada',
  'filial.confirmacao-recusada': 'Confirmação da filial recusada',
  'comentario.criado': 'Comentário',
};

/** Comprovantes de entrega (requisitos §9.4): canhoto assinado e comunicado assinado. */
export const TIPOS_COMPROVANTE = ['canhoto', 'comunicado'] as const;

export type TipoComprovante = (typeof TIPOS_COMPROVANTE)[number];

export const ROTULOS_COMPROVANTE: Record<TipoComprovante, string> = {
  canhoto: 'Canhoto assinado',
  comunicado: 'Comunicado assinado',
};

/**
 * Confirmação de entrega enviada pela filial pelo link (requisitos §9.4):
 * - `aguardando`: espera a validação de um usuário da Matriz;
 * - `validada`: a entrega foi registrada com os dados da filial;
 * - `recusada`: a Matriz não aceitou (motivo em `motivo_recusa`).
 */
export const SITUACOES_CONFIRMACAO = ['aguardando', 'validada', 'recusada'] as const;

export type SituacaoConfirmacao = (typeof SITUACOES_CONFIRMACAO)[number];

/**
 * Frota (requisitos §9.1): cavalo + até 3 reboques, cada um um número de frota (geralmente de
 * 4 dígitos). Exibida unida por barra, ex.: `2856/1365`; de 3 a 16 dígitos no total.
 */
export const MAXIMO_VEICULOS_FROTA = 4;

/** "2856/1365" (vazio quando não há frota). */
export function formatarFrota(frota: readonly string[]): string {
  return frota.filter(Boolean).join('/');
}

/** Lê "2856/1365" (ou com espaços, traços) para a lista de números. */
export function lerFrota(texto: string): string[] {
  return texto
    .split(/[\s/\\\-,;]+/)
    .map((parte) => parte.replace(/\D/g, ''))
    .filter(Boolean);
}

/** Problema da frota para a tela, ou null se estiver certa (vazia também vale). */
export function conferirFrota(frota: readonly string[]): string | null {
  if (!frota.length) return null;
  if (frota.length > MAXIMO_VEICULOS_FROTA) {
    return 'A frota tem no máximo 4 veículos: o cavalo e até 3 reboques.';
  }
  if (frota.some((numero) => !/^\d+$/.test(numero))) return 'Use só números na frota.';
  const digitos = frota.join('').length;
  if (digitos < 3 || digitos > 16) return 'Confira a frota: ela tem de 3 a 16 números no total.';
  return null;
}

/** Mesma composição de veículos (cavalo e reboques), para o aviso do protocolo (requisitos §9.6). */
export function mesmaFrota(a: readonly string[], b: readonly string[]): boolean {
  return formatarFrota(a) === formatarFrota(b);
}

/**
 * Datas sem hora (agendamento, entrega): guardadas ao meio-dia UTC do dia, para não mudarem de
 * dia em nenhum fuso do Brasil. `dia` no formato `AAAA-MM-DD`.
 */
export function diaParaMs(dia: string): number {
  return Date.parse(`${dia}T12:00:00Z`);
}

/** `AAAA-MM-DD` de uma data guardada com `diaParaMs`. */
export function msParaDia(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Hoje em Brasília (UTC−3), no formato `AAAA-MM-DD`. */
export function hojeEmBrasilia(agora = Date.now()): string {
  return new Date(agora - 3 * 3_600_000).toISOString().slice(0, 10);
}

/** Transferência vencida: ainda em transferência com o agendamento antes de hoje (Brasília). */
export function transferenciaVencida(
  t: { status: StatusTransferencia; agendadaPara: number },
  agora = Date.now(),
): boolean {
  return t.status === 'em-transferencia' && msParaDia(t.agendadaPara) < hojeEmBrasilia(agora);
}
