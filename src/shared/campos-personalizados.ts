import { z } from 'zod';
import type { Permissao } from './permissoes';

/**
 * Campos personalizados (requisitos §17; rodada 3c, "Listas e campos"): campos criados pelo Admin
 * em NFDs, fornecedores e transferências. Os valores ficam na coluna `campos_personalizados` de
 * cada registro, pela chave do id do campo em texto.
 */
export const ENTIDADES_CAMPO = ['nota', 'fornecedor', 'transferencia'] as const;
export type EntidadeCampo = (typeof ENTIDADES_CAMPO)[number];

export const ROTULOS_ENTIDADE_CAMPO: Record<EntidadeCampo, string> = {
  nota: 'NFD',
  fornecedor: 'Fornecedor',
  transferencia: 'Transferência',
};

/** Quem grava os valores em cada entidade (a mesma permissão de quem altera a entidade). */
export const PERMISSOES_VALORES_CAMPO: Record<EntidadeCampo, Permissao[]> = {
  nota: ['lancarNfd', 'lancamentoManual'],
  fornecedor: ['cadastrarFornecedores'],
  transferencia: ['gerenciarTransferencias'],
};

export const TIPOS_CAMPO = ['texto', 'numero', 'data', 'lista', 'sim-nao'] as const;
export type TipoCampo = (typeof TIPOS_CAMPO)[number];

export const ROTULOS_TIPO_CAMPO: Record<TipoCampo, string> = {
  texto: 'Texto',
  numero: 'Número',
  data: 'Data',
  lista: 'Lista',
  'sim-nao': 'Sim/Não',
};

/** Tamanho máximo do valor de um campo de texto. */
export const MAX_TEXTO_CAMPO = 500;

export type ValorCampo = string | number | boolean | null;
export type ValoresCampos = Record<string, ValorCampo>;

/** Valores enviados pelas telas (conferidos depois contra as definições com `validarValoresCampos`). */
export const valoresCamposSchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
  .refine((v) => Object.keys(v).length <= 200, 'Valores demais nos campos personalizados.');

const opcoesSchema = z
  .array(z.string().trim().min(1, 'A opção não pode ficar vazia.').max(80))
  .max(100, 'Use no máximo 100 opções.')
  .refine((l) => new Set(l.map(chaveNome)).size === l.length, 'Há opções repetidas.');

/** O que o Admin edita num campo (o tipo e a entidade não mudam depois de criado). */
export const alteracaoCampoSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(1, 'Informe o nome do campo.')
    .max(60, 'Use no máximo 60 caracteres.'),
  opcoes: opcoesSchema.default([]),
  obrigatorio: z.boolean().default(false),
  ajuda: z.string().trim().max(200, 'Use no máximo 200 caracteres.').default(''),
  ativo: z.boolean().default(true),
});

export const novoCampoSchema = alteracaoCampoSchema
  .extend({
    entidade: z.enum(ENTIDADES_CAMPO, { error: 'Escolha onde o campo aparece.' }),
    tipo: z.enum(TIPOS_CAMPO, { error: 'Escolha o tipo do campo.' }),
  })
  .superRefine((c, ctx) => {
    const erro = erroOpcoes(c.tipo, c.opcoes);
    if (erro) ctx.addIssue({ code: 'custom', path: ['opcoes'], message: erro });
  });

export type NovoCampo = z.output<typeof novoCampoSchema>;
export type AlteracaoCampo = z.output<typeof alteracaoCampoSchema>;

export const ordemCamposSchema = z.object({
  entidade: z.enum(ENTIDADES_CAMPO),
  ids: z.array(z.number().int().positive()).max(500),
});

/** Definição como a API devolve. */
export type DefinicaoCampo = {
  id: number;
  entidade: EntidadeCampo;
  nome: string;
  tipo: TipoCampo;
  opcoes: string[];
  obrigatorio: boolean;
  ajuda: string;
  ordem: number;
  ativo: boolean;
};

/** Lista precisa de ao menos uma opção; os outros tipos não têm opções. */
export function erroOpcoes(tipo: TipoCampo, opcoes: readonly string[]): string | null {
  return tipo === 'lista' && opcoes.length === 0 ? 'Informe ao menos uma opção da lista.' : null;
}

