import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

async function post(caminho: string, json: object) {
  return amb.requisitar(caminho, { method: 'POST', json });
}

function entrar(email: string) {
  return post('/api/auth/simulado', { email, nome: email });
}

function salvarStatus(json: object) {
  return amb.requisitar('/api/configuracoes/status', { method: 'PUT', json });
}

type Sessao = { status: { notas: Record<string, { nome: string; cor: string | null }> } };

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await entrar('admin@exemplo.com.br');
});

afterEach(async () => {
  await amb.encerrar();
});

describe('nomes e cores dos status (Painel Admin › Listas editáveis)', () => {
  it('a sessão leva os nomes padrão', async () => {
    const { status } = (await (await amb.requisitar('/api/auth/sessao')).json()) as Sessao;
    expect(status.notas.pendente).toEqual({ nome: 'Pendente', cor: null });
    expect(status.notas['em-transferencia'].nome).toBe('Em Transferência');
  });

  it('o admin troca nome e cor; quem não é admin recebe na sessão', async () => {
    const r = await salvarStatus({
      notas: { pendente: { nome: 'Aguardando', cor: '#7A1F3D' } },
    });
    expect(r.status).toBe(200);

    const cargo = await post('/api/cargos', { nome: 'Consulta', permissoes: ['consultar'] });
    const { id: cargoId } = (await cargo.json()) as { id: number };
    await post('/api/usuarios', { email: 'consulta@exemplo.com.br', cargoId });
    await entrar('consulta@exemplo.com.br');

    expect((await amb.requisitar('/api/configuracoes/status')).status).toBe(403);
    const { status } = (await (await amb.requisitar('/api/auth/sessao')).json()) as Sessao;
    expect(status.notas.pendente).toEqual({ nome: 'Aguardando', cor: '#7a1f3d' });
    expect(status.notas.venda).toEqual({ nome: 'Venda', cor: null });
  });

  it('recusa cor com pouco contraste e nome repetido', async () => {
    const clara = await salvarStatus({ notas: { venda: { cor: '#ffd700' } } });
    expect(clara.status).toBe(400);
    expect(((await clara.json()) as { erro: string }).erro).toMatch(
      /^Venda: Pouco contraste no tema Claro/,
    );
    const repetido = await salvarStatus({ notas: { venda: { nome: 'Devolvido' } } });
    expect(repetido.status).toBe(400);
  });

  it('a mensagem de nota fora da situação usa o nome configurado', async () => {
    expect((await salvarStatus({ notas: { pendente: { nome: 'Aguardando' } } })).status).toBe(200);
    const chave = '42260979379491002399550010030000021100000020';
    await post('/api/leitura/chave', { chave });
    const lanc = await post('/api/lancamentos', { notas: [{ chave }] });
    expect(lanc.status).toBeLessThan(300);
    const { id } = (await amb.db.prepare('select id from notas').first<{ id: number }>())!;
    const r = await post('/api/movimentacoes/reabertura', {
      notas: [id],
      motivo: 'Teste da mensagem',
    });
    expect(r.status).toBe(409);
    expect(((await r.json()) as { erro: string }).erro).toMatch(/está Aguardando:/);
  });
});
