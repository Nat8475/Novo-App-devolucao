import { describe, expect, it } from 'vitest';
import { clienteMeuDanfeReal } from './meu-danfe';

const CHAVE = '42260979379491002399550010030000011100000014';
const XML = '<?xml version="1.0"?><nfeProc><NFe/></nfeProc>';

/** fetch de mentira: guarda a última requisição e responde o que for pedido. */
function fetchFalso(resposta: Response | Error) {
  const chamadas: { url: string; metodo: string; apiKey: string | null }[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    chamadas.push({
      url,
      metodo: init?.method ?? 'GET',
      apiKey: new Headers(init?.headers).get('Api-Key'),
    });
    if (resposta instanceof Error) throw resposta;
    return resposta;
  }) as typeof fetch;
  return { fetcher, chamadas };
}

describe('cliente real do Meu DANFE', () => {
  it('obtém o XML puro, mandando a chave da API', async () => {
    const { fetcher, chamadas } = fetchFalso(new Response(XML));
    const r = await clienteMeuDanfeReal('segredo', fetcher).obterXml(CHAVE);
    expect(r).toEqual({ tipo: 'xml', xml: XML });
    expect(chamadas).toEqual([
      {
        url: `https://api.meudanfe.com.br/v2/fd/get/xml/${CHAVE}`,
        metodo: 'GET',
        apiKey: 'segredo',
      },
    ]);
  });

  it('aceita o XML dentro de JSON, puro ou em base64', async () => {
    const emJson = fetchFalso(new Response(JSON.stringify({ xml: XML })));
    expect(await clienteMeuDanfeReal('k', emJson.fetcher).obterXml(CHAVE)).toEqual({
      tipo: 'xml',
      xml: XML,
    });
    const emBase64 = fetchFalso(new Response(JSON.stringify({ data: btoa(XML) })));
    expect(await clienteMeuDanfeReal('k', emBase64.fetcher).obterXml(CHAVE)).toEqual({
      tipo: 'xml',
      xml: XML,
    });
  });

  it.each([
    [404, { tipo: 'nao-esta-na-conta' }],
    [401, { tipo: 'falha', falha: 'chave-api' }],
    [403, { tipo: 'falha', falha: 'chave-api' }],
    [402, { tipo: 'falha', falha: 'sem-saldo' }],
    [429, { tipo: 'falha', falha: 'limite' }],
    [500, { tipo: 'falha', falha: 'indisponivel' }],
  ])('status %i ao obter o XML', async (status, esperado) => {
    const { fetcher } = fetchFalso(new Response('', { status }));
    expect(await clienteMeuDanfeReal('k', fetcher).obterXml(CHAVE)).toEqual(esperado);
  });

  it('sem rede, ou com resposta sem XML, fica indisponível', async () => {
    const semRede = fetchFalso(new Error('rede'));
    expect(await clienteMeuDanfeReal('k', semRede.fetcher).obterXml(CHAVE)).toEqual({
      tipo: 'falha',
      falha: 'indisponivel',
    });
    const vazio = fetchFalso(new Response('{}'));
    expect(await clienteMeuDanfeReal('k', vazio.fetcher).obterXml(CHAVE)).toEqual({
      tipo: 'falha',
      falha: 'indisponivel',
    });
  });

  it('busca na SEFAZ com PUT e lê o andamento', async () => {
    const { fetcher, chamadas } = fetchFalso(new Response(JSON.stringify({ status: 'searching' })));
    expect(await clienteMeuDanfeReal('k', fetcher).buscarNaSefaz(CHAVE)).toEqual({
      tipo: 'andamento',
      andamento: 'SEARCHING',
    });
    expect(chamadas[0]).toMatchObject({
      url: `https://api.meudanfe.com.br/v2/fd/add/${CHAVE}`,
      metodo: 'PUT',
    });

    const semSaldo = fetchFalso(new Response('', { status: 402 }));
    expect(await clienteMeuDanfeReal('k', semSaldo.fetcher).buscarNaSefaz(CHAVE)).toEqual({
      tipo: 'falha',
      falha: 'sem-saldo',
    });
  });
});