/** Nome comparado sem diferenciar maiúsculas nem espaços nas pontas. */
function chaveNome(nome: string) {
  return nome.trim().toLocaleLowerCase('pt-BR');
}

/** Já existe outro campo com este nome na mesma entidade? (ativo ou não, como o índice do banco). */
export function nomeRepetido(
  nome: string,
  existentes: readonly { id: number; nome: string }[],
  excetoId?: number,
): boolean {
  return existentes.some((c) => c.id !== excetoId && chaveNome(c.nome) === chaveNome(nome));
}

const vazio = (v: ValorCampo | undefined) => v === undefined || v === null || v === '';

function dataValida(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** Confere um valor contra o tipo; devolve o valor normalizado ou o erro. */
function conferirValor(
  campo: DefinicaoCampo,
  v: ValorCampo,
): { ok: true; valor: ValorCampo } | { ok: false; erro: string } {
  const nome = `"${campo.nome}"`;
  switch (campo.tipo) {
    case 'texto': {
      if (typeof v !== 'string') return { ok: false, erro: `O campo ${nome} deve ser um texto.` };
      const t = v.trim();
      if (t.length > MAX_TEXTO_CAMPO) {
        return { ok: false, erro: `Use no máximo ${MAX_TEXTO_CAMPO} caracteres em ${nome}.` };
      }
      return { ok: true, valor: t };
    }
    case 'numero':
      return typeof v === 'number' && Number.isFinite(v)
        ? { ok: true, valor: v }
        : { ok: false, erro: `Informe um número em ${nome}.` };
    case 'data':
      return typeof v === 'string' && dataValida(v)
        ? { ok: true, valor: v }
        : { ok: false, erro: `Informe uma data válida em ${nome}.` };
    case 'lista':
      return typeof v === 'string' && campo.opcoes.includes(v)
        ? { ok: true, valor: v }
        : { ok: false, erro: `Escolha uma opção da lista em ${nome}.` };
    case 'sim-nao':
      return typeof v === 'boolean'
        ? { ok: true, valor: v }
        : { ok: false, erro: `Escolha Sim ou Não em ${nome}.` };
  }
}

/**
 * Confere os valores enviados contra as definições ativas da entidade e devolve o JSON a gravar.
 * - Campos ativos: valor conferido pelo tipo; vazio apaga; obrigatório não pode ficar vazio.
 * - Valor igual ao já gravado passa sem conferir (ex.: opção que saiu da lista continua).
 * - Campos desativados ou desconhecidos: mantém o que já estava gravado (valores antigos continuam
 *   legíveis) e ignora o que vier da tela.
 */
export function validarValoresCampos(
  definicoes: readonly DefinicaoCampo[],
  enviados: ValoresCampos,
  anteriores: ValoresCampos = {},
): { ok: true; valores: ValoresCampos } | { ok: false; erro: string } {
  const valores: ValoresCampos = { ...anteriores };
  for (const campo of definicoes) {
    if (!campo.ativo) continue;
    const chave = String(campo.id);
    const v = enviados[chave];
    if (vazio(v) || (typeof v === 'string' && !v.trim())) {
      if (campo.obrigatorio) return { ok: false, erro: `Preencha o campo "${campo.nome}".` };
      delete valores[chave];
      continue;
    }
    if (v === anteriores[chave]) continue;
    const r = conferirValor(campo, v!);
    if (!r.ok) return r;
    valores[chave] = r.valor;
  }
  return { ok: true, valores };
}

/** Valor para mostrar ("Sim", "12/10/2026", "3,5"…); vazio vira "—". */
export function formatarValorCampo(tipo: TipoCampo, v: ValorCampo | undefined): string {
  if (vazio(v)) return '—';
  if (tipo === 'sim-nao') return v ? 'Sim' : 'Não';
  if (tipo === 'data' && typeof v === 'string' && dataValida(v)) {
    const [a, m, d] = v.split('-');
    return `${d}/${m}/${a}`;
  }
  if (typeof v === 'number') return v.toLocaleString('pt-BR');
  return String(v);
}
