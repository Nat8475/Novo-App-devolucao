/**
 * Criptografia das chaves de integração guardadas no banco (requisitos §2): AES-GCM com a
 * chave do servidor `CHAVE_CRIPTOGRAFIA` (32 bytes em base64; localmente no `.dev.vars`,
 * publicada com `wrangler secret put`). Cada valor tem o próprio vetor de inicialização.
 */

export class ErroCriptografia extends Error {}

const paraBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
/** Tira o que o terminal pode ter colado junto da chave (quebra de linha, BOM, caracteres nulos). */
const limparBase64 = (texto: string) => texto.replace(/[^A-Za-z0-9+/=]/g, '');
const deBase64 = (texto: string) =>
  Uint8Array.from(atob(limparBase64(texto)), (c) => c.charCodeAt(0));

/** A chave do servidor é de 32 bytes em base64? (Para a tela mostrar "definido, mas inválido".) */
export function chaveCriptografiaValida(chaveBase64: string | undefined): boolean {
  try {
    return deBase64(chaveBase64 ?? '').length === 32;
  } catch {
    return false;
  }
}

async function importarChave(chaveBase64: string | undefined) {
  let bruta: Uint8Array<ArrayBuffer>;
  try {
    bruta = deBase64(chaveBase64 ?? '');
  } catch {
    bruta = new Uint8Array();
  }
  if (bruta.length !== 32) {
    if (chaveBase64) {
      throw new ErroCriptografia(
        'A chave de criptografia do servidor (CHAVE_CRIPTOGRAFIA) está definida, mas não tem 32 bytes em base64. Avise o responsável pelo sistema.',
      );
    }
    throw new ErroCriptografia(
      'Falta a chave de criptografia do servidor (CHAVE_CRIPTOGRAFIA). Avise o responsável pelo sistema.',
    );
  }
  return crypto.subtle.importKey('raw', bruta, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Cifra o texto; devolve `iv.cifrado`, os dois em base64. */
export async function cifrar(texto: string, chaveBase64: string | undefined): Promise<string> {
  const chave = await importarChave(chaveBase64);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    chave,
    new TextEncoder().encode(texto),
  );
  return `${paraBase64(iv)}.${paraBase64(new Uint8Array(cifrado))}`;
}

export async function decifrar(valor: string, chaveBase64: string | undefined): Promise<string> {
  const chave = await importarChave(chaveBase64);
  const [iv, cifrado] = valor.split('.');
  try {
    const texto = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: deBase64(iv) },
      chave,
      deBase64(cifrado),
    );
    return new TextDecoder().decode(texto);
  } catch {
    throw new ErroCriptografia(
      'Não foi possível ler a chave guardada (a chave de criptografia do servidor mudou?). Cadastre a chave de novo.',
    );
  }
}

/** Gera uma CHAVE_CRIPTOGRAFIA nova (32 bytes em base64). */
export function gerarChaveCriptografia(): string {
  return paraBase64(crypto.getRandomValues(new Uint8Array(32)));
}
