import { describe, expect, it } from 'vitest';
import {
  avisoGeralSchema,
  avisoVisivel,
  idAviso,
  liberadoNaManutencao,
  situacaoManutencao,
} from './aviso-geral';

const H = 3_600_000;

describe('avisoVisivel', () => {
  const aviso = avisoGeralSchema.parse({
    aviso: { publicado: true, texto: 'Inventário', inicio: 10 * H, fim: 20 * H },
  }).aviso;

  it('só dentro do período', () => {
    expect(avisoVisivel(aviso, 'topo', 9 * H)).toBe(false);
    expect(avisoVisivel(aviso, 'topo', 10 * H)).toBe(true);
    expect(avisoVisivel(aviso, 'topo', 20 * H)).toBe(false);
  });

  it('só nos lugares marcados (padrão: topo e Modo TV)', () => {
    expect(avisoVisivel(aviso, 'modoTv', 15 * H)).toBe(true);
    expect(avisoVisivel(aviso, 'login', 15 * H)).toBe(false);
  });

  it('não publicado não aparece', () => {
    expect(avisoVisivel({ ...aviso, publicado: false }, 'topo', 15 * H)).toBe(false);
  });
});

describe('situacaoManutencao', () => {
  const m = { agendada: true, inicio: 10 * H, fim: 11 * H };

  it('avisa uma hora antes, bloqueia até a volta prevista e libera depois', () => {
    expect(situacaoManutencao(m, 8 * H)).toBe('nenhuma');
    expect(situacaoManutencao(m, 9.5 * H)).toBe('proxima');
    expect(situacaoManutencao(m, 10 * H)).toBe('em-andamento');
    expect(situacaoManutencao(m, 11 * H)).toBe('nenhuma');
  });

  it('não agendada não conta', () => {
    expect(situacaoManutencao({ ...m, agendada: false }, 10.5 * H)).toBe('nenhuma');
  });
});

describe('liberadoNaManutencao', () => {
  it('libera o admin e os endereços do login e do aviso', () => {
    expect(liberadoNaManutencao('/api/notas', ['painelAdmin'])).toBe(true);
    expect(liberadoNaManutencao('/api/notas', ['consultar'])).toBe(false);
    expect(liberadoNaManutencao('/api/auth/sessao', [])).toBe(true);
    expect(liberadoNaManutencao('/api/sistema/publico', [])).toBe(true);
  });
});

describe('avisoGeralSchema', () => {
  it('recusa texto longo e lugar nenhum', () => {
    expect(
      avisoGeralSchema.safeParse({ aviso: { texto: 'x'.repeat(141) } }).error?.issues[0]?.message,
    ).toBe('O aviso pode ter até 140 caracteres.');
    expect(
      avisoGeralSchema.safeParse({
        aviso: { publicado: true, texto: 'a', topo: false, modoTv: false },
      }).error?.issues[0]?.message,
    ).toBe('Escolha pelo menos um lugar para o aviso.');
  });

  it('manutenção agendada precisa das duas datas', () => {
    expect(
      avisoGeralSchema.safeParse({ manutencao: { agendada: true, inicio: 1 } }).error?.issues[0]
        ?.message,
    ).toBe('Informe o início e a volta prevista da manutenção.');
  });
});

describe('idAviso', () => {
  it('muda quando o texto muda', () => {
    const a = avisoGeralSchema.parse({ aviso: { texto: 'Um' } }).aviso;
    expect(idAviso(a)).toBe(idAviso({ ...a }));
    expect(idAviso(a)).not.toBe(idAviso({ ...a, texto: 'Dois' }));
  });
});
