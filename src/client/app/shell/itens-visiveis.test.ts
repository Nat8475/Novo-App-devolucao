import { describe, expect, it } from 'vitest';
import { abasVisiveis, definirOrganizacaoMenu, gruposVisiveis, mostraAbas } from './itens-visiveis';

describe('abasVisiveis', () => {
  it('mostra Notas, Transferências e Avisos para quem consulta', () => {
    expect(abasVisiveis(['consultar']).map((a) => a.titulo)).toEqual([
      'Notas',
      'Transferências',
      'Avisos',
    ]);
  });

  it('mostra a Conferência para quem confere', () => {
    expect(abasVisiveis(['consultar', 'conferencia']).map((a) => a.titulo)).toEqual([
      'Notas',
      'Transferências',
      'Conferência',
      'Avisos',
    ]);
  });

  it('esconde Notas e Transferências de quem não pode consultá-las', () => {
    expect(abasVisiveis(['painelAdmin']).map((a) => a.titulo)).toEqual(['Avisos']);
  });
});

describe('mostraAbas', () => {
  it('aparece nas telas de consulta', () => {
    expect(mostraAbas('/notas')).toBe(true);
    expect(mostraAbas('/transferencias')).toBe(true);
    expect(mostraAbas('/fornecedores/3')).toBe(true);
  });

  it('some no lançamento e na nota em página inteira', () => {
    expect(mostraAbas('/lancamento')).toBe(false);
    expect(mostraAbas('/lancamento/manual')).toBe(false);
    expect(mostraAbas('/notas/12')).toBe(false);
  });
});

describe('gruposVisiveis com a organização do Admin', () => {
  const org = {
    grupos: [
      { id: 'sistema', titulo: 'Sistema', itens: ['/painel-admin'] },
      { id: 'dia-a-dia', titulo: 'Dia a dia', itens: ['/notas', '/lancamento'] },
    ],
    ocultos: ['/catalogo-de-produtos', '/transferencias'],
  };

  it('segue a ordem e os nomes, tira os ocultos e os sem permissão', () => {
    const grupos = gruposVisiveis(['consultar'], org);
    expect(grupos.map((g) => g.titulo)).toEqual(['Dia a dia', 'Gestão', 'Cadastros']);
    expect(grupos[0].itens.map((i) => i.caminho)).toEqual(['/notas']);
    const admin = gruposVisiveis(['consultar', 'painelAdmin', 'catalogoProdutos'], org).flatMap(
      (g) => g.itens.map((i) => i.caminho),
    );
    expect(admin).not.toContain('/catalogo-de-produtos');
    expect(admin[0]).toBe('/painel-admin');
  });

  it('a organização definida vale para as chamadas sem ela (menus e busca)', () => {
    definirOrganizacaoMenu(org);
    try {
      expect(gruposVisiveis(['consultar'])[0].titulo).toBe('Dia a dia');
      expect(abasVisiveis(['consultar']).map((a) => a.titulo)).toEqual(['Notas', 'Avisos']);
    } finally {
      definirOrganizacaoMenu({ grupos: [], ocultos: [] });
    }
    expect(gruposVisiveis(['consultar'])[0].titulo).toBe('Operação');
  });
});
