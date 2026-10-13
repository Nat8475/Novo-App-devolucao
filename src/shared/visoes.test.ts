import { describe, expect, it } from 'vitest';
import {
  descreverVisao,
  formularioVisaoSchema,
  novaVisaoSchema,
  queryDaVisao,
  visaoMudou,
} from './visoes';

describe('visões salvas', () => {
  it('abre a visão com só o que difere do padrão', () => {
    expect(
      queryDaVisao(7, {
        aba: 'pendentes',
        tipo: 'avaria',
        filialId: 3,
        ordem: 'parada',
        colunas: ['tipo', 'valor'],
        entrada: 'todas',
      }),
    ).toEqual({ tipo: 'avaria', filialId: '3', colunas: 'tipo,valor', visao: '7' });
    expect(queryDaVisao(2, { aba: 'todas', ordem: 'valor' })).toEqual({
      aba: 'todas',
      ordem: 'valor',
      visao: '2',
    });
  });

  it('publicar para um cargo pede o cargo', () => {
    const base = {
      nome: 'Avarias',
      mostrarComoAba: true,
      favorito: false,
      inicial: false,
      cargoId: null,
    };
    expect(formularioVisaoSchema.safeParse({ ...base, alcance: 'eu' }).success).toBe(true);
    const r = formularioVisaoSchema.safeParse({ ...base, alcance: 'cargo' });
    expect(r.error?.issues[0]?.message).toBe('Escolha o cargo que vê esta visão.');
    expect(novaVisaoSchema.safeParse({ nome: ' ', filtros: {} }).error?.issues[0]?.message).toBe(
      'Dê um nome à visão.',
    );
  });

  it('a visão nova guarda os filtros sem a página e completa os padrões', () => {
    const r = novaVisaoSchema.parse({ nome: 'X', filtros: { tipo: 'falta', pagina: 4 } });
    expect(r).toMatchObject({ alcance: 'eu', layout: 'tabela', mostrarComoAba: true });
    expect(r.filtros).toMatchObject({ tipo: 'falta', aba: 'pendentes' });
    expect('pagina' in r.filtros).toBe(false);
  });

  it('descreve de quem é e para quem foi publicada', () => {
    const v = { minha: true, alcance: 'eu' as const, dono: 'Ana', cargo: null };
    expect(descreverVisao(v)).toBe('minha');
    expect(descreverVisao({ ...v, alcance: 'todos' })).toBe('minha · publicada para todos');
    expect(descreverVisao({ ...v, minha: false, alcance: 'cargo', cargo: 'Gestão' })).toBe(
      'publicada por Ana · Gestão',
    );
  });

  it('percebe quando a lista aberta mudou em relação à visão salva', () => {
    const visao = {
      id: 4,
      filtros: { tipo: 'avaria' as const, colunas: ['tipo' as const, 'valor' as const] },
      layout: 'tabela' as const,
    };
    // A página e os padrões escritos por extenso não contam.
    expect(
      visaoMudou(
        visao,
        { aba: 'pendentes', tipo: 'avaria', colunas: ['tipo', 'valor'], pagina: 3 },
        'tabela',
      ),
    ).toBe(false);
    expect(visaoMudou(visao, { tipo: 'avaria', colunas: ['tipo', 'valor'] }, 'quadro')).toBe(true);
    expect(visaoMudou(visao, { tipo: 'falta', colunas: ['tipo', 'valor'] }, 'tabela')).toBe(true);
    expect(visaoMudou(visao, { tipo: 'avaria' }, 'tabela')).toBe(true);
    expect(
      visaoMudou(visao, { tipo: 'avaria', colunas: ['tipo', 'valor'], ordem: 'valor' }, 'tabela'),
    ).toBe(true);
  });
});
