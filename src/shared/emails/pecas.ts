import { dataBrasilia, escaparHtml, horaBrasilia } from './modelo-nfd';

/**
 * Peças de HTML comuns aos e-mails da Fase 2 (transferência, respostas na conversa, venda e
 * reabertura), copiadas do e-mail de NFD aprovado (rodada 6): tabelas, estilos no próprio
 * elemento e tema claro, para Gmail e Outlook.
 */

export { escaparHtml };

/** Ambiente de testes: para quem iria e para onde foi (rodada 6, "ambiente de testes"). */
export type AmbienteTestesEmail = { destinatariosReais: string[]; redirecionadoPara: string[] };

/** Endereços das imagens: `cid:` no e-mail enviado, endereço do sistema na prévia. */
export type ImagensEmail = { logo: string; assinatura: string | null };

export const plural = (n: number, um: string, varios: string) =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

export const linha = (conteudo: string, padding = '14px 22px 0') =>
  `<tr><td style="padding:${padding}">${conteudo}</td></tr>`;

export const caixa = (conteudo: string, fundo = '#F5F6FA', cor = '#1F2937') =>
  linha(
    `<div style="padding:10px 14px;border-radius:10px;background:${fundo};font-size:13px;line-height:20px;color:${cor}">${conteudo}</div>`,
    '10px 22px 0',
  );

/** Texto puro com quebras de linha, escapado. */
export const textoHtml = (texto: string) => escaparHtml(texto.trim()).replace(/\r?\n/g, '<br>');

/** Logo e a etiqueta de referência ("TR-000124 · 07/10/2026 · 16:35"). */
export function topo(logo: string, codigo: string | null, momento: number): string {
  const referencia = [codigo, `${dataBrasilia(momento)} · ${horaBrasilia(momento)}`]
    .filter(Boolean)
    .join(' · ');
  return `<tr><td style="padding:18px 22px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td valign="middle"><img src="${escaparHtml(logo)}" width="124" alt="Transben" style="display:block;border:0;width:124px;height:auto"></td>
    <td valign="middle" align="right"><span style="display:inline-block;background:#EEF0F7;color:#17215A;border-radius:999px;padding:4px 12px;font-size:12px;line-height:18px;font-weight:bold;white-space:nowrap">${escaparHtml(referencia)}</span></td>
  </tr></table></td></tr>`;
}

export function avisoAmbienteTestes(ambiente: AmbienteTestesEmail | null): string {
  if (!ambiente) return '';
  const seria = ambiente.destinatariosReais.length
    ? ambiente.destinatariosReais.join(', ')
    : 'ninguém (sem destinatários)';
  const foi = ambiente.redirecionadoPara.length
    ? ambiente.redirecionadoPara.join(', ')
    : 'ninguém: o envio foi só simulado';
  return linha(
    `<div style="padding:10px 14px;border-radius:10px;background:#FFD400;color:#111111;font-size:13px;line-height:20px"><b style="letter-spacing:1px">⚠ AMBIENTE DE TESTES</b><br>Este e-mail <b>não foi enviado</b> aos destinatários reais. Seria para: ${escaparHtml(seria)}. Foi redirecionado para: ${escaparHtml(foi)}</div>`,
  );
}

/** Cartão azul do topo, com a faixa vermelha (identidade dos e-mails aprovados). */
export function destaque(d: {
  rotulo: string;
  corRotulo?: string;
  /** Vazio = sem título (o e-mail de acesso abre direto com a linha grande). */
  titulo?: string;
  /** Linha grande (valor ou data), em Barlow Condensed. */
  grande?: string;
  resumo?: string;
  /** Linha cinza logo abaixo do cartão (CNPJ, comerciais…), já em HTML. */
  abaixo?: string;
}): string {
  const grande = d.grande
    ? `<div style="font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:32px;line-height:38px;font-weight:bold;color:#FFFFFF;padding-top:${d.titulo ? 2 : 8}px">${escaparHtml(d.grande)}</div>`
    : '';
  const titulo = d.titulo
    ? `<div style="font-size:16px;line-height:22px;font-weight:bold;color:#FFFFFF;padding-top:10px">${escaparHtml(d.titulo)}</div>`
    : '';
  const resumo = d.resumo
    ? `<div style="font-size:13px;line-height:20px;color:#C9D0F2">${escaparHtml(d.resumo)}</div>`
    : '';
  const abaixo = d.abaixo
    ? `<div style="font-size:12px;line-height:18px;color:#4B5563;padding-top:8px">${d.abaixo}</div>`
    : '';
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#17215A;border-radius:14px;border-collapse:separate;overflow:hidden"><tr><td style="padding:16px 20px 16px"><span style="display:inline-block;background:${d.corRotulo ?? '#DB1920'};color:#FFFFFF;border-radius:999px;padding:3px 10px;font-size:11px;line-height:16px;font-weight:bold;letter-spacing:.8px;text-transform:uppercase">${escaparHtml(d.rotulo)}</span>${titulo}${grande}${resumo}</td></tr><tr><td style="height:4px;line-height:4px;font-size:0;background:#DB1920">&nbsp;</td></tr></table>${abaixo}`,
  );
}

