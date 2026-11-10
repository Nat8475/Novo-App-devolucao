import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarDb } from '../db/cliente';
import { enviarEmailAcesso } from '../services/email-acesso';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await entrar('admin@exemplo.com.br');
});

afterEach(() => amb.encerrar());

function entrar(email: string) {
  return amb.requisitar('/api/auth/simulado', { method: 'POST', json: { email, nome: email } });
}

async function criarCargo(nome: string, permissoes: string[]) {
  const resposta = await amb.requisitar('/api/cargos', {
    method: 'POST',
    json: { nome, permissoes },
  });
  return ((await resposta.json()) as { id: number }).id;
}

async function criarUsuario(email: string, cargoId: number) {
  const resposta = await amb.requisitar('/api/usuarios', {
    method: 'POST',
    json: { email, cargoId },
  });
  return {
    status: resposta.status,
    corpo: (await resposta.json()) as { id?: number; erro?: string },
  };
}

async function listarUsuarios() {
  const resposta = await amb.requisitar('/api/usuarios');
  return ((await resposta.json()) as { usuarios: { email: string; situacao: string }[] }).usuarios;
}

const alterar = (id: number, json: unknown) =>
  amb.requisitar(`/api/usuarios/${id}`, { method: 'PATCH', json });

describe('usuários', () => {
  it('cadastra com e-mail e cargo; aparece como convite pendente até o 1º acesso', async () => {
    const operacao = await criarCargo('Operação', ['lancarNfd', 'consultar']);
    const { status } = await criarUsuario('Lucas.Gomes@Transben.com.br', operacao);
    expect(status).toBe(201);

    expect(await listarUsuarios()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          email: 'lucas.gomes@transben.com.br',
          situacao: 'convite-pendente',
        }),
        expect.objectContaining({ email: 'admin@exemplo.com.br', situacao: 'ativo' }),
      ]),
    );
  });

  it('cadastrar envia o e-mail de acesso liberado (simulado no computador local)', async () => {
    const operacao = await criarCargo('Operação', ['consultar']);
    const { status, corpo } = await criarUsuario('lucas@exemplo.com', operacao);
    expect(status).toBe(201);
    expect(corpo).toMatchObject({ emailEnviado: true });

    // No computador local vale a regra do ambiente de testes: sem endereços no cartão do
    // Gmail, só simula e guarda para quem iria.
    const email = await amb.db
      .prepare('SELECT tipo, assunto, destinatarios_reais, modo, situacao, criado_por FROM emails')
      .first<Record<string, unknown>>();
    expect(email).toMatchObject({
      tipo: 'acesso',
      assunto: '[TESTE] Seu acesso ao RMS Transben foi liberado',
      destinatarios_reais: '["lucas@exemplo.com"]',
      modo: 'simulado',
      situacao: 'enviado',
      criado_por: 1,
    });
  });

  it('sem conta do Gmail na produção, o e-mail fica como não enviado', async () => {
    const r = await enviarEmailAcesso(criarDb(amb.env.DB), amb.env, {
      email: 'lucas@exemplo.com',
      cargo: 'Operação',
      autor: { id: 1, email: 'admin@exemplo.com.br', nome: 'Ana' },
      url: 'https://rms.exemplo.com.br/api/usuarios',
    });
    expect(r).toMatchObject({ situacao: 'falhou' });
    const email = await amb.db
      .prepare('SELECT tipo, assunto, para, situacao FROM emails')
      .first<Record<string, unknown>>();
    expect(email).toMatchObject({
      tipo: 'acesso',
      assunto: 'Seu acesso ao RMS Transben foi liberado',
      para: '["lucas@exemplo.com"]',
      situacao: 'falhou',
    });
  });

  it('o usuário cadastrado entra e recebe as permissões do cargo', async () => {
    const operacao = await criarCargo('Operação', ['lancarNfd', 'consultar']);
    await criarUsuario('lucas@exemplo.com', operacao);
    amb.cookies.clear();

    await entrar('lucas@exemplo.com');
    const sessao = (await (await amb.requisitar('/api/auth/sessao')).json()) as {
      usuario: { cargo: { nome: string }; permissoes: string[] };
    };
    expect(sessao.usuario.cargo.nome).toBe('Operação');
    expect(sessao.usuario.permissoes).toEqual(['lancarNfd', 'consultar']);

    // Sem "Usuários e cargos", não acessa a lista.
    expect((await amb.requisitar('/api/usuarios')).status).toBe(403);
  });

  it('não aceita e-mail repetido', async () => {
    const { status, corpo } = await criarUsuario('ADMIN@exemplo.com.br', 1);
    expect(status).toBe(409);
    expect(corpo.erro).toBe('Este e-mail já está cadastrado.');
  });

  it('desativar encerra as sessões do usuário na hora', async () => {
    const operacao = await criarCargo('Operação', ['consultar']);
    const { corpo } = await criarUsuario('lucas@exemplo.com', operacao);
    const cookiesAdmin = new Map(amb.cookies);

    amb.cookies.clear();
    await entrar('lucas@exemplo.com');
    const cookiesLucas = new Map(amb.cookies);

    amb.cookies.clear();
    cookiesAdmin.forEach((v, k) => amb.cookies.set(k, v));
    expect((await alterar(corpo.id!, { ativo: false })).status).toBe(200);

    amb.cookies.clear();
    cookiesLucas.forEach((v, k) => amb.cookies.set(k, v));
    expect((await amb.requisitar('/api/auth/sessao')).status).toBe(401);
  });

  it('desativar apaga a imagem da assinatura do R2', async () => {
    const operacao = await criarCargo('Operação', ['consultar']);
    const { corpo } = await criarUsuario('lucas@exemplo.com', operacao);
    await amb.env.ARQUIVOS.put('assinatura/lucas.png', new Uint8Array([1, 2, 3]));
    await amb.db
      .prepare("update usuarios set assinatura_arquivo = 'assinatura/lucas.png' where id = ?")
      .bind(corpo.id)
      .run();
    expect((await alterar(corpo.id!, { ativo: false })).status).toBe(200);
    expect(await amb.env.ARQUIVOS.get('assinatura/lucas.png')).toBeNull();
  });

  it('não deixa desativar nem rebaixar o último administrador ativo', async () => {
    const operacao = await criarCargo('Operação', ['consultar']);
    const desativar = await alterar(1, { ativo: false });
    expect(desativar.status).toBe(409);
    expect(((await desativar.json()) as { erro: string }).erro).toMatch(/último administrador/);
    expect((await alterar(1, { cargoId: operacao })).status).toBe(409);

    // Com outro administrador ativo, pode.
    const { corpo } = await criarUsuario('segundo@exemplo.com', 1);
    amb.cookies.clear();
    await entrar('segundo@exemplo.com');
    expect((await alterar(1, { ativo: false })).status).toBe(200);
    expect(corpo.id).toBeDefined();
  });

  it('registra as mudanças na auditoria', async () => {
    const operacao = await criarCargo('Operação', ['consultar']);
    const { corpo } = await criarUsuario('lucas@exemplo.com', operacao);
    await alterar(corpo.id!, { ativo: false });
    await alterar(corpo.id!, { ativo: true });
    const { results } = await amb.db
      .prepare("select acao from auditoria where entidade = 'usuario' order by id")
      .all<{ acao: string }>();
    expect(results.map((r) => r.acao)).toEqual([
      'usuario.criado', // administrador inicial
      'usuario.criado',
      'usuario.desativado',
      'usuario.reativado',
    ]);
  });
});

