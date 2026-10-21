import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

beforeEach(async () => {
  amb = await criarAmbienteTeste();
});

afterEach(() => amb.encerrar());

const entrar = (email: string) =>
  amb.requisitar('/api/auth/simulado', { method: 'POST', json: { email, nome: email } });

async function idDaSessao() {
  const sessao = (await (await amb.requisitar('/api/auth/sessao')).json()) as {
    usuario: { id: number; preferencias: { tour: { concluidoEm: number | null } } };
  };
  return sessao.usuario;
}

describe('ajuda: reapresentar o tour', () => {
  it('o Admin volta o tour do usuário a "não visto", com auditoria', async () => {
    await entrar('admin@exemplo.com.br');
    const { id } = await idDaSessao();
    const concluir = await amb.requisitar('/api/perfil/preferencias', {
      method: 'PATCH',
      json: { tour: { concluidoEm: 1_700_000_000_000, dicasFechadas: ['notas.paradas'] } },
    });
    expect(concluir.status).toBe(200);
    expect(await (await amb.requisitar(`/api/ajuda/tour/${id}`)).json()).toEqual({
      concluidoEm: 1_700_000_000_000,
    });

    const reapresentar = await amb.requisitar(`/api/ajuda/tour/${id}/reapresentar`, {
      method: 'POST',
    });
    expect(reapresentar.status).toBe(200);

    const usuario = await idDaSessao();
    expect(usuario.preferencias.tour).toEqual({
      concluidoEm: null,
      dicasFechadas: ['notas.paradas'],
    });

    const auditoria = await amb.db
      .prepare("select acao from auditoria where acao = 'usuario.tour-reapresentado'")
      .all();
    expect(auditoria.results).toHaveLength(1);
  });

  it('exige a permissão "Usuários e cargos" e responde 404 para quem não existe', async () => {
    await entrar('admin@exemplo.com.br');
    expect((await amb.requisitar('/api/ajuda/tour/9999')).status).toBe(404);
    expect(
      (await amb.requisitar('/api/ajuda/tour/9999/reapresentar', { method: 'POST' })).status,
    ).toBe(404);

    const cargo = (await (
      await amb.requisitar('/api/cargos', {
        method: 'POST',
        json: { nome: 'Operação', permissoes: ['consultar'] },
      })
    ).json()) as { id: number };
    await amb.requisitar('/api/usuarios', {
      method: 'POST',
      json: { email: 'ana@exemplo.com.br', cargoId: cargo.id },
    });
    await amb.requisitar('/api/auth/sair', { method: 'POST' });
    await entrar('ana@exemplo.com.br');
    const { id } = await idDaSessao();
    expect(
      (await amb.requisitar(`/api/ajuda/tour/${id}/reapresentar`, { method: 'POST' })).status,
    ).toBe(403);
  });
});

describe('ajuda: falar com o administrador', { timeout: 60_000 }, () => {
  async function cadastrar(email: string, permissoes: string[]) {
    const cargo = (await (
      await amb.requisitar('/api/cargos', {
        method: 'POST',
        json: { nome: `Cargo ${email}`, permissoes },
      })
    ).json()) as { id: number };
    await amb.requisitar('/api/usuarios', { method: 'POST', json: { email, cargoId: cargo.id } });
  }

  const mandar = (texto: unknown) =>
    amb.requisitar('/api/ajuda/mensagem-admin', { method: 'POST', json: { texto } });

  it('avisa só quem gerencia usuários, com limite de uma por minuto e auditoria', async () => {
    await entrar('admin@exemplo.com.br');
    await cadastrar('gestora@exemplo.com.br', ['gerenciarUsuarios']);
    await cadastrar('ana@exemplo.com.br', ['consultar']);
    await cadastrar('bia@exemplo.com.br', ['consultar']);
    await amb.requisitar('/api/auth/sair', { method: 'POST' });
    await entrar('ana@exemplo.com.br');

    // Validação: vazio e longo demais.
    expect((await mandar('   ')).status).toBe(400);
    expect((await mandar('x'.repeat(1001))).status).toBe(400);

    const ok = await mandar('Não consigo ver as transferências.');
    expect(ok.status).toBe(200);
    // Não revela quem recebe.
    expect(await ok.json()).toEqual({ ok: true });

    const avisos = await amb.db
      .prepare(
        "select u.email, n.texto from notificacoes n join usuarios u on u.id = n.usuario_id where n.tipo = 'mensagem-admin' order by u.email",
      )
      .all<{ email: string; texto: string }>();
    expect(avisos.results.map((a) => a.email)).toEqual([
      'admin@exemplo.com.br',
      'gestora@exemplo.com.br',
    ]);
    expect(avisos.results[0].texto).toContain('ana@exemplo.com.br');
    expect(avisos.results[0].texto).toContain('Não consigo ver as transferências.');

    // Segunda mensagem no mesmo minuto: recusada.
    expect((await mandar('De novo')).status).toBe(429);
    const auditoria = await amb.db
      .prepare("select count(*) as n from auditoria where acao = 'ajuda.mensagem-admin'")
      .first<{ n: number }>();
    expect(auditoria?.n).toBe(1);

    // Passado o minuto, volta a poder.
    await amb.db
      .prepare(
        "update auditoria set ocorrido_em = ocorrido_em - 61000 where acao = 'ajuda.mensagem-admin'",
      )
      .run();
    expect((await mandar('Agora sim')).status).toBe(200);
  });

  it('o administrador sozinho não manda para si mesmo', async () => {
    await entrar('admin@exemplo.com.br');
    expect((await mandar('Oi')).status).toBe(422);
  });
});
