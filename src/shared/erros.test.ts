import { describe, expect, it } from 'vitest';
import {
  formatarMomentoErro,
  gerarCodigoErro,
  impressaoDigital,
  limparDadosSensiveis,
  relatoErroTelaSchema,
} from './erros';

describe('código do erro', () => {
  it('usa data e hora de Brasília, como na rodada 7', () => {
    const data = new Date('2026-10-10T12:17:00Z');
    expect(gerarCodigoErro(data, '4F2A')).toBe('ERR-20261010-0917-4F2A');
    expect(formatarMomentoErro(data)).toBe('10/10/2026 09:17');
  });

  it('sufixo aleatório de 4 caracteres', () => {
    expect(gerarCodigoErro()).toMatch(/^ERR-\d{8}-\d{4}-[0-9A-F]{4}$/);
  });
});

describe('dados sensíveis', () => {
  it('tira e-mails e tokens, mas deixa a chave de acesso', () => {
    const chave = '42260979379491002399550010030000011100000014';
    const texto = limparDadosSensiveis(
      `Falha para ana.souza@transben.com.br com Bearer abc.def-123 token=sk_live_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6 na chave ${chave}`,
    );
    expect(texto).toBe(`Falha para <e-mail> com Bearer <oculto> token=<oculto> na chave ${chave}`);
  });
});

describe('impressão digital', () => {
  const pilha = (linha: number, arquivo: string) =>
    `TypeError: x is undefined\n    at abrir (https://rms.exemplo/assets/${arquivo}:1:${linha})`;

  it('o mesmo erro com outros números e outra versão publicada é o mesmo', () => {
    const a = impressaoDigital(
      'tela',
      'Nota 3199447 não carregou',
      pilha(120, 'index-a1B2c3D4.js'),
    );
    const b = impressaoDigital('tela', 'Nota 3184052 não carregou', pilha(98, 'index-Zz9Yy8Xx.js'));
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{8}$/);
  });

  it('erros diferentes têm impressões diferentes', () => {
    expect(impressaoDigital('api', 'Falhou')).not.toBe(impressaoDigital('tela', 'Falhou'));
    expect(impressaoDigital('api', 'Falhou')).not.toBe(impressaoDigital('api', 'Quebrou'));
  });
});

describe('relato da tela', () => {
  it('corta textos longos', () => {
    const relato = relatoErroTelaSchema.parse({
      mensagem: 'x'.repeat(600),
      tela: '/notas',
      pilha: 'y'.repeat(5000),
    });
    expect(relato.mensagem).toHaveLength(501);
    expect(relato.pilha).toHaveLength(4001);
    expect(relato.componentes).toBeUndefined();
  });

  it('exige mensagem e tela', () => {
    expect(relatoErroTelaSchema.safeParse({ mensagem: ' ', tela: '/notas' }).success).toBe(false);
  });
});
