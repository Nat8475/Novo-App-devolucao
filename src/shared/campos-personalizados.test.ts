import { describe, expect, it } from 'vitest';
import {
  formatarValorCampo,
  nomeRepetido,
  novoCampoSchema,
  validarValoresCampos,
  type DefinicaoCampo,
} from './campos-personalizados';

const campo = (id: number, tipo: DefinicaoCampo['tipo'], extra: Partial<DefinicaoCampo> = {}) =>
  ({
    id,
    entidade: 'nota',
    nome: `Campo ${id}`,
    tipo,
    opcoes: tipo === 'lista' ? ['Doca 1', 'Doca 2'] : [],
    obrigatorio: false,
    ajuda: '',
    ordem: id,
    ativo: true,
    ...extra,
  }) satisfies DefinicaoCampo;

const defs = [
  campo(1, 'texto'),
  campo(2, 'numero'),
  campo(3, 'data'),
  campo(4, 'lista'),
  campo(5, 'sim-nao'),
];

describe('validarValoresCampos', () => {
  it('aceita valores de cada tipo e limpa o texto', () => {
    const r = validarValoresCampos(defs, {
      '1': '  HV-1 ',
      '2': 3.5,
      '3': '2026-10-19',
      '4': 'Doca 2',
      '5': false,
    });
    expect(r).toEqual({
      ok: true,
      valores: { '1': 'HV-1', '2': 3.5, '3': '2026-10-19', '4': 'Doca 2', '5': false },
    });
  });

  it.each([
    ['2', '3', 'Informe um número em "Campo 2".'],
    ['3', '2026-02-30', 'Informe uma data válida em "Campo 3".'],
    ['4', 'Doca 9', 'Escolha uma opção da lista em "Campo 4".'],
    ['5', 'sim', 'Escolha Sim ou Não em "Campo 5".'],
    ['1', 12, 'O campo "Campo 1" deve ser um texto.'],
  ])('recusa valor do tipo errado (campo %s)', (id, valor, erro) => {
    expect(validarValoresCampos(defs, { [id]: valor })).toEqual({ ok: false, erro });
  });

  it('exige o obrigatório e apaga o vazio', () => {
    const obrig = [campo(1, 'texto', { obrigatorio: true, nome: 'Lote' })];
    expect(validarValoresCampos(obrig, { '1': '  ' })).toEqual({
      ok: false,
      erro: 'Preencha o campo "Lote".',
    });
    expect(validarValoresCampos(defs, { '1': '' }, { '1': 'antes' })).toEqual({
      ok: true,
      valores: {},
    });
  });

  it('mantém valores de campos desativados ou desconhecidos', () => {
    const r = validarValoresCampos(
      [campo(1, 'texto', { ativo: false, obrigatorio: true })],
      { '1': 'novo', '99': 'x' },
      { '1': 'antigo', '7': 'outro' },
    );
    expect(r).toEqual({ ok: true, valores: { '1': 'antigo', '7': 'outro' } });
  });

  it('aceita o valor já gravado mesmo se a opção saiu da lista', () => {
    expect(validarValoresCampos(defs, { '4': 'Doca velha' }, { '4': 'Doca velha' })).toEqual({
      ok: true,
      valores: { '4': 'Doca velha' },
    });
  });
});

describe('definição do campo', () => {
  it('lista exige opções; opções repetidas são recusadas', () => {
    const base = { entidade: 'nota', nome: 'Doca', tipo: 'lista' };
    expect(novoCampoSchema.safeParse(base).success).toBe(false);
    expect(novoCampoSchema.safeParse({ ...base, opcoes: ['A', 'a'] }).success).toBe(false);
    expect(novoCampoSchema.safeParse({ ...base, opcoes: ['A', 'B'] }).success).toBe(true);
  });

  it('nome único sem diferenciar maiúsculas', () => {
    const existentes = [{ id: 1, nome: 'Lote do Produto' }];
    expect(nomeRepetido(' lote do produto', existentes)).toBe(true);
    expect(nomeRepetido('LOTE DO PRODUTO', existentes, 1)).toBe(false);
    expect(nomeRepetido('Lote', existentes)).toBe(false);
  });
});

it('formatarValorCampo', () => {
  expect(formatarValorCampo('data', '2026-10-19')).toBe('19/10/2026');
  expect(formatarValorCampo('sim-nao', true)).toBe('Sim');
  expect(formatarValorCampo('numero', 1234.5)).toBe('1.234,5');
  expect(formatarValorCampo('texto', undefined)).toBe('—');
});
