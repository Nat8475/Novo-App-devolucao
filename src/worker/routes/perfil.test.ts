import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;

/** PNG de 1×1 pixel. */
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);

function enviarAssinatura(arquivo: File) {
  const form = new FormData();
  form.set('arquivo', arquivo);
  return amb.requisitar('/api/perfil/assinatura', { method: 'PUT', body: form });
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await amb.requisitar('/api/auth/simulado', {
    method: 'POST',
    json: { email: 'admin@exemplo.com.br' },
  });
});

afterEach(() => amb.encerrar());

describe('perfil: assinatura dos e-mails', () => {
  it('envia, mostra e remove a assinatura', async () => {
    const envio = await enviarAssinatura(new File([PNG], 'assinatura.png', { type: 'image/png' }));
    expect(envio.status).toBe(200);

    const sessao = (await (await amb.requisitar('/api/auth/sessao')).json()) as {
      usuario: { id: number; temAssinatura: boolean };
    };
    expect(sessao.usuario.temAssinatura).toBe(true);

    const imagem = await amb.requisitar(`/api/perfil/assinatura/${sessao.usuario.id}`);
    expect(imagem.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await imagem.arrayBuffer())).toEqual(PNG);

    expect((await amb.requisitar('/api/perfil/assinatura', { method: 'DELETE' })).status).toBe(200);
    expect((await amb.requisitar(`/api/perfil/assinatura/${sessao.usuario.id}`)).status).toBe(404);
  });

  it('recusa arquivo que não é PNG ou JPG, ou maior que 300 KB', async () => {
    const pdf = await enviarAssinatura(new File(['%PDF'], 'a.pdf', { type: 'application/pdf' }));
    expect(pdf.status).toBe(422);
    const grande = await enviarAssinatura(
      new File([new Uint8Array(301 * 1024)], 'a.png', { type: 'image/png' }),
    );
    expect(grande.status).toBe(422);
  });
});

describe('perfil: preferências, padrões e travas do Admin', () => {
  type Sessao = { usuario: { preferencias: Record<string, unknown> } };
  const sessao = async () =>
    ((await (await amb.requisitar('/api/auth/sessao')).json()) as Sessao).usuario.preferencias;
  const mudar = (json: unknown) =>
    amb.requisitar('/api/perfil/preferencias', { method: 'PATCH', json });

  it('muda só a opção enviada e volta ao padrão com null', async () => {
    expect((await mudar({ posicaoMenu: 'topo' })).status).toBe(200);
    expect((await mudar({ tema: 'escuro' })).status).toBe(200);
    expect(await sessao()).toMatchObject({ posicaoMenu: 'topo', tema: 'escuro' });
    expect((await mudar({ tema: null })).status).toBe(200);
    expect(await sessao()).toMatchObject({ posicaoMenu: 'topo', tema: 'claro' });
  });

  it('recusa atalho em conflito', async () => {
    const resposta = await mudar({ atalhos: { conferencia: 'Alt+L' } });
    expect(resposta.status).toBe(422);
    expect(((await resposta.json()) as { erro: string }).erro).toMatch(/Novo lançamento/);
    expect((await mudar({ atalhos: { conferencia: 'Alt+Q' } })).status).toBe(200);
    expect(await sessao()).toMatchObject({ atalhos: { conferencia: 'Alt+Q' } });
  });

  it('aplica o padrão do Admin e não deixa mudar a opção travada', async () => {
    const config = await amb.requisitar('/api/configuracoes/padroesUsuarios', {
      method: 'PUT',
      json: {
        valores: { densidade: 'compacta', animacoes: 'reduzidas' },
        travadas: ['animacoes'],
      },
    });
    expect(config.status).toBe(200);

    expect(await sessao()).toMatchObject({ densidade: 'compacta', animacoes: 'reduzidas' });
    const padroes = (await (await amb.requisitar('/api/perfil/padroes')).json()) as {
      travadas: string[];
      padroes: Record<string, unknown>;
    };
    expect(padroes.travadas).toEqual(['animacoes']);
    expect(padroes.padroes).toMatchObject({ densidade: 'compacta', tema: 'claro' });

    expect((await mudar({ animacoes: 'ligadas' })).status).toBe(403);
    // A não travada a pessoa muda.
    expect((await mudar({ densidade: 'confortavel' })).status).toBe(200);
    expect(await sessao()).toMatchObject({ densidade: 'confortavel', animacoes: 'reduzidas' });
  });
});

describe('perfil: sessões abertas', () => {
  it('lista as sessões e encerra a de outro aparelho', async () => {
    const outroAparelho = new Map(amb.cookies);
    amb.cookies.clear();
    await amb.requisitar('/api/auth/simulado', {
      method: 'POST',
      json: { email: 'admin@exemplo.com.br' },
    });
    type Sessao = { id: string; atual: boolean };
    const listar = async () =>
      ((await (await amb.requisitar('/api/perfil/sessoes')).json()) as { sessoes: Sessao[] })
        .sessoes;
    const sessoes = await listar();
    expect(sessoes).toHaveLength(2);
    expect(sessoes.filter((s) => s.atual)).toHaveLength(1);

    const outra = sessoes.find((s) => !s.atual)!;
    const r = await amb.requisitar(`/api/perfil/sessoes/${outra.id}`, { method: 'DELETE' });
    expect(r.status).toBe(200);
    expect(await listar()).toEqual([expect.objectContaining({ atual: true })]);
    expect(
      (await amb.requisitar(`/api/perfil/sessoes/${outra.id}`, { method: 'DELETE' })).status,
    ).toBe(404);

    // O outro aparelho saiu do sistema.
    amb.cookies.clear();
    for (const [k, v] of outroAparelho) amb.cookies.set(k, v);
    expect((await amb.requisitar('/api/auth/sessao')).status).toBe(401);
  });
});
