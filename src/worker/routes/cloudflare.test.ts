import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

// Corpo de resposta lido de forma solta: cada teste confere só os campos que importam.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Corpo = Record<string, any> & { erro?: string };

async function req(caminho: string, init: { method?: string; json?: object } = {}) {
  const r = await amb.requisitar(caminho, init);
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

const CREDENCIAL = {
  apiToken: 'token-de-teste-com-mais-de-20-letras-A1B2',
  accountId: 'a'.repeat(32),
};

const RESPOSTA_USO = {
  data: {
    viewer: {
      accounts: [
        {
          totalMes: [{ sum: { requests: 512, errors: 3 } }],
          workers: [
            { sum: { requests: 10, errors: 1 }, dimensions: { scriptName: 'rms-transben-testes' } },
            { sum: { requests: 100, errors: 0 }, dimensions: { scriptName: 'rms-transben' } },
            { sum: { requests: 400, errors: 2 }, dimensions: { scriptName: 'rms-transben' } },
          ],
          banco: [{ sum: { readQueries: 7, writeQueries: 3, rowsRead: 900, rowsWritten: 30 } }],
          operacoes: [{ sum: { requests: 44 } }],
          armazenamento: [
            {
              dimensions: { datetime: '2026-10-12T00:00:00Z', bucketName: 'a' },
              max: { objectCount: 5, payloadSize: 1000, metadataSize: 24 },
            },
            {
              dimensions: { datetime: '2026-10-11T00:00:00Z', bucketName: 'a' },
              max: { objectCount: 1, payloadSize: 10, metadataSize: 1 },
            },
          ],
        },
      ],
    },
  },
};

/** API da Cloudflare de mentira (nenhuma chamada sai para a internet). */
function cloudflareFalsa(status: number, corpo: object = RESPOSTA_USO) {
  const chamadas: { url: string; autorizacao: string | null }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    chamadas.push({ url, autorizacao: new Headers(init?.headers).get('authorization') });
    return new Response(JSON.stringify(corpo), { status });
  });
  return chamadas;
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await req('/api/auth/simulado', { method: 'POST', json: { email: 'admin@exemplo.com.br' } });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await amb.encerrar();
});

describe('Cloudflare: ambiente e recursos', () => {
  it('mostra o ambiente, o banco, os arquivos e quais segredos estão definidos', async () => {
    const { status, corpo } = await req('/api/cloudflare');
    expect(status).toBe(200);
    expect(corpo.ambiente).toMatchObject({ nome: 'producao', loginModo: 'simulado' });
    expect(corpo.banco.tabelas).toBeGreaterThan(5);
    expect(corpo.arquivos).toEqual({ objetos: 0, bytes: 0, parcial: false });
    const segredos = Object.fromEntries(
      corpo.segredos.map((s: { nome: string; definido: boolean }) => [s.nome, s.definido]),
    );
    expect(segredos).toMatchObject({
      CHAVE_CRIPTOGRAFIA: true,
      ADMIN_INICIAL_EMAIL: true,
      GOOGLE_CLIENT_SECRET: false,
      LOGIN_SIMULADO_CHAVE: false,
    });
    expect(corpo.credencial).toBeNull();
  });

  it('nunca devolve o valor de um segredo', async () => {
    const { corpo } = await req('/api/cloudflare');
    const texto = JSON.stringify(corpo);
    expect(texto).not.toContain(amb.env.CHAVE_CRIPTOGRAFIA);
    expect(texto).not.toContain('admin@exemplo.com.br');
  });

  it('exige a permissão do Painel Admin', async () => {
    const outro = await criarAmbienteTeste();
    try {
      expect((await outro.requisitar('/api/cloudflare')).status).toBe(401);
    } finally {
      await outro.encerrar();
    }
  });
});

