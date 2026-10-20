import { eq } from 'drizzle-orm';
import type { GeradorPdf } from '@/shared/relatorios';
import { decifrar } from '../cripto';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { integracoes } from '../db/schema';

/**
 * Gerador dos PDFs de relatório (requisitos §12 e §18.1), atrás de um adaptador com modo de
 * simulação (como o Meu DANFE):
 * - `real`: Browser Rendering da Cloudflare (binding `BROWSER`, principal) e, se ele falhar ou
 *   passar do limite do dia, o PDFShift (reserva; chave em Painel Admin › Integrações);
 * - `simulado`: computador local (sem Browser Rendering) e ambiente de testes sem gerador: um PDF
 *   simples com o texto do relatório;
 * - `nao-configurado`: produção sem nenhum gerador.
 */

export const SERVICO_PDFSHIFT = 'pdfshift';

export const URL_PDFSHIFT = 'https://api.pdfshift.io/v3/convert/pdf';

export type ModoGeradorPdf = 'real' | 'simulado' | 'nao-configurado';

export type ResultadoPdf =
  | { ok: true; pdf: Uint8Array; gerador: GeradorPdf | null; duracaoMs: number | null }
  | { ok: false; erro: string };

/** O que o gerador recebe: o HTML (real) e o texto (para o PDF simulado). */
export type DocumentoPdf = { html: string; titulo: string; linhas: string[] };

export type GeradorPdfPreparado = {
  modo: ModoGeradorPdf;
  gerar: (documento: DocumentoPdf) => Promise<ResultadoPdf>;
};

type EnvPdf = { AMBIENTE: string; BROWSER?: BrowserRun; CHAVE_CRIPTOGRAFIA?: string };

export const MENSAGEM_NAO_CONFIGURADO =
  'Não há gerador de PDF configurado. Confira o Browser Rendering ou cadastre a chave do PDFShift em Painel Admin › Integrações.';

/** Chave do PDFShift guardada (null = não há; `ilegivel` = a chave do servidor mudou). */
export async function lerChavePdfshift(
  db: Db,
  chaveCriptografia: string | undefined,
): Promise<string | null | 'ilegivel'> {
  const guardada = await db
    .select({ valorCifrado: integracoes.valorCifrado })
    .from(integracoes)
    .where(eq(integracoes.servico, SERVICO_PDFSHIFT))
    .get();
  if (!guardada) return null;
  try {
    return await decifrar(guardada.valorCifrado, chaveCriptografia);
  } catch {
    return 'ilegivel';
  }
}

/** PDFShift: o mesmo HTML, página A4 com as margens do CSS. */
export async function gerarNoPdfshift(
  chave: string,
  html: string,
  fetcher: typeof fetch = fetch,
): Promise<{ ok: true; pdf: Uint8Array } | { ok: false; status: number }> {
  try {
    const resposta = await fetcher(URL_PDFSHIFT, {
      method: 'POST',
      headers: { 'X-API-Key': chave, 'content-type': 'application/json' },
      body: JSON.stringify({ source: html, format: 'A4', use_print: true }),
    });
    if (!resposta.ok) return { ok: false, status: resposta.status };
    return { ok: true, pdf: new Uint8Array(await resposta.arrayBuffer()) };
  } catch {
    return { ok: false, status: 0 };
  }
}

export async function prepararGeradorPdf(
  db: Db,
  env: EnvPdf,
  local: boolean,
  fetcher: typeof fetch = fetch,
): Promise<GeradorPdfPreparado> {
  const simulado: GeradorPdfPreparado = {
    modo: 'simulado',
    gerar: async ({ titulo, linhas }) => ({
      ok: true,
      pdf: pdfSimulado(titulo, linhas),
      gerador: null,
      duracaoMs: null,
    }),
  };
  if (local) return simulado;
  const { reservaLigada } = await lerConfiguracao(db, 'relatorios');
  const lida = reservaLigada ? await lerChavePdfshift(db, env.CHAVE_CRIPTOGRAFIA) : null;
  const chave = lida === 'ilegivel' ? null : lida;
  const principal = env.BROWSER ?? null;
  if (!principal && !chave) {
    return env.AMBIENTE === 'testes'
      ? simulado
      : {
          modo: 'nao-configurado',
          gerar: async () => ({ ok: false, erro: MENSAGEM_NAO_CONFIGURADO }),
        };
  }
  return {
    modo: 'real',
    gerar: async ({ html }) => {
      if (principal) {
        const inicio = Date.now();
        try {
          const resposta = await principal.quickAction('pdf', {
            html,
            pdfOptions: { printBackground: true, preferCSSPageSize: true, format: 'a4' },
          });
          if (resposta.ok) {
            const usado = Number(resposta.headers.get('X-Browser-Ms-Used'));
            return {
              ok: true,
              pdf: new Uint8Array(await resposta.arrayBuffer()),
              gerador: 'principal',
              duracaoMs: Number.isFinite(usado) && usado > 0 ? usado : Date.now() - inicio,
            };
          }
          console.warn('Browser Rendering recusou o PDF:', resposta.status);
        } catch (erro) {
          console.warn('Browser Rendering falhou:', erro);
        }
      }
      if (chave) {
        const r = await gerarNoPdfshift(chave, html, fetcher);
        if (r.ok) return { ok: true, pdf: r.pdf, gerador: 'reserva', duracaoMs: null };
        console.warn('PDFShift recusou o PDF:', r.status);
      }
      return {
        ok: false,
        erro: chave
          ? 'Os dois geradores de PDF falharam. Tente de novo em alguns minutos.'
          : 'O gerador de PDF falhou e não há reserva (PDFShift) cadastrada. Tente de novo em alguns minutos.',
      };
    },
  };
}

/** Quantas páginas o PDF tem (null se não der para contar). */
export function contarPaginas(pdf: Uint8Array): number | null {
  const texto = new TextDecoder('latin1').decode(pdf);
  const n = texto.match(/\/Type\s*\/Page(?![s\w])/g)?.length ?? 0;
  return n || null;
}

/**
 * PDF simples (uma página por 48 linhas, Helvetica) com o texto do relatório: o "PDF de
 * simulação" do computador local e dos testes. Acentos em WinAnsi; o resto vira "?".
 */
export function pdfSimulado(titulo: string, linhas: string[]): Uint8Array {
  const texto = (s: string) =>
    Array.from(s.replace(/[\\()]/g, '\\$&'), (c) => (c.charCodeAt(0) < 256 ? c : '?')).join('');
  const todas = [
    titulo,
    'Simulação: PDF gerado sem o gerador de PDF (computador local ou testes).',
    '',
    ...linhas,
  ];
  const paginas: string[][] = [];
  for (let i = 0; i < todas.length; i += 48) paginas.push(todas.slice(i, i + 48));
  const objetos: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${paginas.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${paginas.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  for (const [i, pagina] of paginas.entries()) {
    const conteudo = `BT /F1 10 Tf 50 800 Td 14 TL ${pagina.map((l) => `(${texto(l)}) '`).join(' ')} ET`;
    objetos.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
      `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`,
    );
  }
  let saida = '%PDF-1.4\n';
  const posicoes: number[] = [];
  for (const [i, objeto] of objetos.entries()) {
    posicoes.push(saida.length);
    saida += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
  }
  const xref = saida.length;
  saida += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posicoes.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  saida += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(saida, (c) => c.charCodeAt(0));
}
