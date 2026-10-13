import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

async function req(metodo: string, caminho: string, json?: object) {
  const r = await amb.requisitar(caminho, { method: metodo, json });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await req('POST', '/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Admin' });
});

afterEach(() => amb.encerrar());

describe('e-mails fixos', () => {
  it('cadastra, lista, altera e exclui; não repete endereço', async () => {
    const criado = await req('POST', '/api/emails-fixos', {
      email: 'Devolucao@transben.com.br',
      descricao: 'Setor de devoluções',
      tipos: ['transferencia', 'nfd'],
    });
    expect(criado.status).toBe(201);
    expect(
      (
        await req('POST', '/api/emails-fixos', {
          email: 'devolucao@transben.com.br',
          tipos: ['nfd'],
        })
      ).status,
    ).toBe(409);

    const lista = await req('GET', '/api/emails-fixos');
    expect(lista.corpo.emailsFixos).toEqual([
      {
        id: criado.corpo.id,
        email: 'devolucao@transben.com.br',
        descricao: 'Setor de devoluções',
        tipos: ['nfd', 'transferencia'],
        ativo: true,
      },
    ]);

    const id = criado.corpo.id;
    expect(
      (
        await req('PATCH', `/api/emails-fixos/${id}`, {
          email: 'devolucao@transben.com.br',
          tipos: ['venda'],
          ativo: false,
        })
      ).status,
    ).toBe(200);
    expect((await req('DELETE', `/api/emails-fixos/${id}`)).status).toBe(200);
    expect((await req('GET', '/api/emails-fixos')).corpo.emailsFixos).toEqual([]);
  });

  it('exige ao menos um tipo', async () => {
    const r = await req('POST', '/api/emails-fixos', { email: 'sac@transben.com.br', tipos: [] });
    expect(r.status).toBe(400);
    expect(r.corpo.erro).toBe('Escolha pelo menos um tipo de e-mail.');
  });
});

describe('empresas emissoras', () => {
  it('vêm com as duas empresas dos requisitos e o uso inicial nos documentos', async () => {
    const { corpo } = await req('GET', '/api/empresas-emissoras');
    const empresas = corpo.empresas as { id: number; razaoSocial: string; cidade: string }[];
    expect(empresas.map((e) => [e.razaoSocial, e.cidade])).toEqual([
      ['Transben Transportes LTDA', 'Brusque'],
      ['TB Transportes Rodoviários EIRELI', 'Barra Velha'],
    ]);
    const [financeira, operacional] = empresas.map((e) => e.id);

    const uso = await req('GET', '/api/configuracoes/documentosEmpresas');
    expect(uso.corpo.valor).toMatchObject({
      comunicado: { timbrado: financeira, carimbo: operacional, local: operacional },
      protocolo: { timbrado: null, carimbo: null, local: operacional },
      relatorios: { timbrado: financeira, carimbo: null, local: null },
    });
  });

  it('não exclui empresa usada em documento; exclui depois de trocar', async () => {
    const nova = await req('POST', '/api/empresas-emissoras', {
      razaoSocial: 'Outra Transportes',
      cnpj: '11.222.333/0001-81',
      cidade: 'Itajaí',
      uf: 'SC',
    });
    expect(nova.status).toBe(201);
    const id = nova.corpo.id as number;

    const uso = (await req('GET', '/api/configuracoes/documentosEmpresas')).corpo.valor as Record<
      string,
      Record<string, number | null>
    >;
    const comNova = { ...uso, relatorios: { ...uso.relatorios, local: id } };
    expect((await req('PUT', '/api/configuracoes/documentosEmpresas', comNova)).status).toBe(200);
    expect((await req('DELETE', `/api/empresas-emissoras/${id}`)).status).toBe(409);

    expect((await req('PUT', '/api/configuracoes/documentosEmpresas', uso)).status).toBe(200);
    expect((await req('DELETE', `/api/empresas-emissoras/${id}`)).status).toBe(200);
  });

  it('recusa empresa inexistente no uso e registra a mudança na auditoria', async () => {
    const r = await req('PUT', '/api/configuracoes/documentosEmpresas', {
      comunicado: { timbrado: 999 },
    });
    expect(r.status).toBe(400);

    await req('PUT', '/api/configuracoes/documentosEmpresas', { comunicado: { timbrado: null } });
    const { results } = await amb.db
      .prepare("select acao, entidade_id from auditoria where entidade = 'configuracao'")
      .all<{ acao: string; entidade_id: string }>();
    expect(results).toEqual([{ acao: 'configuracao.alterada', entidade_id: 'documentosEmpresas' }]);
  });

  it('configuração desconhecida responde 404', async () => {
    expect((await req('GET', '/api/configuracoes/naoExiste')).status).toBe(404);
  });
});
