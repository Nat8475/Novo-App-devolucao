import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

const CHAVE_FALTA = '42260979379491002399550010030000011100000014';
const CHAVE_AVARIA = '42260979379491002399550010030000021100000020';

async function post(caminho: string, json: object) {
  const r = await amb.requisitar(caminho, { method: 'POST', json });
  return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
}

async function enviar(categoria: string, tipo = 'image/jpeg', nome = 'foto.jpg', bytes = 2000) {
  const form = new FormData();
  form.set('categoria', categoria);
  form.set('arquivo', new File([new Uint8Array(bytes).fill(7)], nome, { type: tipo }));
  const r = await amb.requisitar('/api/arquivos', { method: 'POST', body: form });
  return { status: r.status, corpo: (await r.json()) as { id?: number; erro?: string } };
}

async function entrarComo(email: string, permissoes: string[]) {
  const cargo = await post('/api/cargos', { nome: `Cargo ${email}`, permissoes });
  await post('/api/usuarios', { email, cargoId: cargo.corpo.id });
  amb.cookies.clear();
  await post('/api/auth/simulado', { email });
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await post('/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(() => amb.encerrar());

describe('arquivos', () => {
  it('envia, baixa e apaga a foto antes do lançamento', async () => {
    const { status, corpo } = await enviar('foto');
    expect(status).toBe(201);

    const baixado = await amb.requisitar(`/api/arquivos/${corpo.id}`);
    expect(baixado.status).toBe(200);
    expect(baixado.headers.get('content-type')).toBe('image/jpeg');
    // A foto pode ficar no cache do navegador e abrir no visualizador (sem a CSP da API).
    expect(baixado.headers.get('cache-control')).toBe('private, max-age=3600');
    expect(baixado.headers.get('content-security-policy')).toBeNull();
    expect(baixado.headers.get('x-content-type-options')).toBe('nosniff');
    expect((await baixado.arrayBuffer()).byteLength).toBe(2000);

    const apagar = await amb.requisitar(`/api/arquivos/${corpo.id}`, { method: 'DELETE' });
    expect(apagar.status).toBe(200);
    expect((await amb.requisitar(`/api/arquivos/${corpo.id}`)).status).toBe(404);
  });

  it('confere tipo e tamanho', async () => {
    expect((await enviar('foto', 'image/png', 'foto.png')).status).toBe(422);
    expect((await enviar('foto', 'image/jpeg', 'foto.jpg', 3 * 1024 * 1024)).status).toBe(422);
    expect((await enviar('comunicado', 'application/pdf', 'comunicado.pdf')).status).toBe(201);
    expect((await enviar('outro')).status).toBe(400);
  });

  it('fotos e comunicado vão para a nota no lançamento', async () => {
    const foto1 = (await enviar('foto')).corpo.id!;
    const foto2 = (await enviar('foto')).corpo.id!;
    const comunicado = (await enviar('comunicado', 'application/pdf', 'comunicado.pdf')).corpo.id!;
    await post('/api/leitura/chave', { chave: CHAVE_FALTA });
    await post('/api/leitura/chave', { chave: CHAVE_AVARIA });

    // Foto no lugar do comunicado não vale.
    const trocado = await post('/api/lancamentos', {
      notas: [{ chave: CHAVE_AVARIA, comunicados: [foto1] }],
    });
    expect(trocado.status).toBe(422);

    const { status, corpo } = await post('/api/lancamentos', {
      notas: [
        { chave: CHAVE_FALTA },
        { chave: CHAVE_AVARIA, fotos: [foto1, foto2], comunicados: [comunicado] },
      ],
    });
    expect(status).toBe(201);
    expect(corpo.notas).toMatchObject([{ fotos: 0 }, { fotos: 2 }]);

    const { results } = await amb.db
      .prepare(
        'select a.categoria, n.chave from arquivos a join notas n on n.id = a.nota_id order by a.id',
      )
      .all();
    expect(results).toEqual([
      { categoria: 'foto', chave: CHAVE_AVARIA },
      { categoria: 'foto', chave: CHAVE_AVARIA },
      { categoria: 'comunicado', chave: CHAVE_AVARIA },
    ]);

    // Lançada, a foto não pode mais ser apagada por aqui.
    expect((await amb.requisitar(`/api/arquivos/${foto1}`, { method: 'DELETE' })).status).toBe(404);

    // Quem consulta passa a ver a foto da nota.
    await entrarComo('leitor@exemplo.com', ['consultar']);
    expect((await amb.requisitar(`/api/arquivos/${foto1}`)).status).toBe(200);
  });

  it('foto ainda não lançada é só de quem enviou', async () => {
    const foto = (await enviar('foto')).corpo.id!;
    await entrarComo('outro@exemplo.com', ['lancarNfd', 'consultar']);
    expect((await amb.requisitar(`/api/arquivos/${foto}`)).status).toBe(404);
    expect((await amb.requisitar(`/api/arquivos/${foto}`, { method: 'DELETE' })).status).toBe(404);

    await post('/api/leitura/chave', { chave: CHAVE_AVARIA });
    const { status, corpo } = await post('/api/lancamentos', {
      notas: [{ chave: CHAVE_AVARIA, fotos: [foto] }],
    });
    expect(status).toBe(422);
    expect(corpo.erro).toMatch(/não foi encontrad/);
  });
});
