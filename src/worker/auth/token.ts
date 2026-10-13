/** Token aleatório da sessão (256 bits), em base64url. Só o navegador guarda o token. */
export function gerarToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return paraBase64Url(bytes);
}

/** Hash SHA-256 (hex) do token: é o que vai para o banco. */
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Desafio PKCE (S256) a partir do verificador. */
export async function desafioPkce(verificador: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador));
  return paraBase64Url(new Uint8Array(digest));
}

function paraBase64Url(bytes: Uint8Array): string {
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
