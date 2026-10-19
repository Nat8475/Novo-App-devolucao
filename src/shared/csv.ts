/**
 * Arquivo CSV para abrir no Excel em português: separador `;`, fim de linha CRLF e a marca
 * UTF-8 no começo (sem ela o Excel troca os acentos). Campo com `;`, aspas ou quebra de linha
 * vai entre aspas. Campo que começa com `=`, `+`, `-` ou `@` ganha um apóstrofo, para o Excel
 * não executar como fórmula.
 */
export function gerarCsv(cabecalho: string[], linhas: (string | number | null)[][]): string {
  const campo = (valor: string | number | null) => {
    if (valor == null) return '';
    let texto = String(valor);
    if (typeof valor === 'string' && /^[=+\-@]/.test(texto)) texto = `'${texto}`;
    return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  return '﻿' + [cabecalho, ...linhas].map((l) => l.map(campo).join(';')).join('\r\n') + '\r\n';
}