/** Parágrafo de abertura (já em HTML) e a mensagem opcional de quem envia. */
export function abertura(html: string, mensagem?: string): string {
  const extra = mensagem?.trim()
    ? `<div style="font-size:15px;line-height:23px;color:#1F2937;padding-top:10px">${textoHtml(mensagem)}</div>`
    : '';
  return linha(`<div style="font-size:15px;line-height:23px;color:#1F2937">${html}</div>${extra}`);
}

/** Números em destaque (Notas, Caixas, Pallets…). */
export function kpis(itens: [string, string][]): string {
  const celulas = itens
    .map(
      ([valor, rotulo]) =>
        `<td class="kpi" valign="top" style="padding:4px"><div style="background:#F5F6FA;border-radius:10px;padding:10px 12px"><div style="font-size:17px;line-height:22px;font-weight:bold;color:#17215A;white-space:nowrap">${escaparHtml(valor)}</div><div style="font-size:11px;line-height:16px;color:#6B7280">${escaparHtml(rotulo)}</div></div></td>`,
    )
    .join('');
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${celulas}</tr></table>`,
    '12px 18px 0',
  );
}

/** Pares rótulo e valor (Motorista, Frota…), em duas colunas. Valores já em HTML. */
export function dados(pares: [string, string][]): string {
  const visiveis = pares.filter(([, valor]) => valor);
  if (!visiveis.length) return '';
  const linhas: string[] = [];
  for (let i = 0; i < visiveis.length; i += 2) {
    const celulas = visiveis
      .slice(i, i + 2)
      .map(
        ([rotulo, valor]) =>
          `<td valign="top" width="50%" style="padding:6px 12px"><div style="font-size:11px;line-height:16px;color:#6B7280">${escaparHtml(rotulo)}</div><div style="font-size:14px;line-height:20px;color:#1F2937;font-weight:bold">${valor}</div></td>`,
      )
      .join('');
    linhas.push(`<tr>${celulas}</tr>`);
  }
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F6FA;border-radius:12px;border-collapse:separate">${linhas.join('')}</table>`,
    '10px 22px 0',
  );
}

export type Coluna = { titulo: string; alinhar: 'left' | 'right'; classe?: string };

/** Tabela de linhas cinza (mesmo desenho da tabela de notas do e-mail de NFD). */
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

/** Botão (link da filial). */
export function botao(url: string, texto: string): string {
  return linha(
    `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:10px;background:#17215A"><a href="${escaparHtml(url)}" style="display:inline-block;padding:12px 20px;font-size:15px;line-height:20px;font-weight:bold;color:#FFFFFF;text-decoration:none">${escaparHtml(texto)}</a></td></tr></table>`,
    '12px 22px 0',
  );
}

/** Trecho citado da mensagem anterior da conversa ("Em …, … escreveu:"). */
export function citacao(momento: number, usuario: string, texto: string): string {
  const curto = texto.length > 140 ? `${texto.slice(0, 140).trimEnd()}…` : texto;
  return linha(
    `<div style="border-left:3px solid #D5D9E4;padding:6px 0 6px 12px;font-size:12px;line-height:18px;color:#6B7280"><b>Em ${dataBrasilia(momento)} ${horaBrasilia(momento)}, ${escaparHtml(usuario)} escreveu:</b><br>${escaparHtml(curto)}</div>`,
    '18px 22px 0',
  );
}

export function assinatura(usuario: string, imagem: string | null): string {
  const conteudo = imagem
    ? `<img src="${escaparHtml(imagem)}" alt="Assinatura de ${escaparHtml(usuario)}" style="display:block;border:0;max-width:280px;height:auto">`
    : `<div style="font-size:14px;line-height:20px;color:#1F2937"><b>${escaparHtml(usuario)}</b></div>`;
  return linha(conteudo, '20px 22px 0');
}

export function rodape(texto: string): string {
  const html = escaparHtml(texto).replace(/RMS · Controle de Devoluções Transben/, '<b>$&</b>');
  return `<tr><td align="center" style="padding:22px 22px 22px;font-size:11px;line-height:17px;color:#9CA3AF">${html}</td></tr>`;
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

/** Aviso do ambiente de testes no texto puro. */
export function avisoTestesTexto(ambiente: AmbienteTestesEmail | null): string[] {
  return ambiente
    ? [
        `AMBIENTE DE TESTES: este e-mail não foi enviado aos destinatários reais (${ambiente.destinatariosReais.join(', ') || 'nenhum'}).`,
        '',
      ]
    : [];
}

/** Texto puro sem espaços não separáveis (a moeda usa um). */
export const semNbsp = (texto: string) => texto.replace(/\u00a0/g, ' ');