describe('Cloudflare: uso da conta', () => {
  it('sem token, no computador local, mostra valores de exemplo', async () => {
    const { corpo } = await req('/api/cloudflare/uso');
    expect(corpo.modo).toBe('simulado');
    expect(corpo.uso.workers.length).toBeGreaterThan(0);
  });

  it('cadastra o token (criptografado), lê o uso e mostra só os 4 últimos', async () => {
    const chamadas = cloudflareFalsa(200);
    const { status, corpo } = await req('/api/cloudflare/credencial', {
      method: 'PUT',
      json: CREDENCIAL,
    });
    expect(status).toBe(200);
    expect(corpo).toEqual({ ultimos4: 'A1B2' });
    expect(chamadas[0].autorizacao).toBe(`Bearer ${CREDENCIAL.apiToken}`);

    const guardada = await amb.db
      .prepare('select valor_cifrado from integracoes where servico = ?')
      .bind('cloudflare')
      .first<{ valor_cifrado: string }>();
    expect(guardada!.valor_cifrado).not.toContain('token-de-teste');

    const estado = (await req('/api/cloudflare')).corpo;
    expect(estado.credencial).toMatchObject({ ultimos4: 'A1B2', accountId: CREDENCIAL.accountId });
    expect(JSON.stringify(estado)).not.toContain(CREDENCIAL.apiToken);

    const uso = (await req('/api/cloudflare/uso')).corpo;
    expect(uso.modo).toBe('real');
    expect(uso.uso.workers.map((w: { nome: string }) => w.nome)).toEqual([
      'rms-transben',
      'rms-transben-testes',
    ]);
    expect(uso.uso).toMatchObject({ requisicoes: 512, erros: 3 });
    // Duas linhas do mesmo Worker viram uma só (100 + 400).
    expect(uso.uso.workers[0]).toEqual({ nome: 'rms-transben', requisicoes: 500, erros: 2 });
    expect(uso.uso.banco).toEqual({
      consultasLeitura: 7,
      consultasEscrita: 3,
      linhasLidas: 900,
      linhasEscritas: 30,
    });
    expect(uso.uso.arquivos).toEqual({ operacoes: 44, objetos: 5, bytes: 1024 });

    const auditoria = await amb.db
      .prepare("select depois from auditoria where acao = 'integracao.alterada'")
      .first<{ depois: string }>();
    expect(auditoria!.depois).not.toContain('token-de-teste');
  });

  it('não guarda o token que a Cloudflare recusa', async () => {
    cloudflareFalsa(403, {});
    const { status, corpo } = await req('/api/cloudflare/credencial', {
      method: 'PUT',
      json: CREDENCIAL,
    });
    expect(status).toBe(422);
    expect(corpo.erro).toContain('recusou o token');
    expect((await req('/api/cloudflare')).corpo.credencial).toBeNull();
  });

  it('avisa quando a conta não é encontrada', async () => {
    cloudflareFalsa(200, { data: { viewer: { accounts: [] } } });
    const { status, corpo } = await req('/api/cloudflare/credencial', {
      method: 'PUT',
      json: CREDENCIAL,
    });
    expect(status).toBe(422);
    expect(corpo.erro).toContain('não achou essa conta');
  });

  it('valida o token e o ID da conta antes de chamar a Cloudflare', async () => {
    const chamadas = cloudflareFalsa(200);
    const { status } = await req('/api/cloudflare/credencial', {
      method: 'PUT',
      json: { apiToken: 'curto', accountId: '123' },
    });
    expect(status).toBe(400);
    expect(chamadas).toHaveLength(0);
  });

  it('tira o token cadastrado', async () => {
    cloudflareFalsa(200);
    await req('/api/cloudflare/credencial', { method: 'PUT', json: CREDENCIAL });
    expect((await req('/api/cloudflare/credencial', { method: 'DELETE' })).status).toBe(200);
    expect((await req('/api/cloudflare')).corpo.credencial).toBeNull();
    expect((await req('/api/cloudflare/credencial', { method: 'DELETE' })).status).toBe(404);
  });

  it('se a Cloudflare falhar na hora de ler o uso, responde 502 com a mensagem', async () => {
    cloudflareFalsa(200);
    await req('/api/cloudflare/credencial', { method: 'PUT', json: CREDENCIAL });
    cloudflareFalsa(500, {});
    const { status, corpo } = await req('/api/cloudflare/uso');
    expect(status).toBe(502);
    expect(corpo.erro).toContain('erro 500');
  });
});
