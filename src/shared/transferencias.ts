import { z } from 'zod';
import { valoresCamposSchema } from './campos-personalizados';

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

// ---------------------------------------------------------------------------------------------
// Formulários e regras da área (Fase 2, rodada 1)
// ---------------------------------------------------------------------------------------------

const DIA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Data sem hora (`AAAA-MM-DD`) válida. */
const diaSchema = (mensagem: string) =>
  z
    .string({ error: mensagem })
    .regex(DIA_REGEX, mensagem)
    .refine((dia) => !Number.isNaN(diaParaMs(dia)), mensagem);

const textoCurto = (maximo: number) => z.string().trim().max(maximo).default('');

const frotaSchema = z
  .array(z.string().trim())
  .default([])
  .transform((frota) => frota.filter(Boolean))
  .superRefine((frota, ctx) => {
    const problema = conferirFrota(frota);
    if (problema) ctx.addIssue({ code: 'custom', message: problema });
  });

/** Nova transferência (requisitos §9.1; rodada 4, "Nova transferência"). */
export const novaTransferenciaSchema = z.object({
  notas: z
    .array(z.number().int().positive())
    .min(1, 'Escolha ao menos uma nota pendente.')
    .max(200, 'Use no máximo 200 notas numa transferência.'),
  tipoFrete: z
    .string({ error: 'Escolha o tipo de frete.' })
    .trim()
    .min(1, 'Escolha o tipo de frete.'),
  /** Exigido quando o tipo de frete pede (conferido na API com a lista do Admin). */
  freteCentavos: z
    .number()
    .int()
    .min(0, 'O valor do frete não pode ser negativo.')
    .nullable()
    .default(null),
  agendadaPara: diaSchema('Informe a data de agendamento.'),
  transportadora: textoCurto(120),
  pedido: textoCurto(60),
  motorista: textoCurto(120),
  frota: frotaSchema,
  pallets: z
    .number()
    .int()
    .min(0, 'Os pallets não podem ser negativos.')
    .max(999)
    .nullable()
    .default(null),
  /** null = "Nenhuma" (a Matriz entrega direto). */
  filialId: z.number().int().positive().nullable().default(null),
  observacoes: textoCurto(1000),
  /** Conferidos na API contra as definições ativas. */
  camposPersonalizados: valoresCamposSchema.default({}),
});

export type DadosNovaTransferencia = z.output<typeof novaTransferenciaSchema>;
export type FormNovaTransferencia = z.input<typeof novaTransferenciaSchema>;

/** Reagendar (rodada 4, tela 5): nova data, motivo e, se mudou, motorista e frota. */
export const reagendarSchema = z.object({
  agendadaPara: diaSchema('Informe a nova data.'),
  motivo: z.string().trim().min(3, 'Diga o motivo do reagendamento.').max(500),
  /** Ausentes = mantém os da transferência. */
  motorista: z.string().trim().max(120).optional(),
  frota: z
    .array(z.string().trim())
    .transform((frota) => frota.filter(Boolean))
    .superRefine((frota, ctx) => {
      const problema = conferirFrota(frota);
      if (problema) ctx.addIssue({ code: 'custom', message: problema });
    })
    .optional(),
});

export type DadosReagendar = z.output<typeof reagendarSchema>;

export const cancelarSchema = z.object({
  motivo: z.string().trim().min(3, 'Diga o motivo do cancelamento.').max(500),
});

/** Registrar entrega (rodada 4, tela 6). Os comprovantes vão como arquivos no mesmo envio. */
export const entregaSchema = z.object({
  entregueEm: diaSchema('Informe a data da entrega.'),
  recebedor: z.string().trim().min(2, 'Diga quem recebeu.').max(120),
  observacao: textoCurto(500),
});

export type DadosEntrega = z.output<typeof entregaSchema>;

/** Comprovantes por entrega e limites de cada arquivo (canhoto e comunicado). */
export const LIMITE_COMPROVANTES = 10;
export const TIPOS_ARQUIVO_COMPROVANTE = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
export const MAXIMO_BYTES_COMPROVANTE = 10 * 1024 * 1024;

/** Problema do arquivo de comprovante para a tela, ou null. */
export function conferirComprovante(arquivo: { type: string; size: number }): string | null {
  if (!(TIPOS_ARQUIVO_COMPROVANTE as readonly string[]).includes(arquivo.type)) {
    return 'Envie o comprovante em PDF ou imagem (JPEG, PNG ou WebP).';
  }
  if (arquivo.size === 0) return 'O arquivo do comprovante está vazio.';
  if (arquivo.size > MAXIMO_BYTES_COMPROVANTE) {
    return 'O comprovante passa de 10 MB. Envie um menor.';
  }
  return null;
}

export const protocoloSchema = z.object({
  transferencias: z
    .array(z.number().int().positive())
    .min(1, 'Selecione ao menos uma transferência.')
    .max(100, 'Use no máximo 100 transferências num protocolo.'),
});

/** Abas da lista (rodada 4, tela 1). */
export const ABAS_TRANSFERENCIAS = [
  'em-transferencia',
  'vencidas',
  'concluidas',
  'canceladas',
  'todas',
] as const;

