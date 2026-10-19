import { describe, expect, it } from 'vitest';
import { gerarCsv } from './csv';

describe('CSV', () => {
  it('separa com ponto e vírgula, começa com a marca UTF-8 e protege os campos', () => {
    const csv = gerarCsv(
      ['Código', 'Descrição', 'Peças'],
      [
        ['448866-2', 'Escorredor; inox "41cm"', 6],
        ['=1+1', 'linha\nquebrada', null],
      ],
    );
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Código;Descrição;Peças',
      '448866-2;"Escorredor; inox ""41cm""";6',
      '\'=1+1;"linha\nquebrada";',
      '',
    ]);
  });
});
