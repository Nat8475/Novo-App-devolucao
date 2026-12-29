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
async function chaveSimuladoConfere(informada: string, esperada: string) {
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

/** Conta usada nas apresentações: a única em que a LOGIN_VISITANTE_CHAVE entra. */
export const EMAIL_VISITANTE = 'visitante@demonstracao.example';

/**
 * Confere a chave do login simulado publicado. A LOGIN_SIMULADO_CHAVE entra em qualquer conta
 * cadastrada; a LOGIN_VISITANTE_CHAVE pode ser passada a pessoas de fora, porque só entra na
 * conta do visitante.
 */
export async function podeEntrarSimulado(
  env: { LOGIN_SIMULADO_CHAVE?: string; LOGIN_VISITANTE_CHAVE?: string },
  email: string,
  chave: string,
) {
  if (env.LOGIN_SIMULADO_CHAVE && (await chaveSimuladoConfere(chave, env.LOGIN_SIMULADO_CHAVE))) {
    return true;
  }
  return (
    ehVisitante(email) &&
    Boolean(env.LOGIN_VISITANTE_CHAVE) &&
    (await chaveSimuladoConfere(chave, env.LOGIN_VISITANTE_CHAVE!))
  );
}

export function ehVisitante(email: string) {
  return email.trim().toLowerCase() === EMAIL_VISITANTE;
}

function ehLocal(url: string) {
  const { hostname } = new URL(url);
  return hostname === 'localhost' || hostname === '127.0.0.1';
}
