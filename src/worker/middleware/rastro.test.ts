import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

async function registros() {
  const { results } = await amb.db
    .prepare('select acao, entidade, entidade_id, depois from auditoria order by id')
    .all<{ acao: string; entidade: string; entidade_id: string | null; depois: string | null }>();
  return results;
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await amb.requisitar('/api/auth/simulado', {
    method: 'POST',
    json: { email: 'admin@exemplo.com.br', nome: 'Ana Souza' },
  });
});

afterEach(() => amb.encerrar());

describe('rastro na auditoria', () => {
  it('visualizar e baixar a nota fica registrado, uma vez a cada 10 minutos', async () => {
    await amb.requisitar('/api/leitura/chave', { method: 'POST', json: { chave: CHAVE_AVARIA } });
    const lancou = await amb.requisitar('/api/lancamentos', {
      method: 'POST',
      json: { notas: [{ chave: CHAVE_AVARIA }] },
    });
    const { notas } = (await lancou.json()) as { notas: { id: number }[] };
    const id = String(notas[0].id);

    await amb.requisitar(`/api/notas/${id}`);
    await amb.requisitar(`/api/notas/${id}`);
    await amb.requisitar(`/api/notas/${id}/xml`);
    await amb.requisitar('/api/notas/999999');

    const acessos = (await registros()).filter((r) => r.acao.startsWith('acesso.'));
    expect(acessos.filter((r) => r.acao !== 'acesso.entrada')).toMatchObject([
      { acao: 'acesso.visualizou', entidade: 'nota', entidade_id: id },
      { acao: 'acesso.baixou', entidade: 'nota-xml', entidade_id: id },
    ]);
  });

  it('alteração sem registro próprio ganha um registro genérico; com registro, não duplica', async () => {
    const antes = (await registros()).length;
    // Preferências não têm registro próprio.
    const r = await amb.requisitar('/api/perfil/preferencias', {
      method: 'PATCH',
      json: { visaoNotas: 'quadro' },
    });
    expect(r.status).toBe(200);
    const depois = await registros();
    expect(depois.slice(antes)).toMatchObject([
      { acao: 'requisicao.patch', entidade: 'perfil', entidade_id: null },
    ]);
    expect(JSON.parse(depois.at(-1)!.depois!)).toEqual({
      metodo: 'PATCH',
      caminho: '/api/perfil/preferencias',
    });

    // Configuração tem registro próprio (configuracao.alterada): nada a mais.
    await amb.requisitar('/api/configuracoes/destaques', { method: 'PUT', json: {} });
    expect((await registros()).slice(depois.length).map((x) => x.acao)).toEqual([
      'configuracao.alterada',
    ]);

    // Pedido recusado não fica como alteração.
    await amb.requisitar('/api/configuracoes/retencao', {
      method: 'PUT',
      json: { xmls: { quantidade: 1, unidade: 'anos' } },
    });
    expect((await registros()).at(-1)!.acao).toBe('configuracao.alterada');
  });
});
