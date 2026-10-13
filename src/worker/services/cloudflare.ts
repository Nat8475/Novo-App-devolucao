import type { CredencialCloudflare, UsoCloudflare } from '@/shared/cloudflare';

const URL_GRAPHQL = 'https://api.cloudflare.com/client/v4/graphql';

/**
 * A Cloudflare só informa o nome do Worker em janelas de até 7 dias (em períodos maiores
 * devolve `__unknown__`): o total do mês vem sem nome e a divisão por Worker, dos últimos 7 dias.
 */
const SEMANA = 7 * 86_400_000;

export class ErroCloudflare extends Error {}

type Busca = typeof fetch;

const CONSULTA = `
query Uso($conta: String!, $inicio: Time!, $semana: Time!, $fim: Time!, $diaInicio: Date!, $diaFim: Date!) {
  viewer {
    accounts(filter: { accountTag: $conta }) {
      totalMes: workersInvocationsAdaptive(
        limit: 1
        filter: { datetime_geq: $inicio, datetime_leq: $fim }
      ) {
        sum { requests errors }
      }
      workers: workersInvocationsAdaptive(
        limit: 100
        filter: { datetime_geq: $semana, datetime_leq: $fim }
      ) {
        sum { requests errors }
        dimensions { scriptName }
      }
      banco: d1AnalyticsAdaptiveGroups(
        limit: 1
        filter: { date_geq: $diaInicio, date_leq: $diaFim }
      ) {
        sum { readQueries writeQueries rowsRead rowsWritten }
      }
      operacoes: r2OperationsAdaptiveGroups(
        limit: 1
        filter: { datetime_geq: $inicio, datetime_leq: $fim }
      ) {
        sum { requests }
      }
      armazenamento: r2StorageAdaptiveGroups(
        limit: 100
        filter: { datetime_geq: $inicio, datetime_leq: $fim }
        orderBy: [datetime_DESC]
      ) {
        dimensions { datetime bucketName }
        max { objectCount payloadSize metadataSize }
      }
    }
  }
}`;

type Resposta = {
  data?: {
    viewer?: {
      accounts?: {
        totalMes: { sum: { requests: number; errors: number } }[];
        workers: {
          sum: { requests: number; errors: number };
          dimensions: { scriptName: string };
        }[];
        banco: {
          sum: { readQueries: number; writeQueries: number; rowsRead: number; rowsWritten: number };
        }[];
        operacoes: { sum: { requests: number } }[];
        armazenamento: {
          dimensions: { datetime: string; bucketName: string };
          max: { objectCount: number; payloadSize: number; metadataSize: number };
        }[];
      }[];
    };
  };
  errors?: { message: string }[];
};

const diaIso = (momento: number) => new Date(momento).toISOString().slice(0, 10);

/**
 * Lê o uso da conta (Workers, D1 e R2) entre `inicio` e `fim` pela API GraphQL da Cloudflare.
 * Qualquer falha vira um `ErroCloudflare` com mensagem pronta para a tela.
 */
export async function consultarUsoCloudflare(
  { apiToken, accountId }: CredencialCloudflare,
  inicio: number,
  fim: number,
  buscar: Busca = fetch,
): Promise<UsoCloudflare> {
  const inicioDaSemana = Math.max(inicio, fim - SEMANA);
  let resposta: Response;
  try {
    resposta = await buscar(URL_GRAPHQL, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        query: CONSULTA,
        variables: {
          conta: accountId,
          inicio: new Date(inicio).toISOString(),
          semana: new Date(inicioDaSemana).toISOString(),
          fim: new Date(fim).toISOString(),
          diaInicio: diaIso(inicio),
          diaFim: diaIso(fim),
        },
      }),
    });
  } catch {
    throw new ErroCloudflare(
      'Não foi possível falar com a Cloudflare. Tente de novo em instantes.',
    );
  }
  if (resposta.status === 401 || resposta.status === 403) {
    throw new ErroCloudflare(
      'A Cloudflare recusou o token. Confira se ele tem a permissão "Account Analytics: Read" e se o ID da conta está certo.',
    );
  }
  if (!resposta.ok) {
    throw new ErroCloudflare(`A Cloudflare respondeu com erro ${resposta.status}. Tente de novo.`);
  }
  const corpo = (await resposta.json().catch(() => ({}))) as Resposta;
  const conta = corpo.data?.viewer?.accounts?.[0];
  if (corpo.errors?.length || !conta) {
    throw new ErroCloudflare(
      corpo.errors?.length
        ? `A Cloudflare não devolveu o uso: ${corpo.errors[0].message}`
        : 'A Cloudflare não achou essa conta. Confira o ID da conta e a permissão do token.',
    );
  }
  const banco = conta.banco[0]?.sum;
  // Mais recente de cada bucket (a lista vem da mais nova para a mais antiga).
  const porBucket = new Map<string, (typeof conta.armazenamento)[number]['max']>();
  for (const linha of conta.armazenamento) {
    if (!porBucket.has(linha.dimensions.bucketName)) {
      porBucket.set(linha.dimensions.bucketName, linha.max);
    }
  }
  const armazenados = [...porBucket.values()];
  return {
    inicio,
    fim,
    requisicoes: conta.totalMes[0]?.sum.requests ?? 0,
    erros: conta.totalMes[0]?.sum.errors ?? 0,
    workersDesde: inicioDaSemana,
    workers: juntarWorkers(conta.workers),
    banco: {
      consultasLeitura: banco?.readQueries ?? 0,
      consultasEscrita: banco?.writeQueries ?? 0,
      linhasLidas: banco?.rowsRead ?? 0,
      linhasEscritas: banco?.rowsWritten ?? 0,
    },
    arquivos: {
      operacoes: conta.operacoes[0]?.sum.requests ?? 0,
      objetos: armazenados.reduce((s, b) => s + b.objectCount, 0),
      bytes: armazenados.reduce((s, b) => s + b.payloadSize + b.metadataSize, 0),
    },
  };
}

/** Uso de exemplo, para o computador local e o ambiente de testes (sem token). */
export function usoCloudflareSimulado(inicio: number, fim: number): UsoCloudflare {
  return {
    inicio,
    fim,
    requisicoes: 13770,
    erros: 12,
    workersDesde: fim - SEMANA,
    workers: [
      { nome: 'rms-transben', requisicoes: 12840, erros: 12 },
      { nome: 'rms-transben-testes', requisicoes: 930, erros: 0 },
    ],
    banco: {
      consultasLeitura: 9210,
      consultasEscrita: 1130,
      linhasLidas: 482_300,
      linhasEscritas: 5_940,
    },
    arquivos: { operacoes: 2310, objetos: 418, bytes: 96_400_000 },
  };
}

/** Nome que a Cloudflare usa quando não sabe de qual Worker veio a requisição. */
export const WORKER_NAO_IDENTIFICADO = '__unknown__';

/** Soma as linhas de um mesmo Worker (a Cloudflare pode repartir o mês em várias linhas). */
function juntarWorkers(
  linhas: { sum: { requests: number; errors: number }; dimensions: { scriptName: string } }[],
): UsoCloudflare['workers'] {
  const porNome = new Map<string, { nome: string; requisicoes: number; erros: number }>();
  for (const { sum, dimensions } of linhas) {
    const item = porNome.get(dimensions.scriptName) ?? {
      nome: dimensions.scriptName,
      requisicoes: 0,
      erros: 0,
    };
    item.requisicoes += sum.requests;
    item.erros += sum.errors;
    porNome.set(dimensions.scriptName, item);
  }
  return [...porNome.values()].sort((a, b) => b.requisicoes - a.requisicoes);
}
