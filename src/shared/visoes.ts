import { z } from 'zod';
import { filtrosNotasSchema, type FiltrosNotas } from './lista-notas';

/**
 * Visões salvas (requisitos §16.2; rodada 8, `2-visoes-e-ambiente-de-testes.html`): filtros,
 * colunas e ordenação com nome. Cada um ordena, renomeia e exclui as suas e esconde as publicadas.
 * Publicar para um cargo ou para todos exige a permissão "Publicar visões" (§5.2).
 */

/** Telas que têm visões. Por enquanto só a lista de notas. */
export const TELAS_VISAO = ['notas'] as const;
export type TelaVisao = (typeof TELAS_VISAO)[number];
export const ROTULOS_TELAS_VISAO: Record<TelaVisao, string> = { notas: 'Notas' };

/** Quem vê a visão: só quem criou, um cargo ou todos. */
export const ALCANCES_VISAO = ['eu', 'cargo', 'todos'] as const;
export type AlcanceVisao = (typeof ALCANCES_VISAO)[number];

/** Tabela ou quadro por status. */
export const LAYOUTS_VISAO = ['tabela', 'quadro'] as const;
export type LayoutVisao = (typeof LAYOUTS_VISAO)[number];

/** Visões que cada pessoa pode ter (as publicadas por outros não contam). */
export const LIMITE_VISOES_POR_USUARIO = 50;

/** Filtros guardados na visão: os da lista (com colunas e ordem), sem a página. */
export const filtrosVisaoSchema = filtrosNotasSchema.omit({ pagina: true, porPagina: true });
export type FiltrosVisao = z.output<typeof filtrosVisaoSchema>;

const nomeSchema = z
  .string()
  .trim()
  .min(1, 'Dê um nome à visão.')
  .max(60, 'Use até 60 caracteres no nome.');

/** O que a janela "Salvar visão" pede (o resto vem da lista aberta). */
export const formularioVisaoSchema = z
  .object({
    nome: nomeSchema,
    alcance: z.enum(ALCANCES_VISAO),
    cargoId: z.number().int().positive().nullable(),
    mostrarComoAba: z.boolean(),
    favorito: z.boolean(),
    inicial: z.boolean(),
  })
  .refine((v) => v.alcance !== 'cargo' || v.cargoId, {
    message: 'Escolha o cargo que vê esta visão.',
    path: ['cargoId'],
  });

export type FormularioVisao = z.output<typeof formularioVisaoSchema>;

/** Visão nova: o formulário com os filtros e o modo (tabela ou quadro) da lista. */
export const novaVisaoSchema = z
  .object({
    nome: nomeSchema,
    tela: z.enum(TELAS_VISAO).default('notas'),
    filtros: filtrosVisaoSchema,
    layout: z.enum(LAYOUTS_VISAO).default('tabela'),
    alcance: z.enum(ALCANCES_VISAO).default('eu'),
    cargoId: z.number().int().positive().nullish(),
    mostrarComoAba: z.boolean().default(true),
    favorito: z.boolean().default(false),
    inicial: z.boolean().default(false),
  })
  .refine((v) => v.alcance !== 'cargo' || v.cargoId, {
    message: 'Escolha o cargo que vê esta visão.',
    path: ['cargoId'],
  });

export const renomearVisaoSchema = z.object({ nome: nomeSchema });

/** "Salvar alterações": os filtros, colunas, ordem e o modo da lista aberta (só quem criou). */
export const atualizarVisaoSchema = z.object({
  filtros: filtrosVisaoSchema,
  layout: z.enum(LAYOUTS_VISAO),
});

/** Quantas abas de visão têm contador (as primeiras, na ordem da pessoa). */
export const LIMITE_CONTADORES_VISOES = 30;

/** Ajustes de cada pessoa numa visão (dela ou publicada): aba, favorito e visão inicial. */
export const ajustesVisaoSchema = z.object({
  mostrarComoAba: z.boolean().optional(),
  favorito: z.boolean().optional(),
  inicial: z.boolean().optional(),
});

/** Ordem das abas: os ids das visões, na ordem escolhida. */
export const ordemVisoesSchema = z.object({
  ids: z.array(z.number().int().positive()).max(500),
});

/**
 * Parâmetros da URL da lista para abrir a visão: só o que difere do padrão, mais `visao=<id>`
 * (marca a aba).
 */
export function queryDaVisao(id: number, filtros: Partial<FiltrosNotas>): Record<string, string> {
  const completos = filtrosNotasSchema.parse(filtros);
  const padrao = filtrosNotasSchema.parse({});
  const query: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(completos)) {
    if (chave === 'pagina' || chave === 'porPagina' || valor === undefined || valor === '')
      continue;
    if (String(valor) === String(padrao[chave as keyof typeof padrao])) continue;
    query[chave] = String(valor);
  }
  query.visao = String(id);
  return query;
}

/**
 * A lista aberta mudou em relação à visão salva? Compara só o que fica salvo (filtros, colunas,
 * ordem e tabela/quadro); a página não conta.
 */
export function visaoMudou(
  visao: { id: number; filtros: Partial<FiltrosNotas>; layout: LayoutVisao },
  filtros: Partial<FiltrosNotas>,
  layout: LayoutVisao,
): boolean {
  if (visao.layout !== layout) return true;
  const salva = queryDaVisao(visao.id, visao.filtros);
  const aberta = queryDaVisao(visao.id, filtros);
  const chaves = new Set([...Object.keys(salva), ...Object.keys(aberta)]);
  return [...chaves].some((chave) => salva[chave] !== aberta[chave]);
}

/** "minha", "minha · todos", "publicada por Ana · Operação"… (rodada 8, gerenciar abas). */
export function descreverVisao(visao: {
  minha: boolean;
  alcance: AlcanceVisao;
  dono: string;
  cargo: string | null;
}): string {
  const para = visao.alcance === 'todos' ? 'todos' : (visao.cargo ?? 'cargo excluído');
  if (visao.minha) return visao.alcance === 'eu' ? 'minha' : `minha · publicada para ${para}`;
  return `publicada por ${visao.dono} · ${para}`;
}
