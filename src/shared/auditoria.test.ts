import { describe, expect, it } from 'vitest';
import {
  acoesPeloNome,
  diferencas,
  intervaloDoPeriodo,
  ocultarSegredos,
  rotuloAcao,
  rotuloRegistro,
  tipoDaAcao,
  VALOR_OCULTO,
} from './auditoria';

describe('nomes das ações', () => {
  it('usa o nome do mapa e monta um legível para as desconhecidas', () => {
    expect(rotuloAcao('transferencia.entregue')).toBe('Confirmou a entrega');
    expect(rotuloAcao('fornecedor.alterado')).toBe('Alterou fornecedor');
    expect(rotuloAcao('meta.criada')).toBe('Criou meta');
    expect(rotuloAcao('webhook.disparou')).toBe('Webhook: disparou');
  });

  it('separa acessos, exportações e alterações', () => {
    expect(tipoDaAcao('acesso.baixou')).toBe('acessos');
    expect(tipoDaAcao('dados.exportou')).toBe('exportacoes');
    expect(tipoDaAcao('nota.vendida')).toBe('alteracoes');
  });

  it('acha as ações pelo nome, sem acento', () => {
    expect(acoesPeloNome('alterou fornec')).toContain('fornecedor.alterado');
    expect(acoesPeloNome('exportou')).toEqual(['dados.exportou']);
  });
});

describe('antes e depois', () => {
  it('lista só o que mudou, com nomes e valores legíveis', () => {
    expect(
      diferencas(
        { razaoSocial: 'Têxtil', freetimeDias: 15, ativo: true, emails: ['a@x.com'] },
        { razaoSocial: 'Têxtil', freetimeDias: 20, ativo: false, emails: ['a@x.com'] },
      ),
    ).toEqual([
      { campo: 'Freetime (dias)', de: '15', para: '20' },
      { campo: 'Ativo', de: 'Sim', para: 'Não' },
    ]);
  });

  it('entra nos objetos campo a campo e trata criação', () => {
    expect(diferencas({ alerta: { dias: 30 } }, { alerta: { dias: 25 } })).toEqual([
      { campo: 'Alerta · Dias', de: '30', para: '25' },
    ]);
    expect(diferencas(null, { nome: 'Operação' })).toEqual([
      { campo: 'Nome', de: '—', para: 'Operação' },
    ]);
  });

  it('nunca mostra segredos', () => {
    const dados = {
      apiToken: 'abc123',
      senha: 'x',
      chaveAcesso: '4226',
      chave: '…1234',
      outra: { refreshToken: 'r' },
      texto: 'ya29.token-do-google',
    };
    expect(ocultarSegredos(dados)).toEqual({
      apiToken: VALOR_OCULTO,
      senha: VALOR_OCULTO,
      chaveAcesso: '4226',
      chave: '…1234',
      outra: { refreshToken: VALOR_OCULTO },
      texto: VALOR_OCULTO,
    });
    const mudancas = diferencas({ valorCifrado: 'a' }, { valorCifrado: 'b' });
    expect(JSON.stringify(mudancas)).not.toMatch(/"a"|"b"/);
  });
});

describe('registro e período', () => {
  it('dá nome ao registro', () => {
    expect(rotuloRegistro({ entidade: 'configuracao', entidadeId: 'alertaNotaParada' })).toBe(
      'Prazos e alertas',
    );
    expect(rotuloRegistro({ entidade: 'transferencia', entidadeId: '124' })).toBe('TR-000124');
    expect(rotuloRegistro({ entidade: 'nota', entidadeId: '7', nome: '3.210.455' })).toBe(
      'NFD 3.210.455',
    );
    expect(rotuloRegistro({ entidade: 'cargo', entidadeId: '3' })).toBe('Cargo #3');
    expect(rotuloRegistro({ acao: 'acesso.entrada', entidade: null, entidadeId: null })).toBe(
      'Sessão',
    );
  });

  it('calcula o período no fuso de Brasília', () => {
    // 10/10/2026 01:00 em Brasília.
    const agora = Date.parse('2026-10-10T04:00:00Z');
    expect(intervaloDoPeriodo({ periodo: 'hoje-e-ontem' }, agora)).toEqual({
      desde: Date.parse('2026-10-09T03:00:00Z'),
      ate: null,
    });
    expect(
      intervaloDoPeriodo({ periodo: 'escolher', de: '2026-10-01', ate: '2026-10-02' }, agora),
    ).toEqual({
      desde: Date.parse('2026-10-01T03:00:00Z'),
      ate: Date.parse('2026-10-03T03:00:00Z'),
    });
  });
});
