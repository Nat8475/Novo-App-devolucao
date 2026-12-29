import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';
import { PREFERENCIAS_PADRAO } from '@/shared/preferencias';

type Ambiente = Awaited<ReturnType<typeof criarAmbienteTeste>>;

let amb: Ambiente;

beforeEach(async () => {
  amb = await criarAmbienteTeste();
});

afterEach(async () => {
  await amb.encerrar();
});

async function entrarSimulado(email: string, extra: Record<string, unknown> = {}) {
  return amb.requisitar('/api/auth/simulado', {
    method: 'POST',
    json: { email, nome: 'Pessoa Teste', ...extra },
  });
}

async function acoesAuditadas() {
  const { results } = await amb.db
    .prepare('select acao, usuario_email email from auditoria order by id')
    .all<{ acao: string; email: string }>();
  return results;
}

describe('login simulado', () => {
  it('cadastra o administrador inicial no primeiro login, com todas as permissões', async () => {
    const resposta = await entrarSimulado('Admin@Exemplo.com.br');
    expect(await resposta.json()).toEqual({ destino: '/' });
    expect(amb.cookies.has('rms_sessao')).toBe(true);

    const sessao = await amb.requisitar('/api/auth/sessao');
    expect(sessao.status).toBe(200);
    const { usuario } = (await sessao.json()) as {
      usuario: { email: string; cargo: { nome: string }; permissoes: string[] };
    };
    expect(usuario.email).toBe('admin@exemplo.com.br');
    expect(usuario.cargo.nome).toBe('Administrador');
    expect(usuario.permissoes).toContain('painelAdmin');

    expect(await acoesAuditadas()).toEqual([
      { acao: 'usuario.criado', email: 'admin@exemplo.com.br' },
      { acao: 'acesso.entrada', email: 'admin@exemplo.com.br' },
    ]);
  });

  it('nega e-mail não cadastrado, registra na auditoria e guarda a tentativa', async () => {
    const resposta = await entrarSimulado('estranho@exemplo.com');
    expect(await resposta.json()).toEqual({ destino: '/acesso-negado' });
    expect(amb.cookies.has('rms_sessao')).toBe(false);

    const tentativa = await amb.requisitar('/api/auth/tentativa');
    expect(await tentativa.json()).toMatchObject({
      tentativa: { email: 'estranho@exemplo.com', motivo: 'nao-cadastrado' },
    });
    expect(await acoesAuditadas()).toEqual([
      { acao: 'acesso.negado', email: 'estranho@exemplo.com' },
    ]);
  });

  it('nega usuário desativado e derruba a sessão aberta dele', async () => {
    await entrarSimulado('admin@exemplo.com.br');
    await amb.db
      .prepare("update usuarios set ativo = 0 where email = 'admin@exemplo.com.br'")
      .run();

    expect((await amb.requisitar('/api/auth/sessao')).status).toBe(401);

    const resposta = await entrarSimulado('admin@exemplo.com.br');
    expect(await resposta.json()).toEqual({ destino: '/acesso-negado' });
    const tentativa = await amb.requisitar('/api/auth/tentativa');
    expect(await tentativa.json()).toMatchObject({ tentativa: { motivo: 'desativado' } });
  });

  it('recusa e-mail inválido', async () => {
    const resposta = await entrarSimulado('nao-e-email');
    expect(resposta.status).toBe(400);
  });

  it('não funciona na produção publicada', async () => {
    const resposta = await amb.requisitar('https://rms.exemplo.com.br/api/auth/simulado', {
      method: 'POST',
      json: { email: 'admin@exemplo.com.br' },
    });
    expect(resposta.status).toBe(403);
  });

  it('no ambiente de testes publicado, funciona só com a chave', async () => {
    amb.env.AMBIENTE = 'testes';
    amb.env.LOGIN_SIMULADO_CHAVE = 'chave-do-ambiente-de-testes';
    const url = 'https://testes.exemplo.com.br/api/auth/simulado';
    const config = await amb.requisitar('https://testes.exemplo.com.br/api/auth/config');
    expect(await config.json()).toMatchObject({ modo: 'simulado', pedirChaveSimulado: true });

    const semChave = await amb.requisitar(url, {
      method: 'POST',
      json: { email: 'admin@exemplo.com.br' },
    });
    expect(semChave.status).toBe(403);
    const chaveErrada = await amb.requisitar(url, {
      method: 'POST',
      json: { email: 'admin@exemplo.com.br', chave: 'chute' },
    });
    expect(chaveErrada.status).toBe(403);

    const resposta = await amb.requisitar(url, {
      method: 'POST',
      json: { email: 'admin@exemplo.com.br', chave: 'chave-do-ambiente-de-testes' },
    });
    expect(resposta.status).toBe(200);
  });

  it('a chave do visitante entra só na conta do visitante', async () => {
    amb.env.AMBIENTE = 'testes';
    amb.env.LOGIN_SIMULADO_CHAVE = 'chave-do-ambiente-de-testes';
    const url = 'https://testes.exemplo.com.br/api/auth/simulado';
    const entrar = (email: string, chave?: string) =>
      amb.requisitar(url, { method: 'POST', json: { email, nome: 'Outro nome', chave } });
    const email = 'visitante@demonstracao.example';
    await amb.db
      .prepare("insert into usuarios (email, nome, cargo_id) values (?, 'Visitante', 1)")
      .bind(email)
      .run();

    // Sem o segredo configurado, chave vazia ou qualquer não entra.
    expect((await entrar(email, '')).status).toBe(403);
    expect((await entrar(email)).status).toBe(403);

    amb.env.LOGIN_VISITANTE_CHAVE = 'chave-do-visitante';
    expect((await entrar('admin@exemplo.com.br', 'chave-do-visitante')).status).toBe(403);
    expect((await entrar(email, 'chute')).status).toBe(403);
    expect(await (await entrar(email, 'chave-do-visitante')).json()).toEqual({ destino: '/' });
    const sessao = await amb.requisitar('https://testes.exemplo.com.br/api/auth/sessao');
    expect(await sessao.json()).toMatchObject({ usuario: { email, nome: 'Visitante' } });
  });

  it('no ambiente de testes publicado sem chave configurada, fica indisponível', async () => {
    amb.env.AMBIENTE = 'testes';
    const resposta = await amb.requisitar('https://testes.exemplo.com.br/api/auth/simulado', {
      method: 'POST',
      json: { email: 'admin@exemplo.com.br', chave: '' },
    });
    expect(resposta.status).toBe(403);
  });
});