describe('cargos', () => {
  async function listarCargos() {
    const resposta = await amb.requisitar('/api/cargos');
    return (
      (await resposta.json()) as {
        cargos: {
          id: number;
          nome: string;
          protegido: boolean;
          usuarios: number;
          permissoes: string[];
        }[];
      }
    ).cargos;
  }

  it('lista o Administrador primeiro, com todas as permissões e quantos usuários tem', async () => {
    await criarCargo('Conferência', ['conferencia']);
    const [admin, conferencia] = await listarCargos();
    expect(admin).toMatchObject({ nome: 'Administrador', protegido: true, usuarios: 1 });
    expect(admin.permissoes).toHaveLength(19);
    expect(conferencia).toMatchObject({ nome: 'Conferência', usuarios: 0 });
  });

  it('não aceita nome repetido (sem diferenciar maiúsculas)', async () => {
    await criarCargo('Operação', []);
    const resposta = await amb.requisitar('/api/cargos', {
      method: 'POST',
      json: { nome: 'OPERAÇÃO', permissoes: [] },
    });
    expect(resposta.status).toBe(409);
  });

  it('recusa permissão desconhecida', async () => {
    const resposta = await amb.requisitar('/api/cargos', {
      method: 'POST',
      json: { nome: 'Teste', permissoes: ['voar'] },
    });
    expect(resposta.status).toBe(400);
  });

  it('o Administrador não pode ser alterado nem excluído', async () => {
    const editar = await amb.requisitar('/api/cargos/1', {
      method: 'PATCH',
      json: { nome: 'Admin', permissoes: [] },
    });
    expect(editar.status).toBe(409);
    expect((await amb.requisitar('/api/cargos/1', { method: 'DELETE' })).status).toBe(409);
  });

  it('altera nome e permissões; a mudança vale na hora para quem tem o cargo', async () => {
    const id = await criarCargo('Operação', ['consultar']);
    await criarUsuario('lucas@exemplo.com', id);
    const editar = await amb.requisitar(`/api/cargos/${id}`, {
      method: 'PATCH',
      json: { nome: 'Operação Matriz', permissoes: ['consultar', 'lancarNfd'] },
    });
    expect(editar.status).toBe(200);

    amb.cookies.clear();
    await entrar('lucas@exemplo.com');
    const sessao = (await (await amb.requisitar('/api/auth/sessao')).json()) as {
      usuario: { cargo: { nome: string }; permissoes: string[] };
    };
    expect(sessao.usuario.cargo.nome).toBe('Operação Matriz');
    expect(sessao.usuario.permissoes).toContain('lancarNfd');
  });

  it('só exclui cargo sem usuários', async () => {
    const id = await criarCargo('Operação', []);
    await criarUsuario('lucas@exemplo.com', id);
    const bloqueado = await amb.requisitar(`/api/cargos/${id}`, { method: 'DELETE' });
    expect(bloqueado.status).toBe(409);
    expect(((await bloqueado.json()) as { erro: string }).erro).toMatch(/Há 1 usuário/);

    const vazio = await criarCargo('Temporário', []);
    expect((await amb.requisitar(`/api/cargos/${vazio}`, { method: 'DELETE' })).status).toBe(200);
  });
});