export type AbaTransferencias = (typeof ABAS_TRANSFERENCIAS)[number];

/** Resultado da conferência por bipagem mostrado na lista e no detalhe. */
export const SITUACOES_CONFERENCIA_TRANSFERENCIA = [
  'em-andamento',
  'conferida',
  'divergente',
] as const;

export type SituacaoConferenciaTransferencia = (typeof SITUACOES_CONFERENCIA_TRANSFERENCIA)[number];

export const ROTULOS_CONFERENCIA_TRANSFERENCIA: Record<SituacaoConferenciaTransferencia, string> = {
  'em-andamento': 'Em conferência',
  conferida: 'Conferida',
  divergente: 'Divergência',
};

/** Filtros da lista; valor inválido volta ao padrão, sem erro. */
export const filtrosTransferenciasSchema = z.object({
  aba: z.enum(ABAS_TRANSFERENCIAS).catch('em-transferencia').default('em-transferencia'),
  filialId: z.coerce.number().int().positive().optional().catch(undefined),
  fornecedorId: z.coerce.number().int().positive().optional().catch(undefined),
  /** Motorista, frota, código (TR-…) ou fornecedor. */
  busca: z.string().trim().max(80).optional().catch(undefined),
  frete: z.string().trim().max(60).optional().catch(undefined),
  conferencia: z
    .enum([...SITUACOES_CONFERENCIA_TRANSFERENCIA, 'sem'])
    .optional()
    .catch(undefined),
  /** Dia da agenda (`AAAA-MM-DD`). */
  dia: z.string().regex(DIA_REGEX).optional().catch(undefined),
});

export type FiltrosTransferencias = z.output<typeof filtrosTransferenciasSchema>;

/** O tipo de frete exige o valor digitado? Tipo fora da lista: null (não existe). */
export function tipoFreteExigeValor(
  tipos: readonly { nome: string; exigeValor: boolean }[],
  nome: string,
): boolean | null {
  const tipo = tipos.find((t) => t.nome === nome);
  return tipo ? tipo.exigeValor : null;
}

/** "10/10" de `AAAA-MM-DD`. */
export function diaCurto(dia: string): string {
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
}

/** "10/10/2026" de `AAAA-MM-DD`. */
export function diaCompleto(dia: string): string {
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
}

const NOMES_DIA_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** "Qui" de `AAAA-MM-DD`. */
export function diaDaSemana(dia: string): string {
  return NOMES_DIA_SEMANA[new Date(diaParaMs(dia)).getUTCDay()];
}

/** Os próximos `n` dias a partir de `inicio` (`AAAA-MM-DD`), para a agenda. */
export function proximosDias(inicio: string, n = 7): string[] {
  const base = diaParaMs(inicio);
  return Array.from({ length: n }, (_, i) => msParaDia(base + i * 86_400_000));
}

/** Transferência como o protocolo precisa (requisitos §9.6). */
export type TransferenciaDoProtocolo = {
  id: number;
  frota: readonly string[];
  motorista: string;
  agendadaPara: string;
  fornecedor: string;
  nfds: readonly number[];
};

/**
 * Aviso antes de gerar o protocolo (requisitos §9.6): frotas (composição inteira) ou datas
 * diferentes entre as transferências selecionadas.
 */
export function avisoDoProtocolo(lista: readonly TransferenciaDoProtocolo[]): {
  frotasDiferentes: boolean;
  datasDiferentes: boolean;
} {
  const frotas = new Set(lista.map((t) => formatarFrota(t.frota)));
  const datas = new Set(lista.map((t) => t.agendadaPara));
  return { frotasDiferentes: frotas.size > 1, datasDiferentes: datas.size > 1 };
}

/**
 * Linhas do protocolo: uma por veículo (mesma composição de frota), com o motorista, e cada
 * fornecedor com as suas NFDs ("GALLO: 24305, 24306").
 */
export function linhasDoProtocolo(lista: readonly TransferenciaDoProtocolo[]) {
  type Linha = {
    frota: string;
    motoristas: string[];
    clientes: Map<string, number[]>;
    transferencias: number[];
  };
  const porFrota = new Map<string, Linha>();
  for (const t of lista) {
    const frota = formatarFrota(t.frota);
    const linha: Linha = porFrota.get(frota) ?? {
      frota,
      motoristas: [],
      clientes: new Map(),
      transferencias: [],
    };
    if (t.motorista && !linha.motoristas.includes(t.motorista)) linha.motoristas.push(t.motorista);
    linha.clientes.set(t.fornecedor, [...(linha.clientes.get(t.fornecedor) ?? []), ...t.nfds]);
    linha.transferencias.push(t.id);
    porFrota.set(frota, linha);
  }
  return [...porFrota.values()].map((l) => ({
    frota: l.frota,
    motorista: l.motoristas.join(', '),
    clientes: [...l.clientes].map(([fornecedor, nfds]) => ({ fornecedor, nfds })),
    transferencias: l.transferencias,
  }));
}
