import { describe, expect, it } from 'vitest';
import { configuracoesSchema, resolverConfiguracao } from '../configuracoes';
import { classificarNfd } from './ler-xml';
import { repetidoNosPadroes } from './padroes-classificacao';

const padrao = resolverConfiguracao('classificacaoNotas', undefined);

describe('padrões de texto de classificação', () => {
  it('padrão: "acerto de faltas" e "acerto de avarias"', () => {
    expect(padrao.padroesFalta).toEqual(['acerto de faltas']);
    expect(padrao.padroesAvaria).toEqual(['acerto de avarias']);
  });

  it('textos novos passam a classificar a nota', () => {
    const regras = configuracoesSchema.classificacaoNotas.parse({
      ...padrao,
      padroesFalta: ['acerto de faltas', 'Falta de mercadoria'],
    });
    expect(classificarNfd('NFD REF. FALTA DE MERCADORIA NA ENTREGA', regras)).toBe('falta');
    expect(classificarNfd('Acerto de Avarias conforme laudo', regras)).toBe('avaria');
    expect(classificarNfd('Devolução', regras)).toBeNull();
  });

  it('recusa texto curto, lista vazia e texto repetido', () => {
    const curto = configuracoesSchema.classificacaoNotas.safeParse({ padroesFalta: ['ab'] });
    expect(curto.error?.issues[0]?.message).toBe(
      'Cada texto de classificação tem pelo menos 3 letras.',
    );
    const vazio = configuracoesSchema.classificacaoNotas.safeParse({ padroesAvaria: [] });
    expect(vazio.error?.issues[0]?.message).toBe('Informe pelo menos um texto para avaria.');
    const nosDois = configuracoesSchema.classificacaoNotas.safeParse({
      padroesFalta: ['acerto'],
      padroesAvaria: ['Acêrto'],
    });
    expect(nosDois.error?.issues[0]?.message).toBe(
      '"Acêrto" está na falta e na avaria. Deixe o texto em um tipo só.',
    );
  });

  it('repetição na mesma lista', () => {
    expect(repetidoNosPadroes(['acerto de faltas', ' ACERTO DE FALTAS'], [])).toBe(
      '"ACERTO DE FALTAS" aparece duas vezes. Tire a repetição.',
    );
    expect(repetidoNosPadroes(['a b c'], ['d e f'])).toBeNull();
  });
});
