import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { limparMemoriaDeErros, registrarErro } from './erros';
import type { AppEnv } from './tipos';

const URL_PUBLICADA = 'https://rms.exemplo.com.br/api/notas';

const env = {
  AMBIENTE: 'producao',
  ERROS_GITHUB_TOKEN: 'token-de-teste',
  ERROS_GITHUB_REPOSITORIO: 'transben/rms',
} as AppEnv['Bindings'];

type Chamada = { url: string; metodo: string; corpo: Record<string, unknown> | null };

/** GitHub de mentira: lista as issues abertas dadas e aceita criar issue e comentário. */
function githubFalso(abertas: { number: number; title: string }[] = [], status = 200) {
  const chamadas: Chamada[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    chamadas.push({
      url,
      metodo: init?.method ?? 'GET',
      corpo: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null,
    });
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token-de-teste');
    if (status !== 200) return new Response('{}', { status });
    if (!init?.method) return Response.json(abertas);
    return Response.json({ number: 42 }, { status: 201 });
  }) as typeof fetch;
  return { fetcher, chamadas };
}

const erro = {
  origem: 'api' as const,
  mensagem: 'Error: D1_ERROR: tempo esgotado para ana@transben.com.br',
  pilha: 'Error: D1_ERROR\n    at listarNotas (worker.js:10:5)',
  onde: 'GET /api/notas',
  usuarioId: 7,
};

beforeEach(() => {
  limparMemoriaDeErros();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe('registro de erros', () => {
  it('abre a issue com código, ambiente, onde, quem e sem dados pessoais', async () => {
    const { fetcher, chamadas } = githubFalso();
    const agora = new Date('2026-10-10T12:17:00Z');
    const { codigo, envio } = registrarErro(env, URL_PUBLICADA, erro, { agora, fetcher });
    expect(codigo).toMatch(/^ERR-20261010-0917-[0-9A-F]{4}$/);
    expect(await envio).toEqual({ tipo: 'issue-criada', numero: 42 });

    expect(chamadas[0]).toMatchObject({
      metodo: 'GET',
      url: 'https://api.github.com/repos/transben/rms/issues?state=open&labels=erro-automatico&per_page=100&sort=created&direction=desc',
    });
    const issue = chamadas[1];
    expect(issue.url).toBe('https://api.github.com/repos/transben/rms/issues');
    expect(issue.corpo!.labels).toEqual(['erro-automatico']);
    expect(issue.corpo!.title).toMatch(
      /^Erro na API: Error: D1_ERROR: tempo esgotado para <e-mail> \[[0-9a-f]{8}\]$/,
    );
    const corpo = String(issue.corpo!.body);
    expect(corpo).toContain(codigo);
    expect(corpo).toContain('**Ambiente:** produção');
    expect(corpo).toContain('10/10/2026 09:17 (Brasília)');
    expect(corpo).toContain('`GET /api/notas`');
    expect(corpo).toContain('usuário #7');
    expect(corpo).toContain('at listarNotas');
    expect(corpo).not.toContain('ana@transben.com.br');
  });

  it('o mesmo erro com a issue aberta vira comentário', async () => {
    const primeiro = githubFalso();
    await registrarErro(env, URL_PUBLICADA, erro, { fetcher: primeiro.fetcher }).envio;
    const titulo = String(primeiro.chamadas[1].corpo!.title);

    limparMemoriaDeErros();
    const { fetcher, chamadas } = githubFalso([{ number: 9, title: titulo }]);
    const { codigo, envio } = registrarErro(env, URL_PUBLICADA, erro, { fetcher });
    expect(await envio).toEqual({ tipo: 'comentario', numero: 9 });
    expect(chamadas[1].url).toBe('https://api.github.com/repos/transben/rms/issues/9/comments');
    expect(String(chamadas[1].corpo!.body)).toContain(codigo);
  });

  it('o mesmo erro logo em seguida não vai de novo ao GitHub', async () => {
    const { fetcher, chamadas } = githubFalso();
    await registrarErro(env, URL_PUBLICADA, erro, { fetcher }).envio;
    const repetido = registrarErro(env, URL_PUBLICADA, erro, { fetcher });
    expect(await repetido.envio).toBeNull();
    expect(repetido.codigo).toMatch(/^ERR-/);
    expect(chamadas).toHaveLength(2);
  });

  it('no máximo 30 relatos por hora', async () => {
    const { fetcher } = githubFalso();
    const resultados = [];
    for (let i = 0; i < 32; i++) {
      const { envio } = registrarErro(
        env,
        URL_PUBLICADA,
        { ...erro, mensagem: `Erro diferente ${'x'.repeat(i)}` },
        { fetcher },
      );
      resultados.push(await envio);
    }
    expect(resultados.filter((r) => r?.tipo === 'issue-criada')).toHaveLength(30);
  });

  it('tarefa agendada (sem pedido) também relata', async () => {
    const { fetcher, chamadas } = githubFalso();
    const { envio } = registrarErro(
      env,
      null,
      { origem: 'tarefa', mensagem: 'Error: fila travou', onde: 'fila de e-mails' },
      { fetcher },
    );
    expect(await envio).toEqual({ tipo: 'issue-criada', numero: 42 });
    expect(String(chamadas[1].corpo!.title)).toMatch(
      /^Erro na tarefa agendada: Error: fila travou/,
    );
    expect(String(chamadas[1].corpo!.body)).toContain(
      '**Onde:** Tarefa agendada `fila de e-mails`',
    );
  });

  it('ambiente de testes leva a marca no título', async () => {
    const { fetcher, chamadas } = githubFalso();
    await registrarErro({ ...env, AMBIENTE: 'testes' }, URL_PUBLICADA, erro, { fetcher }).envio;
    expect(String(chamadas[1].corpo!.title)).toMatch(/^\[testes\] Erro na API/);
  });

  it('sem os segredos ou no computador local, só o log', async () => {
    const { fetcher, chamadas } = githubFalso();
    const semToken = { ...env, ERROS_GITHUB_TOKEN: undefined };
    expect(await registrarErro(semToken, URL_PUBLICADA, erro, { fetcher }).envio).toEqual({
      tipo: 'simulado',
    });
    const local = registrarErro(env, 'http://localhost:5173/api/notas', erro, { fetcher });
    expect(await local.envio).toEqual({ tipo: 'simulado' });
    expect(chamadas).toEqual([]);
    expect(console.error).toHaveBeenCalled();
  });

  it('falha do GitHub não derruba nada: fica no log', async () => {
    const { fetcher } = githubFalso([], 401);
    const { envio } = registrarErro(env, URL_PUBLICADA, erro, { fetcher });
    expect(await envio).toEqual({
      tipo: 'falha',
      mensagem: expect.stringContaining('GitHub respondeu 401') as string,
    });
  });
});
