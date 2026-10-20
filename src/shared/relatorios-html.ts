import { formatarMoeda } from './formatacao';

/**
 * HTML do relatório em PDF (requisitos §12; rodada 5, tela 2). O mesmo HTML vai para os dois
 * geradores (Browser Rendering e PDFShift), com CSS, fontes e imagens embutidos e o tamanho da
 * página e as margens definidos por CSS, para o PDF sair igual nos dois.
 */

/** Célula: texto pronto, número (contagem) ou valor em centavos. */
export type Celula = string | number | { centavos: number } | null;

export type SecaoRelatorio = {
  titulo: string;
  colunas: { rotulo: string; numero?: boolean }[];
  linhas: Celula[][];
  /** Linha de total no fim da tabela. */
  total?: Celula[];
  /** Texto quando não há linhas. */
  vazio?: string;
  /** Observação abaixo da tabela. */
  nota?: string;
};

export type DadosRelatorio = {
  titulo: string;
  /** Ex.: "Todos os fornecedores e filiais". */
  alcance: string;
  indicadores: { rotulo: string; valor: Celula }[];
  secoes: SecaoRelatorio[];
};

export type VisualRelatorio = {
  cor: string;
  cabecalho: string;
  rodape: string;
  /** Logo em data URL, ou null para não mostrar. */
  logo: string | null;
  /** `@font-face` com as fontes embutidas (data URL). */
  fontes: string;
  /** "01/10/2026 07:30". */
  geradoEm: string;
};

export function escaparHtml(texto: string): string {
  return texto.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

/** Texto da célula como aparece no PDF. */
export function textoDaCelula(c: Celula): string {
  if (c == null) return '—';
  if (typeof c === 'number') return c.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  if (typeof c === 'object') return formatarMoeda(c.centavos);
  return c;
}

const celula = (c: Celula, numero?: boolean, th = false) => {
  const tag = th ? 'th' : 'td';
  return `<${tag}${numero ? ' class="n"' : ''}>${escaparHtml(textoDaCelula(c))}</${tag}>`;
};

function secao(s: SecaoRelatorio): string {
  const cabeca = s.colunas.map((c) => celula(c.rotulo, c.numero, true)).join('');
  const corpo = s.linhas.length
    ? s.linhas
        .map((l) => `<tr>${l.map((c, i) => celula(c, s.colunas[i]?.numero)).join('')}</tr>`)
        .join('')
    : `<tr><td colspan="${s.colunas.length}" class="vazio">${escaparHtml(s.vazio ?? 'Nada no período.')}</td></tr>`;
  const total = s.total
    ? `<tfoot><tr>${s.total.map((c, i) => celula(c, s.colunas[i]?.numero)).join('')}</tr></tfoot>`
    : '';
  const nota = s.nota ? `<p class="nota">${escaparHtml(s.nota)}</p>` : '';
  return `<section><h2>${escaparHtml(s.titulo)}</h2><table><thead><tr>${cabeca}</tr></thead><tbody>${corpo}</tbody>${total}</table>${nota}</section>`;
}

export function montarHtmlRelatorio(d: DadosRelatorio, v: VisualRelatorio): string {
  // Texto numa string do CSS: escapa aspas e barra; `<` vira escape do CSS (nada de `</style>`).
  const rodape = v.rodape
    .replace(/[\\"]/g, '\\$&')
    .replace(/</g, '\\3c ')
    .replace(/[\r\n]+/g, ' ');
  const indicadores = d.indicadores
    .map(
      (i) =>
        `<div class="kpi"><span>${escaparHtml(i.rotulo)}</span><b>${escaparHtml(textoDaCelula(i.valor))}</b></div>`,
    )
    .join('');
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${escaparHtml(d.titulo)}</title>
<style>
${v.fontes}
@page { size: A4 portrait; margin: 16mm 14mm 18mm;
  @bottom-left { content: "${rodape}"; font: 8pt Barlow, Arial, sans-serif; color: #646b8a; }
  @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 8pt Barlow, Arial, sans-serif; color: #646b8a; } }
:root { --cor: ${v.cor}; --ink: #11173a; --ink2: #4b5373; --ink3: #646b8a; --line: #dde1eb; --line2: #ebedf3; --surface2: #f6f7fa; }
* { box-sizing: border-box; }
body { margin: 0; font: 9.5pt/1.4 Barlow, Arial, sans-serif; color: var(--ink); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
header { display: flex; align-items: center; gap: 12px; border-bottom: 3px solid var(--cor); padding-bottom: 10px; }
header img { height: 34px; }
h1 { margin: 0; font: 700 18pt/1.1 "Barlow Condensed", Arial, sans-serif; color: var(--cor); }
.sub { margin: 2px 0 0; color: var(--ink2); }
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 14px 0 6px; }
.kpi { background: var(--surface2); border-radius: 6px; padding: 8px 10px; }
.kpi span { display: block; color: var(--ink3); font-size: 8pt; text-transform: uppercase; letter-spacing: .04em; }
.kpi b { font: 700 15pt/1.2 "Barlow Condensed", Arial, sans-serif; }
section { margin-top: 14px; break-inside: avoid; }
h2 { margin: 0 0 6px; font: 600 11.5pt/1.2 "Barlow Condensed", Arial, sans-serif; color: var(--cor); }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-weight: 600; color: var(--ink2); border-bottom: 1.5px solid var(--line); padding: 4px 6px; }
td { border-bottom: 1px solid var(--line2); padding: 4px 6px; }
tfoot td { font-weight: 700; border-top: 1.5px solid var(--line); }
.n { text-align: right; font-variant-numeric: tabular-nums; }
.vazio { color: var(--ink3); text-align: center; }
.nota { margin: 4px 0 0; color: var(--ink3); font-size: 8.5pt; }
tr { break-inside: avoid; }
</style></head><body>
<header>${v.logo ? `<img src="${v.logo}" alt="">` : ''}<div><h1>${escaparHtml(d.titulo)}</h1><p class="sub">${escaparHtml([v.cabecalho, d.alcance, `gerado em ${v.geradoEm}`].filter(Boolean).join(' · '))}</p></div></header>
${indicadores ? `<div class="kpis">${indicadores}</div>` : ''}
${d.secoes.map(secao).join('\n')}
</body></html>`;
}
