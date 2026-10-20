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
