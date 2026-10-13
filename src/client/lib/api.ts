import { hc } from 'hono/client';
import type { AppType } from '@/worker/app';

/** Cliente da API com tipos vindos das rotas do Worker. Ex.: `api.saude.$get()`. */
export const api = hc<AppType>('/').api;

/** Erro de uma chamada à API, com a mensagem pronta para mostrar na tela. */
export class ErroApi extends Error {
  constructor(
    mensagem: string,
    readonly status: number,
    /** Demais campos da resposta de erro (ex.: `id` do cadastro já existente). */
    readonly dados: Record<string, unknown> = {},
  ) {
    super(mensagem);
  }
}

/**
 * Lê a resposta da API: devolve o corpo quando deu certo, ou lança `ErroApi` com a
 * mensagem do servidor (`{ erro }`).
 */
export async function lerResposta<
  R extends { ok: boolean; status: number; json(): Promise<unknown> },
>(resposta: R): Promise<Exclude<Awaited<ReturnType<R['json']>>, { erro: string }>> {
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const corpo = (dados ?? {}) as { erro?: string } & Record<string, unknown>;
    throw new ErroApi(
      corpo.erro ??
        'Não foi possível concluir. Tente de novo; se continuar, avise o administrador.',
      resposta.status,
      corpo,
    );
  }
  return dados as Exclude<Awaited<ReturnType<R['json']>>, { erro: string }>;
}
