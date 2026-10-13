import type { Context } from 'hono';

/**
 * Nome do cookie neste endereço. Em HTTPS leva o prefixo `__Host-`: o navegador só o aceita
 * seguro, no caminho `/` e sem domínio, então um subdomínio não consegue plantar nem
 * sobrescrever a sessão. No computador local (HTTP) fica sem prefixo.
 */
export function nomeCookie(c: Context, nome: string) {
  return ehHttps(c) ? `__Host-${nome}` : nome;
}

/** Opções comuns dos cookies do sistema: só o servidor lê, e só neste endereço. */
export function opcoesCookie(c: Context) {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax' as const,
    secure: ehHttps(c),
  };
}

function ehHttps(c: Context) {
  return new URL(c.req.url).protocol === 'https:';
}
