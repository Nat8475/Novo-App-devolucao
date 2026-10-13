/**
 * Issues do GitHub para o registro de erros (requisitos §19.6).
 *
 * Com os segredos `ERROS_GITHUB_TOKEN` (token com permissão de escrever issues no repositório)
 * e `ERROS_GITHUB_REPOSITORIO` (`dono/repositorio`), o erro vira uma issue; o mesmo erro de
 * novo (mesma impressão digital, issue ainda aberta) vira um comentário nela. Sem eles, ou no
 * computador local, o modo simulado só escreve no log do Worker.
 */

const API = 'https://api.github.com';

/** Etiqueta das issues abertas pelo sistema (o GitHub cria a etiqueta na primeira vez). */
export const ETIQUETA_ERRO = 'erro-automatico';

export type RelatoGithub = {
  /** Impressão digital: vai no título entre colchetes para achar a issue depois. */
  impressao: string;
  titulo: string;
  /** Texto da issue nova. */
  corpo: string;
  /** Texto do comentário quando a issue já existe. */
  ocorrencia: string;
};

export type ResultadoGithub =
  | { tipo: 'issue-criada'; numero: number }
  | { tipo: 'comentario'; numero: number }
  | { tipo: 'simulado' }
  | { tipo: 'falha'; mensagem: string };

export type ClienteGithub = {
  modo: 'github' | 'simulado';
  relatar: (relato: RelatoGithub) => Promise<ResultadoGithub>;
};

export function clienteGithubReal(
  token: string,
  repositorio: string,
  fetcher: typeof fetch = fetch,
): ClienteGithub {
  async function chamar(caminho: string, init: RequestInit = {}) {
    const resposta = await fetcher(`${API}/repos/${repositorio}${caminho}`, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'rms-transben',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    if (!resposta.ok) {
      throw new Error(`GitHub respondeu ${resposta.status} em ${caminho}`);
    }
    return resposta.json() as Promise<unknown>;
  }

  return {
    modo: 'github',
    async relatar(relato) {
      try {
        // A issue aberta do mesmo erro, entre as mais recentes com a etiqueta.
        const abertas = (await chamar(
          `/issues?state=open&labels=${ETIQUETA_ERRO}&per_page=100&sort=created&direction=desc`,
        )) as { number: number; title: string; pull_request?: unknown }[];
        const existente = abertas.find(
          (issue) => !issue.pull_request && issue.title.includes(`[${relato.impressao}]`),
        );
        if (existente) {
          await chamar(`/issues/${existente.number}/comments`, {
            method: 'POST',
            body: JSON.stringify({ body: relato.ocorrencia }),
          });
          return { tipo: 'comentario', numero: existente.number };
        }
        const criada = (await chamar('/issues', {
          method: 'POST',
          body: JSON.stringify({
            title: relato.titulo,
            body: relato.corpo,
            labels: [ETIQUETA_ERRO],
          }),
        })) as { number: number };
        return { tipo: 'issue-criada', numero: criada.number };
      } catch (erro) {
        return { tipo: 'falha', mensagem: erro instanceof Error ? erro.message : String(erro) };
      }
    },
  };
}

/** `dono/repositorio`, como no endereço do GitHub. */
export function repositorioGithubValido(valor: string): boolean {
  return /^[\w.-]+\/[\w.-]+$/.test(valor.trim());
}

const simulado: ClienteGithub = {
  modo: 'simulado',
  relatar: async () => ({ tipo: 'simulado' }),
};

/**
 * Escolhe o cliente: o GitHub de verdade com os dois segredos, fora do computador local
 * (o banco local é de teste e os erros dele não interessam ao responsável pelo sistema).
 */
export function prepararGithub(
  env: { ERROS_GITHUB_TOKEN?: string; ERROS_GITHUB_REPOSITORIO?: string },
  /** Endereço do pedido que falhou; `null` na tarefa agendada (sem pedido). */
  url: string | null,
  fetcher: typeof fetch = fetch,
): ClienteGithub {
  const hostname = url ? new URL(url).hostname : '';
  const local = hostname === 'localhost' || hostname === '127.0.0.1';
  const repositorio = env.ERROS_GITHUB_REPOSITORIO?.trim();
  if (local || !env.ERROS_GITHUB_TOKEN || !repositorio || !repositorioGithubValido(repositorio)) {
    return simulado;
  }
  return clienteGithubReal(env.ERROS_GITHUB_TOKEN, repositorio, fetcher);
}
