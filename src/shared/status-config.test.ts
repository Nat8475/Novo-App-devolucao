import { describe, expect, it } from 'vitest';
import { resolverConfiguracao } from './configuracoes';
import { CONTRASTE_MINIMO, contraste } from './contraste';
import { ROTULOS_STATUS_NOTA, STATUS_NOTA } from './notas';
import {
  OPCOES_COR_STATUS,
  TEMAS,
  coresDoStatus,
  cssDosStatus,
  nomesDosStatus,
  statusConfigSchema,
  verificarCorStatus,
} from './status-config';

const padrao = () => resolverConfiguracao('status', undefined);

describe('configuração dos status', () => {
  it('padrão: os nomes do design e a cor padrão do tema', () => {
    const config = padrao();
    expect(nomesDosStatus(config)).toEqual(ROTULOS_STATUS_NOTA);
    expect(STATUS_NOTA.every((s) => config.notas[s].cor === null)).toBe(true);
    expect(cssDosStatus(config)).toBe('');
    expect(nomesDosStatus(null)).toEqual(ROTULOS_STATUS_NOTA);
  });

  it('troca só o nome que aparece', () => {
    const config = statusConfigSchema.parse({
      notas: { pendente: { nome: '  Aguardando  ' }, venda: { nome: 'Vendida', cor: '#7A1F3D' } },
    });
    expect(nomesDosStatus(config)).toMatchObject({
      pendente: 'Aguardando',
      venda: 'Vendida',
      devolvido: 'Devolvido',
    });
    expect(config.notas.venda.cor).toBe('#7a1f3d');
  });

  it('recusa nome vazio, nome repetido e cor fora do formato', () => {
    const vazio = statusConfigSchema.safeParse({ notas: { pendente: { nome: ' ' } } });
    expect(vazio.error?.issues[0]?.message).toBe('Dê um nome ao status "Pendente".');
    const repetido = statusConfigSchema.safeParse({ notas: { venda: { nome: 'pendente' } } });
    expect(repetido.error?.issues[0]?.message).toMatch(/Dois status com o nome/);
    expect(statusConfigSchema.safeParse({ notas: { venda: { cor: 'roxo' } } }).success).toBe(false);
  });

  it('recusa cor com pouco contraste e diz o tema e o valor', () => {
    const r = statusConfigSchema.safeParse({ notas: { arquivada: { cor: '#999999' } } });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(
      /^Arquivada: Pouco contraste no tema Claro \(\d,\d:1; o mínimo é 4,5:1\)/,
    );
    expect(r.error?.issues[0]?.path).toEqual(['notas', 'arquivada', 'cor']);
  });

  it('valor gravado inválido volta ao padrão', () => {
    const config = resolverConfiguracao('status', { notas: { pendente: { cor: '#ffff00' } } });
    expect(config.notas.pendente.cor).toBeNull();
  });
});

describe('cores dos status nos três temas', () => {
  it('as cores padrão passam no contraste mínimo', () => {
    for (const s of STATUS_NOTA) expect(verificarCorStatus(s, null).aprovada).toBe(true);
  });

  it('todas as opções seguras passam nos três temas', () => {
    for (const { cor } of OPCOES_COR_STATUS) {
      const v = verificarCorStatus('pendente', cor);
      expect(v.aprovada, cor).toBe(true);
      expect(v.contrastes['alto-contraste']).toBeGreaterThanOrEqual(7);
    }
  });

  it('gera fundo e variações a partir da cor base', () => {
    const cores = coresDoStatus('#2846A8');
    expect(cores.claro).toEqual({ texto: '#2846a8', fundo: '#eaedf6' });
    expect(cores['alto-contraste'].fundo).toBe('#ffffff');
    // Escuro: o texto é mais claro que o fundo; alto contraste: mais escuro que a cor base.
    expect(contraste(cores.escuro.texto, cores.escuro.fundo)).toBeGreaterThanOrEqual(
      CONTRASTE_MINIMO,
    );
  });

  it('no escuro e no alto contraste ajusta o texto até ficar legível', () => {
    // Cor clara: no claro é recusada, mas as variações dos outros temas já saem legíveis.
    const v = verificarCorStatus('venda', '#c0c0c0');
    expect(v.contrastes.escuro).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
    expect(v.contrastes['alto-contraste']).toBeGreaterThanOrEqual(7);
    expect(v.contrastes.claro).toBeLessThan(CONTRASTE_MINIMO);
    expect(v.aprovada).toBe(false);
    expect(v.minimo).toBe(v.contrastes.claro);
  });

  it('o CSS troca os tokens só dos status com cor escolhida, nos três temas', () => {
    const config = statusConfigSchema.parse({ notas: { venda: { cor: '#7a1f3d' } } });
    const css = cssDosStatus(config);
    for (const tema of TEMAS) expect(css).toContain(`[data-tema='${tema}'][data-tema]`);
    expect(css).toContain('--venda: #7a1f3d;');
    expect(css).toContain('--venda-bg: ');
    expect(css).not.toContain('--pend');
  });
});
