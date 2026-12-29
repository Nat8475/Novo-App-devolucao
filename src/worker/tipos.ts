// A referência deixa os tipos do Worker visíveis também para as telas, que importam
// o AppType para o cliente RPC (src/client/lib/api.ts).
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- arquivo gerado, sem export
/// <reference path="./worker-configuration.d.ts" />

import type { UsuarioLogado } from './auth/sessoes';

/**
 * Segredos: ficam fora do wrangler.jsonc (localmente em `.dev.vars`; publicados com
 * `wrangler secret put`). Por isso não aparecem nos tipos gerados.
 */
type Segredos = {
  /** E-mail do primeiro administrador: no primeiro login entra como Admin (requisitos §5.1). */
  ADMIN_INICIAL_EMAIL?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Chave pedida no login simulado do ambiente de testes publicado. */
  LOGIN_SIMULADO_CHAVE?: string;
  /** Entra só na conta do visitante (apresentações; ver podeEntrarSimulado). */
  LOGIN_VISITANTE_CHAVE?: string;
  /**
   * Chave da API do Meu DANFE, se não estiver cadastrada no Painel Admin › Integrações
   * (a do painel tem prioridade).
   */
  MEUDANFE_API_KEY?: string;
  /** Chave (32 bytes em base64) que criptografa as chaves de integração guardadas no banco. */
  CHAVE_CRIPTOGRAFIA?: string;
  /**
   * Registro de erros (requisitos §19.6): token do GitHub com permissão de escrever issues e o
   * repositório (`dono/repositorio`) onde elas abrem. Sem os dois, os erros só vão para o log.
   */
  ERROS_GITHUB_TOKEN?: string;
  ERROS_GITHUB_REPOSITORIO?: string;
};

/** Tipos do app Hono: as bindings vêm do wrangler.jsonc (`npm run cf-typegen`). */
export type AppEnv = {
  Bindings: Env & Segredos;
  Variables: { usuario?: UsuarioLogado };
};
