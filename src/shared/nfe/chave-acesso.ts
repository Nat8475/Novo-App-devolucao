/**
 * Chave de acesso da NF-e (44 dígitos), lida do código de barras do DANFE ou digitada
 * (requisitos §4). O sistema confere o dígito verificador antes de consultar.
 *
 * Posições: cUF(2) AAMM(4) CNPJ(14) modelo(2) série(3) número(9) tpEmis(1) cNF(8) DV(1).
 */

export type PartesChave = {
  uf: string;
  anoMes: string;
  cnpjEmitente: string;
  modelo: string;
  serie: number;
  numero: number;
};

/** Só os dígitos (o leitor pode trazer espaços ou separadores). */
export function normalizarChave(valor: string): string {
  return valor.replace(/\D/g, '');
}

/** Dígito verificador (módulo 11, pesos 2 a 9 da direita para a esquerda). */
export function calcularDigitoChave(primeiros43: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = primeiros43.length - 1; i >= 0; i--) {
    soma += Number(primeiros43[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export type ProblemaChave = 'vazia' | 'tamanho' | 'digito';

/** Confere a chave; devolve o problema, ou `null` se estiver certa. */
export function conferirChave(valor: string): ProblemaChave | null {
  const chave = normalizarChave(valor);
  if (!chave) return 'vazia';
  if (chave.length !== 44) return 'tamanho';
  return calcularDigitoChave(chave.slice(0, 43)) === Number(chave[43]) ? null : 'digito';
}

export function validarChave(valor: string): boolean {
  return conferirChave(valor) === null;
}

/**
 * Chave de acesso lida de um código de barras (câmera ou leitor): só os dígitos, se for uma chave
 * válida; `null` para qualquer outro código.
 */
export function chaveDoCodigo(texto: string): string | null {
  const chave = normalizarChave(texto);
  return chave.length === 44 && validarChave(chave) ? chave : null;
}

export const MENSAGENS_CHAVE: Record<ProblemaChave, string> = {
  vazia: 'Leia o código de barras do DANFE ou digite a chave de acesso.',
  tamanho: 'A chave de acesso tem 44 números. Confira a leitura ou a digitação.',
  digito:
    'Chave de acesso inválida (o dígito verificador não confere). Leia de novo o código de barras.',
};

/** Partes da chave (sem conferir o dígito). */
export function partesDaChave(valor: string): PartesChave {
  const chave = normalizarChave(valor);
  return {
    uf: chave.slice(0, 2),
    anoMes: chave.slice(2, 6),
    cnpjEmitente: chave.slice(6, 20),
    modelo: chave.slice(20, 22),
    serie: Number(chave.slice(22, 25)),
    numero: Number(chave.slice(25, 34)),
  };
}

/** Chave em blocos de 4, como no DANFE. */
export function formatarChave(valor: string): string {
  return normalizarChave(valor).replace(/(\d{4})(?=\d)/g, '$1 ');
}
