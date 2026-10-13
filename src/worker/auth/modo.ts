/**
 * Como o login funciona neste ambiente:
 * - `google`: login real com Google (precisa de GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET);
 * - `simulado`: escolhe-se o e-mail numa tela, sem Google. Só vale no ambiente de testes
 *   ou no computador local, nunca na produção publicada. No ambiente de testes publicado
 *   exige ainda a chave LOGIN_SIMULADO_CHAVE (sem ela, fica indisponível);
 * - `indisponivel`: nada configurado.
 */
export type ModoLogin = 'google' | 'simulado' | 'indisponivel';

export function modoLogin(
  env: {
    AMBIENTE: string;
    LOGIN_MODO?: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    LOGIN_SIMULADO_CHAVE?: string;
  },
  url: string,
): ModoLogin {
  if (env.LOGIN_MODO === 'google') {
    return env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? 'google' : 'indisponivel';
  }
  if (env.LOGIN_MODO === 'simulado') {
    if (ehLocal(url)) return 'simulado';
    return env.AMBIENTE === 'testes' && env.LOGIN_SIMULADO_CHAVE ? 'simulado' : 'indisponivel';
  }
  return 'indisponivel';
}

/**
 * O login simulado publicado (ambiente de testes) pede a chave: sem ela, quem achasse o
 * endereço entraria com qualquer e-mail cadastrado, inclusive o do administrador.
 */
export function exigeChaveSimulado(url: string): boolean {
  return !ehLocal(url);
}

/** Confere a chave do login simulado sem revelar, pelo tempo de resposta, quanto acertou. */
export async function chaveSimuladoConfere(informada: string, esperada: string) {
  const [a, b] = await Promise.all(
    [informada, esperada].map(async (texto) => {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
      return new Uint8Array(digest);
    }),
  );
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a[i] ^ b[i];
  return diferenca === 0;
}

function ehLocal(url: string) {
  const { hostname } = new URL(url);
  return hostname === 'localhost' || hostname === '127.0.0.1';
}
