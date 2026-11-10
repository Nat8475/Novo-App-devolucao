/**
 * Peças de HTML que todos os e-mails usam (linha, caixa, tabela, documento), com estilos no próprio
 * elemento e tema claro, para Gmail e Outlook. Os modelos importam daqui (ou de './pecas').
 */

/** Escapa texto para dentro do HTML. */
export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const plural = (n: number, um: string, varios: string) =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

export const linha = (conteudo: string, padding = '14px 22px 0') =>
  `<tr><td style="padding:${padding}">${conteudo}</td></tr>`;

export const caixa = (conteudo: string, fundo = '#F5F6FA', cor = '#1F2937') =>
  linha(
    `<div style="padding:10px 14px;border-radius:10px;background:${fundo};font-size:13px;line-height:20px;color:${cor}">${conteudo}</div>`,
    '10px 22px 0',
  );

export type Coluna = { titulo: string; alinhar: 'left' | 'right'; classe?: string };

export function tabela(colunas: Coluna[], linhas: string[][]): string {
  const cabecalho = colunas
    .map(
      (c) =>
        `<th align="${c.alinhar}"${c.classe ? ` class="${c.classe}"` : ''} style="padding:0 12px 6px;font-size:11px;font-weight:normal;color:#6B7280">${c.titulo}</th>`,
    )
    .join('');
  const corpo = linhas
    .map((celulas) => {
      const tds = celulas.map((conteudo, i) => {
        const raio =
          i === 0
            ? 'border-radius:10px 0 0 10px;'
            : i === celulas.length - 1
              ? 'border-radius:0 10px 10px 0;'
              : '';
        const c = colunas[i];
        return `<td align="${c.alinhar}" valign="top"${c.classe ? ` class="${c.classe}"` : ''} style="padding:10px 12px;background:#F5F6FA;border-bottom:4px solid #FFFFFF;${raio}font-size:13px;color:#1F2937">${conteudo}</td>`;
      });
      return `<tr>${tds.join('')}</tr>`;
    })
    .join('');
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate"><tr>${cabecalho}</tr>${corpo}</table>`,
  );
}

export function documento(assunto: string, previa: string, linhas: string): string {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${escaparHtml(assunto)}</title>
<style>
  body{margin:0;padding:0;background:#F3F4F6}
  @media (max-width:600px){
    .card{width:100%!important;border-radius:0!important}
    .kpi{display:inline-block!important;width:48%!important;box-sizing:border-box}
    .hm{display:none!important}
  }
</style></head>
<body style="margin:0;padding:0;background:#F3F4F6;font-family:Barlow,Arial,Helvetica,sans-serif">
<span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${escaparHtml(previa)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F4F6"><tr><td align="center" style="padding:16px 8px 32px">
<table role="presentation" class="card" width="640" cellpadding="0" cellspacing="0" style="width:640px;max-width:640px;background:#FFFFFF;border-radius:18px;border-collapse:separate;overflow:hidden">
${linhas}
</table></td></tr></table>
</body></html>`;
}
