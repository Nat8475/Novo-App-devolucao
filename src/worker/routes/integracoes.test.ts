import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

type Corpo = Record<string, unknown> & { erro?: string };

async function req(caminho: string, init: { method?: string; json?: object } = {}) {
  const r = await amb.requisitar(caminho, init);
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

type Estado = {
  meuDanfe: {
    modo: string;
    origem: string | null;
    chave: { ultimos4: string } | null;
    consumoMes: { consultasPagas: number; valorCentavos: number };
  };
};

/** Respostas do Meu DANFE de mentira (nenhuma chamada sai para a internet). */
function meuDanfeFalso(status: number, corpo = '') {
  const chamadas: { url: string; apiKey: string | null }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    chamadas.push({ url, apiKey: new Headers(init?.headers).get('Api-Key') });
    return new Response(corpo, { status });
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

describe('integrações: Meu DANFE', () => {
  it('sem chave, no computador local, fica no modo simulado', async () => {
    const { corpo } = await req('/api/integracoes');
    expect((corpo as Estado).meuDanfe).toMatchObject({ modo: 'simulado', chave: null });
  });

  it('cadastra a chave criptografada e passa a usar o Meu DANFE de verdade', async () => {
    const { status, corpo } = await req('/api/integracoes/meu-danfe', {
      method: 'PUT',
      json: { apiKey: ' minha-chave-secreta-7F3A ' },
    });
    expect(status).toBe(200);
    expect(corpo).toEqual({ ultimos4: '7F3A' });

    const guardada = await amb.db
      .prepare('select valor_cifrado, ultimos4 from integracoes')
      .first<{ valor_cifrado: string; ultimos4: string }>();
    expect(guardada!.valor_cifrado).not.toContain('minha-chave');
    expect(guardada!.ultimos4).toBe('7F3A');

    const estado = (await req('/api/integracoes')).corpo as Estado;
    expect(estado.meuDanfe).toMatchObject({
      modo: 'real',
      origem: 'painel',
      chave: { ultimos4: '7F3A' },
    });

    // A auditoria não guarda a chave inteira.
    const auditoria = await amb.db
      .prepare("select depois from auditoria where acao = 'integracao.alterada'")
      .first<{ depois: string }>();
    expect(auditoria!.depois).toBe(JSON.stringify({ chave: '…7F3A' }));

    // A leitura pela chave usa a chave cadastrada.
    const chamadas = meuDanfeFalso(404);
    await req('/api/leitura/chave', {
      method: 'POST',
      json: { chave: '42260979379491002399550010030000011100000014' },
    });
    expect(chamadas[0]).toMatchObject({ apiKey: 'minha-chave-secreta-7F3A' });
  });

  it('testa a conexão sem custo: 404 = a chave funciona; 401 = recusada', async () => {
    const chamadas = meuDanfeFalso(404);
    const ok = await req('/api/integracoes/meu-danfe/testar', {
      method: 'POST',
      json: { apiKey: 'chave-boa-1234' },
    });
    expect(ok.corpo).toMatchObject({ ok: true });
    expect(chamadas[0].url).toContain('/fd/get/xml/');

    meuDanfeFalso(401);
    const recusada = await req('/api/integracoes/meu-danfe/testar', {
      method: 'POST',
      json: { apiKey: 'chave-ruim-1234' },
    });
    expect(recusada.corpo).toMatchObject({ ok: false, mensagem: expect.stringMatching(/recusou/) });
  });

  it('tira a chave e confere o que foi digitado', async () => {
    expect(
      (await req('/api/integracoes/meu-danfe', { method: 'PUT', json: { apiKey: 'com espaco' } }))
        .status,
    ).toBe(400);
    await req('/api/integracoes/meu-danfe', { method: 'PUT', json: { apiKey: 'chave-1234567' } });
    expect((await req('/api/integracoes/meu-danfe', { method: 'DELETE' })).status).toBe(200);
    expect(((await req('/api/integracoes')).corpo as Estado).meuDanfe.chave).toBeNull();
  });

  it('consumo do mês: buscas pagas na SEFAZ × R$ 0,03', async () => {
    await amb.db
      .prepare(
        "insert into consultas_meu_danfe (chave, operacao, resultado, cobrada, realizada_em) values ('1', 'buscar-sefaz', 'OK', 1, ?), ('2', 'buscar-sefaz', 'OK', 1, ?), ('3', 'obter-xml', 'xml', 0, ?)",
      )
      .bind(Date.now(), Date.now(), Date.now())
      .run();
    const estado = (await req('/api/integracoes')).corpo as Estado;
    expect(estado.meuDanfe.consumoMes).toEqual({ consultasPagas: 2, valorCentavos: 6 });
  });

  it('exige "Painel Admin"', async () => {
    await req('/api/cargos', { method: 'POST', json: { nome: 'Op', permissoes: ['lancarNfd'] } });
    await req('/api/usuarios', { method: 'POST', json: { email: 'op@exemplo.com', cargoId: 2 } });
    amb.cookies.clear();
    await req('/api/auth/simulado', { method: 'POST', json: { email: 'op@exemplo.com' } });
    expect((await req('/api/integracoes')).status).toBe(403);
  });
});

describe('integrações: Gmail', () => {
  it('sem conta, no computador local, fica no modo simulado e testa sem enviar', async () => {
    const { corpo } = await req('/api/integracoes');
    expect(corpo.gmail).toMatchObject({
      modo: 'simulado',
      conta: null,
      podeAutorizar: false,
      enviadosHoje: 0,
      limiteDiario: 500,
      ambienteTestes: { destinos: [] },
    });
    const teste = await req('/api/integracoes/gmail/testar', { method: 'POST' });
    expect(teste.corpo).toMatchObject({ ok: true });
    const autorizar = await amb.requisitar('/api/integracoes/gmail/autorizar');
    expect(autorizar.headers.get('location')).toBe('/painel-admin/integracoes?gmail=sem-google');
  });

  it('autoriza a conta pelo Google e guarda o token criptografado', async () => {
    await amb.encerrar();
    amb = await criarAmbienteTeste({
      GOOGLE_CLIENT_ID: 'cliente',
      GOOGLE_CLIENT_SECRET: 'segredo',
    });
    await req('/api/auth/simulado', { method: 'POST', json: { email: 'admin@exemplo.com.br' } });

    const ida = await amb.requisitar('/api/integracoes/gmail/autorizar');
    const destino = new URL(ida.headers.get('location')!);
    expect(destino.host).toBe('accounts.google.com');
    expect(destino.searchParams.get('scope')).toContain(
      'https://www.googleapis.com/auth/gmail.send',
    );
    expect(destino.searchParams.get('access_type')).toBe('offline');

    const idToken = `x.${btoa(
      JSON.stringify({
        iss: 'https://accounts.google.com',
        aud: 'cliente',
        exp: Date.now() / 1000 + 60,
        email: 'devolucao@transben.com.br',
        email_verified: true,
      }),
    ).replace(/=+$/, '')}.y`;
    vi.stubGlobal('fetch', async () =>
      Response.json({
        refresh_token: 'token-de-atualizacao',
        id_token: idToken,
        scope: 'openid https://www.googleapis.com/auth/gmail.send email',
      }),
    );
    const volta = await amb.requisitar(
      `/api/integracoes/gmail/retorno?code=abc&state=${destino.searchParams.get('state')}`,
    );
    expect(volta.headers.get('location')).toBe('/painel-admin/integracoes?gmail=autorizado');

    const guardada = await amb.db
      .prepare("select valor_cifrado from integracoes where servico = 'gmail'")
      .first<{ valor_cifrado: string }>();
    expect(guardada!.valor_cifrado).not.toContain('token-de-atualizacao');

    const { corpo } = await req('/api/integracoes');
    expect(corpo.gmail).toMatchObject({
      modo: 'real',
      conta: 'devolucao@transben.com.br',
      podeAutorizar: true,
    });

    expect((await req('/api/integracoes/gmail', { method: 'DELETE' })).status).toBe(200);
    expect(
      ((await req('/api/integracoes')).corpo.gmail as { conta: string | null }).conta,
    ).toBeNull();
  });

  it('recusa a volta do Google sem o state certo', async () => {
    const volta = await amb.requisitar('/api/integracoes/gmail/retorno?code=abc&state=outro');
    expect(volta.headers.get('location')).toBe('/painel-admin/integracoes?gmail=falhou');
  });
});
