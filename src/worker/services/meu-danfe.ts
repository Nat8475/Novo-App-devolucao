import xmlAvaria from '../../../test/fixtures/nfe/nfd-avaria.xml?raw';
import { eq } from 'drizzle-orm';
import type { ModoMeuDanfe } from '@/shared/integracoes';
import xmlFalta from '../../../test/fixtures/nfe/nfd-falta.xml?raw';
import { paraBase64 } from '@/shared/emails/mime';
import { decifrar } from '../cripto';
import type { Db } from '../db/cliente';
import { integracoes } from '../db/schema';

/**
 * Adaptador do Meu DANFE, API v2 (requisitos §4). Isola a integração e tem modo de simulação
 * para os testes e o ambiente de testes.
 *
 * - `GET /fd/get/xml/{chave}`: XML de nota que já está na conta (404 se não estiver). Grátis.
 * - `PUT /fd/add/{chave}`: busca na SEFAZ e responde o andamento. R$ 0,03.
 */

export type AndamentoBusca = 'WAITING' | 'SEARCHING' | 'OK' | 'NOT_FOUND' | 'ERROR';

export type FalhaMeuDanfe =
  'chave-api' | 'sem-saldo' | 'indisponivel' | 'limite' | 'nao-configurado';

export type RespostaMeuDanfe =
  | { tipo: 'xml'; xml: string }
  | { tipo: 'nao-esta-na-conta' }
  | { tipo: 'andamento'; andamento: AndamentoBusca }
  | { tipo: 'falha'; falha: FalhaMeuDanfe };

export type RespostaDanfe =
  | { tipo: 'pdf'; base64: string }
  | { tipo: 'nao-esta-na-conta' }
  | { tipo: 'falha'; falha: FalhaMeuDanfe };

export interface ClienteMeuDanfe {
  obterXml(chave: string): Promise<RespostaMeuDanfe>;
  buscarNaSefaz(chave: string): Promise<RespostaMeuDanfe>;
  /**
   * PDF do DANFE de nota que já está na conta (grátis). Não é guardado: é pedido de novo
   * quando preciso (requisitos §4). Ausente no modo simulado (não há PDF de exemplo).
   */
  obterDanfe?(chave: string): Promise<RespostaDanfe>;
  /** Modo simulado: só as notas de exemplo existem (a tela avisa). */
  simulado?: boolean;
}

const URL_BASE = 'https://api.meudanfe.com.br/v2';

/** Cliente real. Respostas lidas com tolerância: XML puro ou JSON com o XML/andamento. */
export function clienteMeuDanfeReal(
  apiKey: string,
  fetcher: typeof fetch = fetch,
): ClienteMeuDanfe {
  async function chamar(metodo: 'GET' | 'PUT', caminho: string) {
    try {
      return await fetcher(`${URL_BASE}${caminho}`, {
        method: metodo,
        headers: { 'Api-Key': apiKey, accept: 'application/json, application/xml, text/xml' },
      });
    } catch {
      return null;
    }
  }

  function falhaPorStatus(resposta: Response | null): RespostaMeuDanfe | null {
    if (!resposta) return { tipo: 'falha', falha: 'indisponivel' };
    if (resposta.status === 401 || resposta.status === 403)
      return { tipo: 'falha', falha: 'chave-api' };
    if (resposta.status === 402) return { tipo: 'falha', falha: 'sem-saldo' };
    if (resposta.status === 429) return { tipo: 'falha', falha: 'limite' };
    if (resposta.status >= 500) return { tipo: 'falha', falha: 'indisponivel' };
    return null;
  }

  return {
    async obterXml(chave) {
      const resposta = await chamar('GET', `/fd/get/xml/${chave}`);
      if (resposta?.status === 404) return { tipo: 'nao-esta-na-conta' };
      const falha = falhaPorStatus(resposta);
      if (falha) return falha;
      const corpo = await resposta!.text();
      const xml = corpo.trimStart().startsWith('<') ? corpo : xmlDoJson(corpo);
      return xml ? { tipo: 'xml', xml } : { tipo: 'falha', falha: 'indisponivel' };
    },

    async obterDanfe(chave) {
      const resposta = await chamar('GET', `/fd/get/da/${chave}`);
      if (resposta?.status === 404) return { tipo: 'nao-esta-na-conta' };
      const falha = falhaPorStatus(resposta);
      if (falha) return falha as RespostaDanfe;
      if (resposta!.headers.get('content-type')?.includes('application/pdf')) {
        const bytes = new Uint8Array(await resposta!.arrayBuffer());
        return { tipo: 'pdf', base64: paraBase64(bytes) };
      }
      const base64 = pdfDoTexto(await resposta!.text());
      return base64 ? { tipo: 'pdf', base64 } : { tipo: 'falha', falha: 'indisponivel' };
    },

    async buscarNaSefaz(chave) {
      const resposta = await chamar('PUT', `/fd/add/${chave}`);
      const falha = falhaPorStatus(resposta);
      if (falha) return falha;
      const andamento = andamentoDoJson(await resposta!.text());
      return andamento
        ? { tipo: 'andamento', andamento }
        : { tipo: 'falha', falha: 'indisponivel' };
    },
  };
}

function xmlDoJson(corpo: string): string | null {
  try {
    const dados = JSON.parse(corpo) as Record<string, unknown>;
    const candidato = [dados.xml, dados.data, dados.conteudo].find(
      (v): v is string => typeof v === 'string' && v.length > 0,
    );
    if (!candidato) return null;
    if (candidato.trimStart().startsWith('<')) return candidato;
    // Pode vir em base64.
    const texto = new TextDecoder().decode(
      Uint8Array.from(atob(candidato), (c) => c.charCodeAt(0)),
    );
    return texto.trimStart().startsWith('<') ? texto : null;
  } catch {
    return null;
  }
}

