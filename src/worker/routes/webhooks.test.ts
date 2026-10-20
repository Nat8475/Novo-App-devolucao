import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assinar } from '@/shared/webhooks';
import { criarDb } from '../db/cliente';
import { apagarEntregasVencidas, emitirWebhook, processarFilaWebhooks } from '../services/webhooks';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;
type Corpo = { id: number; webhooks: unknown[]; entrega: unknown; entregas: unknown[] };
type Linha = { id: number; proxima_tentativa_em: number | null };

async function req(metodo: string, caminho: string, json?: object) {
  const r = await amb.requisitar(caminho, { method: metodo, json });
  return { status: r.status, corpo: (await r.json()) as Corpo };
}

const SEGREDO = 'segredo-de-teste-123456';
const novo = {
  nome: 'n8n · financeiro',
  url: 'https://n8n.exemplo.com.br/webhook/rms',
  ligado: true,
  eventos: ['nfd.lancada', 'entrega.registrada'],
  segredo: SEGREDO,
};

/** Destino simulado: guarda o que recebeu e responde com o status pedido. */
function destino(status = 200) {
  const recebidas: { url: string; corpo: string; cabecalhos: Headers }[] = [];
  const enviar = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    recebidas.push({
      url: String(url),
      corpo: String(init?.body),
      cabecalhos: new Headers(init?.headers),
    });
    return new Response('ok', { status });
  });
  return { recebidas, enviar: enviar as unknown as typeof fetch };
}

beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await req('POST', '/api/auth/simulado', { email: 'admin@exemplo.com.br', nome: 'Ana Souza' });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await amb.encerrar();
});

