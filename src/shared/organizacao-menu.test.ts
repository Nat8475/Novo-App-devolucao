import { describe, expect, it } from 'vitest';
import {
  idGrupo,
  organizacaoDoPadrao,
  organizacaoMenuSchema,
  organizarMenu,
} from './organizacao-menu';

const padrao = [
  { titulo: 'Operação', itens: [{ caminho: '/lancamento' }, { caminho: '/notas' }] },
  { titulo: 'Cadastros', itens: [{ caminho: '/fornecedores' }, { caminho: '/catalogo' }] },
  { titulo: 'Sistema', itens: [{ caminho: '/painel-admin' }] },
];

const caminhos = (grupos: ReturnType<typeof organizarMenu>) =>
  grupos.map((g) => [g.titulo, g.itens.map((i) => i.caminho)]);

describe('organizarMenu', () => {
  it('sem organização gravada, vale o padrão', () => {
    expect(caminhos(organizarMenu(padrao, organizacaoMenuSchema.parse({})))).toEqual([
      ['Operação', ['/lancamento', '/notas']],
      ['Cadastros', ['/fornecedores', '/catalogo']],
      ['Sistema', ['/painel-admin']],
    ]);
  });

  it('segue a ordem, os nomes e os grupos novos do Admin e tira os ocultos', () => {
    const org = organizacaoMenuSchema.parse({
      grupos: [
        { id: 'sistema', titulo: 'Sistema', itens: ['/painel-admin'] },
        { id: 'novo-1', titulo: 'Dia a dia', itens: ['/notas', '/fornecedores'] },
        { id: 'operacao', titulo: 'Lançar', itens: ['/lancamento'] },
        { id: 'cadastros', titulo: 'Cadastros', itens: ['/catalogo'] },
      ],
      ocultos: ['/catalogo'],
    });
    expect(caminhos(organizarMenu(padrao, org))).toEqual([
      ['Sistema', ['/painel-admin']],
      ['Dia a dia', ['/notas', '/fornecedores']],
      ['Lançar', ['/lancamento']],
    ]);
  });

  it('telas novas entram no grupo padrão delas; as que não existem mais somem', () => {
    const org = organizacaoMenuSchema.parse({
      grupos: [{ id: 'operacao', titulo: 'Operação', itens: ['/notas', '/antiga'] }],
    });
    expect(caminhos(organizarMenu(padrao, org))).toEqual([
      ['Operação', ['/notas', '/lancamento']],
      ['Cadastros', ['/fornecedores', '/catalogo']],
      ['Sistema', ['/painel-admin']],
    ]);
  });

  it('organizacaoDoPadrao reproduz o menu padrão', () => {
    const org = organizacaoDoPadrao(padrao);
    expect(org.grupos.map((g) => g.id)).toEqual(['operacao', 'cadastros', 'sistema']);
    expect(caminhos(organizarMenu(padrao, org))).toEqual(
      caminhos(organizarMenu(padrao, organizacaoMenuSchema.parse({}))),
    );
  });
});

describe('organizacaoMenuSchema', () => {
  it('recusa item em dois grupos e ocultar o Painel Admin', () => {
    expect(
      organizacaoMenuSchema.safeParse({
        grupos: [
          { id: 'a', titulo: 'A', itens: ['/notas'] },
          { id: 'b', titulo: 'B', itens: ['/notas'] },
        ],
      }).error?.issues[0]?.message,
    ).toBe('Um item aparece em dois grupos do menu.');
    expect(
      organizacaoMenuSchema.safeParse({ ocultos: ['/painel-admin'] }).error?.issues[0]?.message,
    ).toBe('O Painel Admin não pode ser ocultado.');
  });
});

describe('idGrupo', () => {
  it('tira acentos e espaços', () => {
    expect(idGrupo('Operação')).toBe('operacao');
    expect(idGrupo('Filiais e comerciais')).toBe('filiais-e-comerciais');
  });
});
