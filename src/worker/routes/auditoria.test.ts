import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Corpo = Record<string, any> & { erro?: string };

async function req(caminho: string, method = 'GET', json?: object) {
  const r = await amb.requisitar(caminho, { method, json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

async function entrarComo(email: string, permissoes: string[]) {
  const cargo = await req('/api/cargos', 'POST', { nome: `Cargo ${email}`, permissoes });
  await req('/api/usuarios', 'POST', { email, cargoId: cargo.corpo.id });
  amb.cookies.clear();
  await req('/api/auth/simulado', 'POST', { email });
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await req('/api/auth/simulado', 'POST', { email: 'admin@exemplo.com.br' });
});

afterEach(async () => {
  await amb.encerrar();
});

describe('Auditoria', () => {
  it('a busca não procura no antes e depois (onde pode haver segredo)', async () => {
    await amb.db
      .prepare(
        `insert into auditoria (ocorrido_em, acao, entidade, entidade_id, depois)
         values (?, 'integracao.alterada', 'integracao', 'meuDanfe', '{"chave":"segredo-abc123"}')`,
      )
      .bind(Date.now())
      .run();
    const r = await req('/api/auditoria?periodo=tudo&busca=abc123');
    expect(r.corpo.registros).toEqual([]);
  });

  it('lista as alterações com nome da ação, registro e antes/depois', async () => {
    const cargo = await req('/api/cargos', 'POST', { nome: 'Operação', permissoes: ['consultar'] });
    await req(`/api/cargos/${cargo.corpo.id}`, 'PATCH', {
      nome: 'Operação',
      permissoes: ['consultar', 'lancarNfd'],
    });

    const { status, corpo } = await req('/api/auditoria?periodo=tudo&tipo=alteracoes');
    expect(status).toBe(200);
    const alterado = corpo.registros.find((r: Corpo) => r.acao === 'cargo.alterado');
    expect(alterado).toMatchObject({
      acaoTexto: 'Alterou cargo',
      registro: 'Operação',
      tipo: 'alteracoes',
      quem: expect.any(String),
    });
    expect(alterado.depois.permissoes).toEqual(['consultar', 'lancarNfd']);
    expect(corpo.registros.every((r: Corpo) => r.tipo === 'alteracoes')).toBe(true);
    expect(corpo.usuarios.length).toBeGreaterThan(0);
    expect(corpo.registrosTipos).toContainEqual({ valor: 'cargo', nome: 'Cargo' });

    // Acessos: a entrada do admin.
    const acessos = await req('/api/auditoria?periodo=hoje-e-ontem&tipo=acessos');
    expect(acessos.corpo.registros.map((r: Corpo) => r.acao)).toContain('acesso.entrada');
    expect(acessos.corpo.registros.every((r: Corpo) => r.tipo === 'acessos')).toBe(true);

    // Busca pelo nome da ação e por registro.
    const busca = await req('/api/auditoria?periodo=tudo&busca=alterou%20cargo');
    expect(busca.corpo.registros.map((r: Corpo) => r.acao)).toEqual(['cargo.alterado']);
    const porRegistro = await req('/api/auditoria?periodo=tudo&registro=cargo');
    expect(porRegistro.corpo.total).toBe(2);
  });

  it('nunca devolve segredos gravados no antes/depois', async () => {
    await amb.db
      .prepare(
        `insert into auditoria (ocorrido_em, acao, entidade, entidade_id, antes, depois)
         values (?, 'integracao.alterada', 'integracao', 'cloudflare', ?, ?)`,
      )
      .bind(
        Date.now(),
        JSON.stringify({ apiToken: 'segredo-antigo-123' }),
        JSON.stringify({ apiToken: 'segredo-novo-456', accountId: 'abc' }),
      )
      .run();
    const r = await amb.requisitar('/api/auditoria?periodo=tudo');
    const texto = await r.text();
    expect(texto).not.toContain('segredo-antigo-123');
    expect(texto).not.toContain('segredo-novo-456');
    const corpo = JSON.parse(texto) as Corpo;
    const linha = corpo.registros.find((l: Corpo) => l.acao === 'integracao.alterada');
    expect(linha).toMatchObject({ quem: '(sistema)', registro: 'Cloudflare' });

    const csv = await (await amb.requisitar('/api/auditoria/exportar?periodo=tudo')).text();
    expect(csv).not.toContain('segredo-novo-456');
  });

  it('exporta em CSV e registra a exportação', async () => {
    const r = await amb.requisitar('/api/auditoria/exportar?periodo=tudo&tipo=acessos');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/csv');
    const csv = await r.text();
    expect(csv).toContain('Quando;Quem;E-mail;Ação;Registro;Campo;De;Para;IP');
    expect(csv).toContain('Entrou no sistema');

    const exportacoes = await req('/api/auditoria?periodo=tudo&tipo=exportacoes');
    expect(exportacoes.corpo.registros[0]).toMatchObject({
      acao: 'dados.exportou',
      acaoTexto: 'Exportou dados',
      registro: 'Auditoria',
    });
    expect(exportacoes.corpo.registros[0].depois).toMatchObject({ formato: 'csv' });
  });

  it('exige a permissão auditoria, e a exportar para exportar', async () => {
    await entrarComo('consulta@exemplo.com.br', ['consultar']);
    expect((await amb.requisitar('/api/auditoria')).status).toBe(403);

    amb.cookies.clear();
    await req('/api/auth/simulado', 'POST', { email: 'admin@exemplo.com.br' });
    await entrarComo('auditor@exemplo.com.br', ['auditoria']);
    expect((await amb.requisitar('/api/auditoria')).status).toBe(200);
    expect((await amb.requisitar('/api/auditoria/exportar')).status).toBe(403);
  });
});

describe('Armazenamento', () => {
  it('mostra o espaço usado por tipo de arquivo e o limite', async () => {
    await amb.env.ARQUIVOS.put('foto/2026-10/a.jpg', 'x'.repeat(100));
    await amb.env.ARQUIVOS.put('comprovante/2026-10/b.pdf', 'x'.repeat(50));
    await amb.env.ARQUIVOS.put('qualquer/c.bin', 'x'.repeat(10));
    const { status, corpo } = await req('/api/armazenamento');
    expect(status).toBe(200);
    expect(corpo).toMatchObject({
      usadoBytes: 160,
      objetos: 3,
      parcial: false,
      limiteBytes: 10_000_000_000,
      aviso: false,
      retencaoFotos: { quantidade: 12, unidade: 'meses' },
    });
    expect(corpo.categorias).toEqual([
      { categoria: 'fotos', nome: 'Fotos', objetos: 1, bytes: 100 },
      { categoria: 'comprovantes', nome: 'Comprovantes de entrega', objetos: 1, bytes: 50 },
      { categoria: 'outros', nome: 'Outros', objetos: 1, bytes: 10 },
    ]);
  });

  it('exige o Painel Admin', async () => {
    await entrarComo('consulta2@exemplo.com.br', ['consultar']);
    expect((await amb.requisitar('/api/armazenamento')).status).toBe(403);
  });
});
