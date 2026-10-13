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