describe('quem cuida de usuários sem ser administrador', () => {
  async function entrarComoRh() {
    const rh = await criarCargo('RH', ['gerenciarUsuarios', 'consultar']);
    const { corpo } = await criarUsuario('rh@exemplo.com', rh);
    amb.cookies.clear();
    await entrar('rh@exemplo.com');
    return { rh, euId: corpo.id! };
  }

  it('não se promove nem dá o cargo Administrador', async () => {
    const { euId } = await entrarComoRh();
    const promover = await alterar(euId, { cargoId: 1 });
    expect(promover.status).toBe(403);
    expect(((await promover.json()) as { erro: string }).erro).toMatch(
      /permissões que o seu cargo/,
    );
    expect((await criarUsuario('novo@exemplo.com', 1)).status).toBe(403);
  });

  it('só cria e edita cargos com permissões que tem', async () => {
    const { rh } = await entrarComoRh();
    expect(
      (
        await amb.requisitar('/api/cargos', {
          method: 'POST',
          json: { nome: 'Tudo', permissoes: ['painelAdmin'] },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await amb.requisitar(`/api/cargos/${rh}`, {
          method: 'PATCH',
          json: { nome: 'RH', permissoes: ['gerenciarUsuarios', 'consultar', 'painelAdmin'] },
        })
      ).status,
    ).toBe(403);

    const leitura = await criarCargo('Leitura', ['consultar']);
    expect(leitura).toBeGreaterThan(0);
    expect((await criarUsuario('leitor@exemplo.com', leitura)).status).toBe(201);
  });

  it('não altera nem desativa um administrador', async () => {
    await entrarComoRh();
    expect((await alterar(1, { ativo: false })).status).toBe(403);
  });
});