describe('webhooks', () => {
  it('cadastra com chave cifrada, mostra só os 4 últimos, altera e exclui', async () => {
    const criado = await req('POST', '/api/webhooks', novo);
    expect(criado.status).toBe(201);
    const lista = await req('GET', '/api/webhooks');
    expect(lista.corpo.webhooks).toEqual([
      {
        id: criado.corpo.id,
        nome: novo.nome,
        url: novo.url,
        ligado: true,
        eventos: novo.eventos,
        segredoUltimos4: '3456',
      },
    ]);
    const guardado = await amb.db
      .prepare('select segredo_cifrado from webhooks')
      .first<string>('segredo_cifrado');
    expect(guardado).not.toContain(SEGREDO);

    const { segredo: _, ...semSegredo } = novo;
    expect(
      (await req('PUT', `/api/webhooks/${criado.corpo.id}`, { ...semSegredo, ligado: false }))
        .status,
    ).toBe(200);
    expect((await req('GET', '/api/webhooks')).corpo.webhooks[0]).toMatchObject({
      ligado: false,
      segredoUltimos4: '3456',
    });
    expect((await req('DELETE', `/api/webhooks/${criado.corpo.id}`)).status).toBe(200);
    expect((await req('GET', '/api/webhooks')).corpo.webhooks).toEqual([]);
  });

  it('só aceita https e exige chave e evento', async () => {
    expect(
      (await req('POST', '/api/webhooks', { ...novo, url: 'http://n8n.exemplo.com.br' })).corpo,
    ).toEqual({ erro: 'Use um endereço que comece com https://.' });
    expect((await req('POST', '/api/webhooks', { ...novo, eventos: [] })).status).toBe(400);
    expect((await req('POST', '/api/webhooks', { ...novo, segredo: undefined })).status).toBe(400);
  });

  it('envia o teste assinado na hora e guarda no histórico', async () => {
    const { recebidas, enviar } = destino();
    vi.stubGlobal('fetch', enviar);
    const { corpo } = await req('POST', '/api/webhooks', novo);
    const teste = await req('POST', `/api/webhooks/${corpo.id}/teste`);
    expect(teste.corpo.entrega).toMatchObject({
      evento: 'teste',
      situacao: 'entregue',
      statusHttp: 200,
      tentativas: 1,
    });
    expect(recebidas).toHaveLength(1);
    const mensagem = JSON.parse(recebidas[0].corpo);
    expect(mensagem).toMatchObject({ versao: 1, evento: 'teste', por: 'Ana Souza' });
    expect(mensagem.id).toMatch(/^evt_/);
    expect(recebidas[0].cabecalhos.get('X-RMS-Assinatura')).toBe(
      `sha256=${await assinar(recebidas[0].corpo, SEGREDO)}`,
    );
    const historico = await req('GET', `/api/webhooks/${corpo.id}/entregas`);
    expect(historico.corpo.entregas).toHaveLength(1);
  });

  it('enfileira o evento só para quem assina, tenta de novo e reenvia', async () => {
    await req('POST', '/api/webhooks', novo);
    await req('POST', '/api/webhooks', { ...novo, nome: 'Outro', eventos: ['venda.registrada'] });
    await req('POST', '/api/webhooks', { ...novo, nome: 'Desligado', ligado: false });
    const db = criarDb(amb.db);
    await emitirWebhook(db, { nome: 'Ana Souza' }, [
      { evento: 'nfd.lancada', dados: { nfd: '3191402' } },
    ]);
    const fila = await amb.db.prepare('select * from webhooks_entregas').all();
    expect(fila.results).toHaveLength(1);

    // Destino fora do ar: volta para a fila com a próxima tentativa em 1 min.
    const agora = Date.now() + 1000;
    const fora = destino(503);
    expect(await processarFilaWebhooks(db, amb.env.CHAVE_CRIPTOGRAFIA, agora, fora.enviar)).toEqual(
      { tentadas: 1 },
    );
    let linha = (await amb.db.prepare('select * from webhooks_entregas').first<Linha>())!;
    expect(linha).toMatchObject({ situacao: 'pendente', tentativas: 1, status_http: 503 });
    expect(linha.proxima_tentativa_em).toBe(agora + 60_000);
    // Antes da hora, nada sai.
    expect(await processarFilaWebhooks(db, amb.env.CHAVE_CRIPTOGRAFIA, agora, fora.enviar)).toEqual(
      { tentadas: 0 },
    );
    // Esgota as tentativas (1 + 4) e marca "falhou".
    let momento = agora;
    for (let i = 0; i < 4; i++) {
      momento += 7 * 3_600_000;
      await processarFilaWebhooks(db, amb.env.CHAVE_CRIPTOGRAFIA, momento, fora.enviar);
    }
    linha = (await amb.db.prepare('select * from webhooks_entregas').first<Linha>())!;
    expect(linha).toMatchObject({ situacao: 'falhou', tentativas: 5, proxima_tentativa_em: null });

    // Reenvio manual pela tela: envia na hora.
    vi.stubGlobal('fetch', destino(200).enviar);
    const reenvio = await req('POST', `/api/webhooks/entregas/${linha.id}/reenviar`);
    expect(reenvio.corpo.entrega).toMatchObject({ situacao: 'entregue', tentativas: 6 });
    expect((await req('POST', `/api/webhooks/entregas/${linha.id}/reenviar`)).status).toBe(409);
  });

  it('a limpeza apaga o histórico mais antigo que o prazo', async () => {
    const { corpo } = await req('POST', '/api/webhooks', novo);
    vi.stubGlobal('fetch', destino().enviar);
    await req('POST', `/api/webhooks/${corpo.id}/teste`);
    const db = criarDb(amb.db);
    expect(await apagarEntregasVencidas(db)).toEqual({ apagadas: 0 });
    expect(await apagarEntregasVencidas(db, Date.now() + 91 * 86_400_000)).toEqual({
      apagadas: 1,
    });
  });

  it('a ação de origem grava a entrega com a mensagem do evento', async () => {
    await req('POST', '/api/webhooks', { ...novo, eventos: ['fornecedor.criado'] });
    const criado = await req('POST', '/api/fornecedores', {
      cnpj: '11.222.333/0001-81',
      razaoSocial: 'Têxtil Vale Azul Ltda',
    });
    const linha = await amb.db
      .prepare('select evento, mensagem from webhooks_entregas')
      .first<{ evento: string; mensagem: string }>();
    expect(linha?.evento).toBe('fornecedor.criado');
    expect(JSON.parse(linha!.mensagem)).toMatchObject({
      versao: 1,
      evento: 'fornecedor.criado',
      por: 'Ana Souza',
      dados: { id: criado.corpo.id, cnpj: '11222333000181', origem: 'manual' },
    });
    expect(JSON.parse(linha!.mensagem).quando).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d-03:00$/);
  });
});
