import { describe, expect, it } from 'vitest';
import { conferirArquivo, formatarTamanho, linhasDoCarimbo } from './arquivos';
import { resolverConfiguracao } from './configuracoes';

describe('arquivos', () => {
  it('confere tipo e tamanho por categoria', () => {
    expect(conferirArquivo('foto', { type: 'image/jpeg', size: 300_000 })).toBeNull();
    expect(conferirArquivo('foto', { type: 'image/png', size: 300_000 })).toMatch(/JPEG/);
    expect(conferirArquivo('foto', { type: 'image/jpeg', size: 3 * 1024 * 1024 })).toMatch(
      /passa de 2 MB/,
    );
    expect(conferirArquivo('comunicado', { type: 'application/pdf', size: 900_000 })).toBeNull();
    expect(conferirArquivo('comunicado', { type: 'text/plain', size: 10 })).toMatch(/PDF/);
    expect(conferirArquivo('comunicado', { type: 'application/pdf', size: 0 })).toMatch(/vazio/);
  });

  it('formata o tamanho', () => {
    expect(formatarTamanho(312 * 1024)).toBe('312 KB');
    expect(formatarTamanho(2.4 * 1024 * 1024)).toBe('2,4 MB');
  });

  it('monta o carimbo com o que o Admin marcou', () => {
    const { carimbo } = resolverConfiguracao('fotos', undefined);
    const dados = {
      momento: new Date(2026, 8, 18, 14, 20),
      nota: 'NFD 3.199.447',
      usuario: 'Ana Souza',
      fornecedor: 'Têxtil Vale Azul Ltda',
      filial: 'Filial 3 – Brusque',
    };
    expect(linhasDoCarimbo(carimbo, dados)).toEqual([
      '18/09/2026 14:20 · NFD 3.199.447',
      'Ana Souza',
    ]);
    expect(
      linhasDoCarimbo(
        { dataHora: false, numeroNota: true, usuario: false, fornecedor: true, filial: true },
        dados,
      ),
    ).toEqual(['NFD 3.199.447', 'Têxtil Vale Azul Ltda · Filial 3 – Brusque']);
  });
});