describe('sessão', () => {
  it('sem login, a API responde 401 (exceto saúde e login)', async () => {
    expect((await amb.requisitar('/api/auth/sessao')).status).toBe(401);
    expect((await amb.requisitar('/api/qualquer-coisa')).status).toBe(401);
    expect((await amb.requisitar('/api/saude')).status).toBe(200);
    expect((await amb.requisitar('/api/auth/config')).status).toBe(200);
  });

  it('logado, endereço desconhecido responde 404', async () => {
    await entrarSimulado('admin@exemplo.com.br');
    expect((await amb.requisitar('/api/qualquer-coisa')).status).toBe(404);
  });

  it('sair encerra a sessão e registra na auditoria', async () => {
    await entrarSimulado('admin@exemplo.com.br');
    const token = amb.cookies.get('rms_sessao')!;

    expect((await amb.requisitar('/api/auth/sair', { method: 'POST' })).status).toBe(200);
    expect(amb.cookies.has('rms_sessao')).toBe(false);

    amb.cookies.set('rms_sessao', token);
    expect((await amb.requisitar('/api/auth/sessao')).status).toBe(401);
    expect((await acoesAuditadas()).at(-1)?.acao).toBe('acesso.saida');
  });

  it('"manter conectado" grava o cookie com validade', async () => {
    const resposta = await entrarSimulado('admin@exemplo.com.br', { manterConectado: true });
    const cookie = resposta.headers.getSetCookie().find((c) => c.startsWith('rms_sessao='));
    expect(cookie).toMatch(/Expires=/i);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it('sem "manter conectado" o cookie some ao fechar o navegador', async () => {
    const resposta = await entrarSimulado('admin@exemplo.com.br');
    const cookie = resposta.headers.getSetCookie().find((c) => c.startsWith('rms_sessao='));
    expect(cookie).not.toMatch(/Expires=|Max-Age=/i);
  });

  it('em HTTPS o cookie da sessão leva o prefixo __Host- e é seguro', async () => {
    amb.env.AMBIENTE = 'testes';
    amb.env.LOGIN_SIMULADO_CHAVE = 'chave';
    const resposta = await amb.requisitar('https://testes.exemplo.com.br/api/auth/simulado', {
      method: 'POST',
      json: { email: 'admin@exemplo.com.br', chave: 'chave' },
    });
    const cookie = resposta.headers.getSetCookie().find((c) => c.startsWith('__Host-rms_sessao='));
    expect(cookie).toMatch(/; Secure/);
    expect(cookie).toMatch(/; HttpOnly/);

    const sessao = await amb.requisitar('https://testes.exemplo.com.br/api/auth/sessao');
    expect(sessao.status).toBe(200);
  });

  it('entrar de novo encerra a sessão anterior do navegador', async () => {
    await entrarSimulado('admin@exemplo.com.br');
    await entrarSimulado('admin@exemplo.com.br');
    const linha = await amb.db
      .prepare('select count(*) total from sessoes')
      .first<{ total: number }>();
    expect(linha?.total).toBe(1);
  });

  it('POST vindo de outro site é bloqueado (CSRF)', async () => {
    await entrarSimulado('admin@exemplo.com.br');
    const resposta = await amb.requisitar('/api/auth/sair', {
      method: 'POST',
      headers: { origin: 'https://site-estranho.com', 'content-type': 'text/plain' },
    });
    expect(resposta.status).toBe(403);
    expect(await resposta.json()).toHaveProperty('erro');
  });
});

describe('preferências', () => {
  it('guarda a posição do menu na conta', async () => {
    await entrarSimulado('admin@exemplo.com.br');
    const resposta = await amb.requisitar('/api/perfil/preferencias', {
      method: 'PATCH',
      json: { posicaoMenu: 'topo' },
    });
    expect(await resposta.json()).toEqual({
      preferencias: { ...PREFERENCIAS_PADRAO, posicaoMenu: 'topo' },
    });

    const sessao = await amb.requisitar('/api/auth/sessao');
    expect(await sessao.json()).toMatchObject({
      usuario: { preferencias: { posicaoMenu: 'topo' } },
    });
  });

  it('recusa valor inválido e exige login', async () => {
    expect(
      (await amb.requisitar('/api/perfil/preferencias', { method: 'PATCH', json: {} })).status,
    ).toBe(401);
    await entrarSimulado('admin@exemplo.com.br');
    const resposta = await amb.requisitar('/api/perfil/preferencias', {
      method: 'PATCH',
      json: { posicaoMenu: 'diagonal' },
    });
    expect(resposta.status).toBe(400);
  });
});

describe('modo de login', () => {
  it('informa o modo simulado no computador local', async () => {
    const resposta = await amb.requisitar('/api/auth/config');
    expect(await resposta.json()).toEqual({
      modo: 'simulado',
      permitirManterConectado: true,
      pedirChaveSimulado: false,
    });
  });

  it('entrar leva à tela do login simulado', async () => {
    const resposta = await amb.requisitar('/api/auth/entrar?manter=1');
    expect(resposta.status).toBe(302);
    expect(resposta.headers.get('location')).toBe('/entrar/simulado?manter=1');
  });

  it('com Google configurado, entrar leva ao Google com PKCE', async () => {
    amb.env.LOGIN_MODO = 'google';
    amb.env.GOOGLE_CLIENT_ID = 'cliente-teste';
    amb.env.GOOGLE_CLIENT_SECRET = 'segredo-teste';
    const resposta = await amb.requisitar('/api/auth/entrar');
    const destino = new URL(resposta.headers.get('location')!);
    expect(destino.host).toBe('accounts.google.com');
    expect(destino.searchParams.get('client_id')).toBe('cliente-teste');
    expect(destino.searchParams.get('code_challenge_method')).toBe('S256');
    expect(destino.searchParams.get('redirect_uri')).toBe('http://localhost/api/auth/retorno');
    expect(amb.cookies.has('rms_login')).toBe(true);
  });

  it('volta do Google com state diferente é recusada', async () => {
    amb.env.LOGIN_MODO = 'google';
    amb.env.GOOGLE_CLIENT_ID = 'cliente-teste';
    amb.env.GOOGLE_CLIENT_SECRET = 'segredo-teste';
    await amb.requisitar('/api/auth/entrar');
    const resposta = await amb.requisitar('/api/auth/retorno?code=abc&state=outro');
    expect(resposta.headers.get('location')).toBe('/entrar?erro=falhou');
  });
});