/** O PDF vem em base64 (começa por `JVBER`, que é `%PDF`): puro ou num campo do JSON. */
function pdfDoTexto(corpo: string): string | null {
  const texto = corpo.trim();
  if (texto.startsWith('JVBER')) return texto;
  try {
    const dados = JSON.parse(texto) as Record<string, unknown>;
    const candidato = Object.values(dados).find(
      (v): v is string => typeof v === 'string' && v.trim().startsWith('JVBER'),
    );
    return candidato?.trim() ?? null;
  } catch {
    return null;
  }
}

function andamentoDoJson(corpo: string): AndamentoBusca | null {
  try {
    const dados = JSON.parse(corpo) as Record<string, unknown>;
    const status = String(dados.status ?? dados.andamento ?? '').toUpperCase();
    return (
      (['WAITING', 'SEARCHING', 'OK', 'NOT_FOUND', 'ERROR'] as const).find((s) => s === status) ??
      null
    );
  } catch {
    return null;
  }
}

/** XMLs de exemplo (anonimizados) que o modo simulado "encontra". */
const NOTAS_SIMULADAS: Record<string, string> = {
  '42260979379491002399550010030000011100000014': xmlFalta,
  '42260979379491002399550010030000021100000020': xmlAvaria,
};

/**
 * Modo simulado: as chaves das notas de exemplo já estão "na conta"; qualquer outra chave
 * válida não é encontrada na SEFAZ. Não chama a internet nem gasta saldo.
 */
export function clienteMeuDanfeSimulado(): ClienteMeuDanfe {
  return {
    simulado: true,
    async obterXml(chave) {
      const xml = NOTAS_SIMULADAS[chave];
      return xml ? { tipo: 'xml', xml } : { tipo: 'nao-esta-na-conta' };
    },
    async buscarNaSefaz() {
      return { tipo: 'andamento', andamento: 'NOT_FOUND' };
    },
  };
}

const naoConfigurado: ClienteMeuDanfe = {
  obterXml: async () => ({ tipo: 'falha', falha: 'nao-configurado' }),
  buscarNaSefaz: async () => ({ tipo: 'falha', falha: 'nao-configurado' }),
};

/** Onde está a chave da API: cadastrada no Painel Admin ou no segredo do servidor. */
export type OrigemChaveMeuDanfe = 'painel' | 'servidor';

/**
 * Escolhe o cliente do Meu DANFE (requisitos §2 e §4):
 * - com a chave cadastrada no Painel Admin › Integrações (ou no segredo `MEUDANFE_API_KEY`),
 *   o Meu DANFE de verdade;
 * - sem chave, o modo simulado, só no ambiente de testes ou no computador local (como o login
 *   simulado); na produção publicada, "não configurado".
 */
export async function prepararMeuDanfe(
  db: Db,
  env: { AMBIENTE: string; MEUDANFE_API_KEY?: string; CHAVE_CRIPTOGRAFIA?: string },
  url: string,
): Promise<{ modo: ModoMeuDanfe; cliente: ClienteMeuDanfe; origem: OrigemChaveMeuDanfe | null }> {
  const guardada = await db
    .select({ valorCifrado: integracoes.valorCifrado })
    .from(integracoes)
    .where(eq(integracoes.servico, 'meu-danfe'))
    .get();
  if (guardada) {
    try {
      const apiKey = await decifrar(guardada.valorCifrado, env.CHAVE_CRIPTOGRAFIA);
      return { modo: 'real', cliente: clienteMeuDanfeReal(apiKey), origem: 'painel' };
    } catch {
      // Chave ilegível (a chave do servidor mudou): a tela de Integrações pede para cadastrar.
      return { modo: 'nao-configurado', cliente: naoConfigurado, origem: 'painel' };
    }
  }
  if (env.MEUDANFE_API_KEY) {
    return {
      modo: 'real',
      cliente: clienteMeuDanfeReal(env.MEUDANFE_API_KEY),
      origem: 'servidor',
    };
  }
  const { hostname } = new URL(url);
  const local = hostname === 'localhost' || hostname === '127.0.0.1';
  return env.AMBIENTE === 'testes' || local
    ? { modo: 'simulado', cliente: clienteMeuDanfeSimulado(), origem: null }
    : { modo: 'nao-configurado', cliente: naoConfigurado, origem: null };
}

/** Chave de exemplo bem formada, para testar a conexão sem custo (GET é grátis). */
const CHAVE_DE_TESTE = '42260979379491002399550010030000011100000014';

/**
 * Testa a chave da API com uma consulta grátis (`GET /fd/get/xml`): 404 ou 200 = a chave
 * funciona; 401/403 = chave inválida ou substituída.
 */
export async function testarChaveMeuDanfe(
  apiKey: string,
): Promise<{ ok: boolean; mensagem: string }> {
  const resposta = await clienteMeuDanfeReal(apiKey).obterXml(CHAVE_DE_TESTE);
  if (resposta.tipo === 'xml' || resposta.tipo === 'nao-esta-na-conta') {
    return { ok: true, mensagem: 'Conexão funcionando: o Meu DANFE aceitou a chave.' };
  }
  if (resposta.tipo === 'falha' && resposta.falha === 'chave-api') {
    return {
      ok: false,
      mensagem:
        'O Meu DANFE recusou a chave (inválida ou substituída). Confira e cadastre de novo.',
    };
  }
  if (resposta.tipo === 'falha' && resposta.falha === 'sem-saldo') {
    return { ok: true, mensagem: 'A chave funciona, mas a conta do Meu DANFE está sem saldo.' };
  }
  return {
    ok: false,
    mensagem: 'O Meu DANFE não respondeu. Tente de novo em instantes.',
  };
}
