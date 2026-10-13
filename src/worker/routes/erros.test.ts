import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await amb.requisitar('/api/auth/simulado', {
    method: 'POST',
    json: { email: 'admin@exemplo.com.br', nome: 'Ana Souza' },
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await amb.encerrar();
});

describe('erros', () => {
  it('erro inesperado na API responde o código para o suporte e vai para o log', async () => {
    // Tabela sumida: a lista de notas quebra.
    await amb.db.prepare('alter table notas rename to notas_sumida').run();
    const resposta = await amb.requisitar('/api/notas');
    expect(resposta.status).toBe(500);
    const corpo = (await resposta.json()) as { erro: string; codigo: string };
    expect(corpo.codigo).toMatch(/^ERR-\d{8}-\d{4}-[0-9A-F]{4}$/);
    expect(corpo.erro).toBe(
      `Erro inesperado (código ${corpo.codigo}). Tente de novo; se continuar, avise o administrador e informe o código.`,
    );
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining(`"erro":"${corpo.codigo}"`),
      expect.anything(),
    );
  });

  it('a tela relata o erro e recebe o código', async () => {
    const resposta = await amb.requisitar('/api/erros', {
      method: 'POST',
      json: { mensagem: 'TypeError: x is undefined', tela: '/fornecedores/3', pilha: 'at x' },
    });
    expect(resposta.status).toBe(201);
    const { codigo } = (await resposta.json()) as { codigo: string };
    expect(codigo).toMatch(/^ERR-/);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('"onde":"/fornecedores/3"'),
      'at x',
    );
  });

  it('relato sem login é recusado', async () => {
    await amb.requisitar('/api/auth/sair', { method: 'POST', json: {} });
    const resposta = await amb.requisitar('/api/erros', {
      method: 'POST',
      json: { mensagem: 'Falhou', tela: '/notas' },
    });
    expect(resposta.status).toBe(401);
  });
});
