import { z } from 'zod';

/**
 * Registro de erros (requisitos §19.6): erros de produção viram issues no GitHub.
 * A tela "Algo deu errado" (rodada 7) mostra o código do erro para o suporte.
 */

/** Erro de tela relatado pelo navegador (`POST /api/erros`). Textos longos são cortados. */
export const relatoErroTelaSchema = z.object({
  mensagem: z.string().trim().min(1).transform(cortar(500)),
  pilha: z.string().transform(cortar(4000)).optional(),
  /** Endereço da tela (só o caminho). */
  tela: z.string().trim().min(1).transform(cortar(200)),
  /** Pilha de componentes do React, quando houver. */
  componentes: z.string().transform(cortar(2000)).optional(),
});

export type RelatoErroTela = z.output<typeof relatoErroTelaSchema>;

function cortar(maximo: number) {
  return (texto: string) => (texto.length > maximo ? `${texto.slice(0, maximo)}…` : texto);
}

/** Partes da data e hora em Brasília (o código e a issue usam o horário de quem opera). */
function partesBrasilia(data: Date) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(data)
      .map((p) => [p.type, p.value]),
  );
  return partes as Record<'year' | 'month' | 'day' | 'hour' | 'minute', string>;
}

/**
 * Código para o suporte, como na rodada 7: `ERR-20261010-0917-4F2A` (data, hora de Brasília e
 * 4 caracteres aleatórios).
 */
export function gerarCodigoErro(data = new Date(), aleatorio = sufixoAleatorio()): string {
  const p = partesBrasilia(data);
  return `ERR-${p.year}${p.month}${p.day}-${p.hour}${p.minute}-${aleatorio}`;
}

function sufixoAleatorio() {
  const bytes = crypto.getRandomValues(new Uint8Array(2));
  return [...bytes]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/** "13/10/2026 09:17" em Brasília. */
export function formatarMomentoErro(data: Date): string {
  const p = partesBrasilia(data);
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

/**
 * Tira do texto o que não deve ir para o GitHub: e-mails e o que parece chave ou token
 * (sequências longas com letras e números). Chaves de acesso de NF-e (só números) ficam:
 * ajudam a investigar e não são segredo.
 */
export function limparDadosSensiveis(texto: string): string {
  return texto
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<e-mail>')
    .replace(/\b(bearer|basic)\s+[\w.~+/=-]+/gi, '$1 <oculto>')
    .replace(/(?=[\w-]*[A-Za-z])(?=[\w-]*\d)[\w-]{32,}/g, '<oculto>');
}

/**
 * Impressão digital do erro: o mesmo erro (mesma origem, mensagem e primeira linha da pilha,
 * sem números) cai na mesma issue, como comentário, em vez de abrir outra.
 */
export function impressaoDigital(origem: string, mensagem: string, pilha?: string): string {
  const primeiraLinha =
    pilha
      ?.split('\n')
      .map((linha) => linha.trim())
      .find((linha) => linha.startsWith('at ') || linha.includes('@')) ?? '';
  const base = [origem, mensagem, primeiraLinha]
    .join('|')
    // Nomes dos arquivos publicados mudam a cada versão (index-a1B2c3D4.js).
    .replace(/-[\w]{8}\.js/g, '.js')
    .replace(/\d+/g, '#');
  // FNV-1a de 32 bits: curto e estável, não precisa ser criptográfico.
  let hash = 0x811c9dc5;
  for (let i = 0; i < base.length; i++) {
    hash ^= base.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
