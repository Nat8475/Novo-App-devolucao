import { describe, expect, it } from 'vitest';
import {
  alteracaoPreferenciasSchema,
  juntarPreferencias,
  PREFERENCIAS_PADRAO,
  resolverPreferencias,
} from './preferencias';

describe('preferências', () => {
  it('usa o padrão do sistema quando nada foi escolhido', () => {
    expect(resolverPreferencias({})).toEqual(PREFERENCIAS_PADRAO);
    expect(resolverPreferencias(null)).toEqual(PREFERENCIAS_PADRAO);
    expect(PREFERENCIAS_PADRAO).toMatchObject({
      posicaoMenu: 'lateral',
      modoMenu: 'expandido',
      tema: 'claro',
      telaInicial: 'notas',
      detalheNota: 'painel',
    });
  });

  it('mantém o que foi escolhido', () => {
    expect(resolverPreferencias({ posicaoMenu: 'topo', tema: 'escuro' })).toMatchObject({
      posicaoMenu: 'topo',
      tema: 'escuro',
      visaoNotas: 'tabela',
    });
  });

  it('guarda as opções da leitura de código', () => {
    expect(resolverPreferencias({ leituraSom: false, leituraContinua: 'sim' })).toMatchObject({
      leituraSom: false,
      leituraVibracao: true,
      leituraContinua: true,
    });
  });

  it('guarda as opções das tabelas e recusa coluna repetida, desconhecida ou nenhuma', () => {
    expect(PREFERENCIAS_PADRAO).toMatchObject({ tabelaPorPagina: 50, tabelaZebrada: false });
    const p = resolverPreferencias({
      tabelaColunasNotas: ['valor', 'tipo'],
      tabelaPorPagina: 100,
      tabelaZebrada: true,
      tabelaCabecalhoFixo: true,
      tabelaQuebraTexto: true,
      tabelaPrimeiraColunaFixa: true,
    });
    expect(p).toMatchObject({
      tabelaColunasNotas: ['valor', 'tipo'],
      tabelaPorPagina: 100,
      tabelaZebrada: true,
      tabelaCabecalhoFixo: true,
      tabelaQuebraTexto: true,
      tabelaPrimeiraColunaFixa: true,
    });
    for (const colunas of [['valor', 'valor'], ['xyz'], []]) {
      expect(resolverPreferencias({ tabelaColunasNotas: colunas }).tabelaColunasNotas).toEqual(
        PREFERENCIAS_PADRAO.tabelaColunasNotas,
      );
    }
    expect(resolverPreferencias({ tabelaPorPagina: 30 }).tabelaPorPagina).toBe(50);
    expect(alteracaoPreferenciasSchema.safeParse({ tabelaPorPagina: 30 }).success).toBe(false);
  });

  it('valor inválido volta ao padrão sem perder os outros', () => {
    const p = resolverPreferencias({
      posicaoMenu: 'diagonal',
      corDestaque: 'azul',
      fonte: 'grande',
    });
    expect(p.posicaoMenu).toBe('lateral');
    expect(p.corDestaque).toBe('sistema');
    expect(p.fonte).toBe('grande');
  });

  it('o padrão do Admin vale no que a pessoa não escolheu', () => {
    const padroes = { valores: { tema: 'automatico', densidade: 'compacta' }, travadas: [] };
    expect(resolverPreferencias({ tema: 'escuro' }, padroes)).toMatchObject({
      tema: 'escuro',
      densidade: 'compacta',
    });
  });

  it('opção travada fica com o valor do Admin (ou o do sistema)', () => {
    const padroes = {
      valores: { animacoes: 'reduzidas' },
      travadas: ['animacoes', 'tema'] as const,
    };
    expect(resolverPreferencias({ animacoes: 'ligadas', tema: 'escuro' }, padroes)).toMatchObject({
      animacoes: 'reduzidas',
      tema: 'claro',
    });
  });

  it('a alteração aceita só as opções enviadas e null para voltar ao padrão', () => {
    const alteracao = alteracaoPreferenciasSchema.parse({ tema: 'escuro', fonte: null });
    expect(alteracao).toEqual({ tema: 'escuro', fonte: null });
    expect(juntarPreferencias({ fonte: 'grande', modoMenu: 'oculto', lixo: 1 }, alteracao)).toEqual(
      { tema: 'escuro', modoMenu: 'oculto' },
    );
  });

  it('recusa atalho com combinação inválida', () => {
    expect(alteracaoPreferenciasSchema.safeParse({ atalhos: { busca: 'Ctrl+Ç Ç' } }).success).toBe(
      false,
    );
    expect(alteracaoPreferenciasSchema.parse({ atalhos: { busca: 'Alt+B' } })).toEqual({
      atalhos: { busca: 'Alt+B' },
    });
  });

  it('guarda as notificações e ignora tipo desconhecido inteiro', () => {
    const avisos = { 'nfd-nova': { sistema: false, email: 'resumo' } };
    expect(resolverPreferencias({ notificacoes: avisos }).notificacoes).toEqual(avisos);
    expect(
      resolverPreferencias({ notificacoes: { inventado: { sistema: true, email: 'nao' } } })
        .notificacoes,
    ).toEqual({});
  });
});
