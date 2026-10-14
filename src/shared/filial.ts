import { z } from 'zod';
import type { Configuracao } from './configuracoes';
import {
  entregaSchema,
  type SituacaoConfirmacao,
  type StatusTransferencia,
} from './transferencias';

/**
 * Confirmação de entrega pela filial, por link (requisitos §9.4): regras puras usadas pela API
 * e pelas telas.
 */

const DIA_MS = 86_400_000;

/** Token do link: 32 bytes aleatórios em base64url (43 caracteres). */
export const TOKEN_LINK = /^[A-Za-z0-9_-]{32,64}$/;

/** Confirmações que a filial pode enviar pelo mesmo link (as recusadas contam). Contra abuso. */
export const MAXIMO_CONFIRMACOES_POR_LINK = 5;

/** O que a página da filial mostra. */
export const ESTADOS_LINK = ['ativo', 'expirado', 'revogado', 'confirmado'] as const;
export type EstadoLink = (typeof ESTADOS_LINK)[number];

/**
 * Estado do link para a filial:
 * - `confirmado`: a filial já confirmou (aguardando validação ou validada) ou a entrega já foi
 *   registrada pela Matriz;
 * - `revogado`: a Matriz revogou o link, ou a transferência foi cancelada ou excluída;
 * - `expirado`: passou da validade;
 * - `ativo`: pode confirmar.
 */
export function estadoDoLink(
  link: {
    expiraEm: number;
    revogadoEm: number | null;
    statusTransferencia: StatusTransferencia;
    transferenciaExcluida: boolean;
    /** Situação da última confirmação enviada por este link, se houver. */
    confirmacao: SituacaoConfirmacao | null;
  },
  agora: number,
): EstadoLink {
  if (
    link.statusTransferencia === 'concluida' ||
    link.confirmacao === 'aguardando' ||
    link.confirmacao === 'validada'
  ) {
    return 'confirmado';
  }
  if (link.revogadoEm || link.statusTransferencia === 'cancelada' || link.transferenciaExcluida) {
    return 'revogado';
  }
  if (agora >= link.expiraEm) return 'expirado';
  return 'ativo';
}

/** Validade do link criado agora (configuração `confirmacaoFilial.expiraDias`). */
export function expiracaoDoLink(agora: number, expiraDias: number): number {
  return agora + expiraDias * DIA_MS;
}

/** Dias inteiros que faltam para expirar (arredonda para cima; 0 = expira hoje ou já expirou). */
export function diasParaExpirar(expiraEm: number, agora: number): number {
  return Math.max(0, Math.ceil((expiraEm - agora) / DIA_MS));
}

/**
 * O link precisa de lembrete agora? (configuração `confirmacaoFilial`): passou
 * `lembreteDiasDepois` da data agendada e ainda não lembrou; com `repetirLembreteDias`, lembra
 * de novo a cada N dias. `lembreteDiasDepois` 0 = sem lembrete.
 */
export function precisaLembrete(
  link: { agendadaPara: number; lembreteEm: number | null },
  config: Pick<Configuracao<'confirmacaoFilial'>, 'lembreteDiasDepois' | 'repetirLembreteDias'>,
  agora: number,
): boolean {
  if (config.lembreteDiasDepois <= 0) return false;
  if (agora < link.agendadaPara + config.lembreteDiasDepois * DIA_MS) return false;
  if (link.lembreteEm === null) return true;
  if (config.repetirLembreteDias <= 0) return false;
  return agora >= link.lembreteEm + config.repetirLembreteDias * DIA_MS;
}

/** Dados da entrega enviados pela filial (os mesmos do "Registrar entrega"). */
export const confirmacaoFilialSchema = entregaSchema;

/** Validar a confirmação: a Matriz pode corrigir a data e quem recebeu. */
export const validarConfirmacaoSchema = entregaSchema.partial();

export const recusarConfirmacaoSchema = z.object({
  motivo: z.string().trim().min(3, 'Diga o motivo da recusa.').max(500),
});
