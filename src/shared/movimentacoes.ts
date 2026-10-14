/**
 * Baixa para venda, reabertura e "Localizada no CD" (requisitos §8.1 a §8.3; rodada 4,
 * `3-venda-reabertura-e-apoio.html`): regras puras e schemas usados na tela e na API.
 */
import { z } from 'zod';
import type { TipoNota } from './alertas';
import type { StatusNota } from './notas';

/** Máximo de notas numa ação em lote. */
export const MAXIMO_NOTAS_LOTE = 500;

const idsNotas = z
  .array(z.number().int().positive())
  .min(1, 'Escolha pelo menos uma nota.')
  .max(MAXIMO_NOTAS_LOTE, `Escolha no máximo ${MAXIMO_NOTAS_LOTE} notas por vez.`)
  .transform((ids) => [...new Set(ids)]);

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data da venda.');

/** Baixa para venda (§8.2): notas Pendentes, sempre inteiras, em lote. */
export const vendaSchema = z.object({
  notas: idsNotas,
  motivo: z.string().trim().min(1, 'Escolha o motivo da venda.'),
  valorCentavos: z
    .number({ error: 'Informe o valor da venda.' })
    .int()
    .min(0, 'O valor da venda não pode ser negativo.')
    .max(100_000_000_000, 'Confira o valor da venda.'),
  /** `AAAA-MM-DD` (guardada ao meio-dia UTC, como as datas da transferência). */
  data: dia,
  numeroDocumento: z
    .string()
    .trim()
    .min(1, 'Informe o número do documento de venda.')
    .max(40, 'Use até 40 caracteres no número do documento.'),
  observacoes: z.string().trim().max(500, 'Use até 500 caracteres nas observações.').default(''),
});

export type DadosVenda = z.output<typeof vendaSchema>;

/** Reabertura (§8.3): Devolvido ou Venda → Pendente, com motivo livre, em lote. */
export const reaberturaSchema = z.object({
  notas: idsNotas,
  motivo: z
    .string()
    .trim()
    .min(5, 'Diga por que a nota está sendo reaberta.')
    .max(500, 'Use até 500 caracteres no motivo.'),
});

export type DadosReabertura = z.output<typeof reaberturaSchema>;

/** "Localizada no CD" (§8.1): NFD de falta Arquivada → Pendente. */
export const localizadaSchema = z.object({
  notas: idsNotas,
  ondeEstava: z
    .string()
    .trim()
    .min(3, 'Diga onde a mercadoria estava.')
    .max(120, 'Use até 120 caracteres em "onde estava".'),
  caixas: z.number().int().min(0).max(100_000).nullable().default(null),
});

export type DadosLocalizada = z.output<typeof localizadaSchema>;

export function podeVender(nota: { status: StatusNota }): boolean {
  return nota.status === 'pendente';
}

export function podeReabrir(nota: { status: StatusNota }): boolean {
  return nota.status === 'devolvido' || nota.status === 'venda';
}

export function podeLocalizar(nota: { status: StatusNota; tipo: TipoNota }): boolean {
  return nota.tipo === 'falta' && nota.status === 'arquivada';
}

/** Data de venda não pode ser depois de hoje (`AAAA-MM-DD`, comparação de texto). */
export function dataVendaValida(data: string, hoje: string): boolean {
  return data <= hoje;
}

/** Frases do histórico da nota (`depois.detalhe`). */
export function detalheVenda(venda: { motivo: string; numeroDocumento: string }): string {
  return `documento ${venda.numeroDocumento} · ${venda.motivo.toLowerCase()}`;
}

export function detalheLocalizada(dados: { ondeEstava: string; caixas: number | null }): string {
  const caixas =
    dados.caixas === null ? '' : ` · ${dados.caixas} ${dados.caixas === 1 ? 'caixa' : 'caixas'}`;
  return `estava em: ${dados.ondeEstava}${caixas}`;
}
