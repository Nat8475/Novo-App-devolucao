import { ROTULOS_TIPO_NOTA, type TipoNota } from '../alertas';
import { formatarCnpj } from '../cnpj';
import type { Configuracao, VisualEmailNfd } from '../configuracoes';
import {
  formatarData,
  formatarMoeda,
  formatarNumeroNota,
  formatarPercentual,
  formatarPeso,
} from '../formatacao';

/**
 * Modelo do e-mail de NFD (requisitos §10.3; protótipos `docs/prototipos/email-nfd-*.html` e
 * rodada 6: 1 nota, várias notas, parte 2, falta, rejeição e ambiente de testes). Regra pura:
 * a tela usa para a prévia e o Worker para o e-mail enviado, então os dois são iguais.
 *
 * Dois visuais, escolhidos no Painel Admin: "cartoes" (o aprovado nas rodadas de design) e
 * "simples" (o mesmo padrão com menos caixas e repetições; aprovado pelo usuário em 22/10/2026).
 *
 * HTML para Gmail e Outlook: tabelas, estilos no próprio elemento e tema claro.
 */

export type ModeloEmailNfd = Configuracao<'emailNfd'>['modelo'];

export type AnexosDaNota = { fotos: number; comunicados: number; danfe: boolean; xml: boolean };

export type NotaDoEmail = {
  numero: number;
  documento: 'nfd' | 'nf-venda';
  tipo: TipoNota;
  /** Número da NF de venda original (na rejeição, null: é a própria nota). */
  nfOrigem: number | null;
  percentualDevolvido: number | null;
  /** Emissão, em milissegundos. */
  emissao: number;
  motivo: string;
  observacoes: string;
  itens: {
    descricao: string;
    variacao: string;
    quantidade: number;
    unidade: string;
    valor: number;
  }[];
  volumes: number;
  especie: string;
  pesoBruto: number;
  pallets: number | null;
  valorCentavos: number;
  anexos: AnexosDaNota;
};

/** Resumo dos anexos de uma parte do e-mail dividido. */
export type AnexosDaParte = {
  danfes: number;
  xmls: number;
  fotos: number;
  comunicados: number;
  /** Números das notas cujos anexos vão nesta parte. */
  notas: number[];
};

export type DadosEmailNfd = {
  /**
   * `LAN-000123`. null = só a data (e-mail enviado depois com notas de lançamentos diferentes;
   * decidido com o usuário).
   */
  codigo: string | null;
  /** Momento do lançamento (ou do envio, quando enviado depois), em milissegundos. */
  momento: number;
  /** Quem lançou (ou quem envia, quando enviado depois). */
  usuario: string;
  /** Enviado depois do lançamento: muda a abertura e "Lançado por" vira "Enviado por". */
  posterior?: boolean;
  /** Texto opcional antes das notas (rodada 7, "Reenviar e-mail de NFD"). */
  mensagem?: string;
  fornecedor: { razaoSocial: string; cnpj: string; filial: string | null; comerciais: string[] };
  notas: NotaDoEmail[];
  /** E-mail dividido por causa do tamanho dos anexos (requisitos §10.3). */
  partes: AnexosDaParte[];
  /** Ambiente de testes: para quem iria e para onde foi (rodada 6, "ambiente de testes"). */
  ambienteTestes: { destinatariosReais: string[]; redirecionadoPara: string[] } | null;
  /** Endereços das imagens: `cid:` no e-mail enviado, endereço do sistema na prévia. */
  imagens: { logo: string; assinatura: string | null };
  modelo: ModeloEmailNfd;
  /** Visual do e-mail (Painel Admin); sem ele, "cartoes". */
  visual?: VisualEmailNfd;
};

export type EmailMontado = { assunto: string; previa: string; html: string; texto: string };

const FUSO = 'America/Sao_Paulo';

const CORES_TIPO: Record<TipoNota, { forte: string; fundo: string; borda: string }> = {
  falta: { forte: '#1D4ED8', fundo: '#EFF6FF', borda: '#BFDBFE' },
  avaria: { forte: '#B45309', fundo: '#FFFBEB', borda: '#FDE68A' },
  rejeicao: { forte: '#B91C1C', fundo: '#FEF2F2', borda: '#FECACA' },
};

const ROTULO_DESTAQUE: Record<TipoNota, string> = {
  falta: 'NFD de Falta',
  avaria: 'NFD de Avaria',
  rejeicao: 'NF rejeitada',
};

const PLURAL_TIPO: Record<TipoNota, [string, string]> = {
  falta: ['falta', 'faltas'],
  avaria: ['avaria', 'avarias'],
  rejeicao: ['rejeição', 'rejeições'],
};

/** Escapa texto para dentro do HTML. */
export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const plural = (n: number, um: string, varios: string) =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

/** "18/09/2026" no fuso de Brasília, no formato de data do Painel Admin. */
export function dataBrasilia(ms: number): string {
  return formatarData(ms, { timeZone: FUSO });
}

/** "14:32" no fuso de Brasília. */
export function horaBrasilia(ms: number): string {
  return new Date(ms).toLocaleTimeString('pt-BR', {
    timeZone: FUSO,
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** "NFD 3.000.002" ou "NF 7.745" (rejeição). */
export function rotuloNotaEmail(nota: { numero: number; documento: 'nfd' | 'nf-venda' }) {
  return `${nota.documento === 'nfd' ? 'NFD' : 'NF'} ${formatarNumeroNota(nota.numero)}`;
}

/** Soma das quantidades dos itens (o e-mail chama de "peças"). */
function pecas(nota: NotaDoEmail): number {
  return Math.round(nota.itens.reduce((soma, item) => soma + item.quantidade, 0));
}

function tipoDoEmail(notas: NotaDoEmail[]): TipoNota | 'misto' {
  const tipos = new Set(notas.map((n) => n.tipo));
  return tipos.size === 1 ? notas[0].tipo : 'misto';
}

/** "75 caixas" a partir da espécie do XML ("CAIXA"), já escapado para o HTML. */
function volumesComEspecie(quantidade: number, especie: string): string {
  const nome = escaparHtml(especie.trim().toLowerCase());
  if (!nome) return plural(quantidade, 'volume', 'volumes');
  return `${quantidade.toLocaleString('pt-BR')} ${quantidade !== 1 && !nome.endsWith('s') ? `${nome}s` : nome}`;
}

function totais(notas: NotaDoEmail[]) {
  return {
    notas: notas.length,
    pecas: notas.reduce((s, n) => s + pecas(n), 0),
    volumes: notas.reduce((s, n) => s + n.volumes, 0),
    pallets: notas.reduce((s, n) => s + (n.pallets ?? 0), 0),
    pesoBruto: notas.reduce((s, n) => s + n.pesoBruto, 0),
    valorCentavos: notas.reduce((s, n) => s + n.valorCentavos, 0),
  };
}

/** Troca as variáveis `{nome}` do modelo; variável desconhecida fica como está. */
export function aplicarVariaveis(texto: string, variaveis: Record<string, string>): string {
  return texto.replace(/\{([a-z_]+)\}/g, (inteiro, nome: string) => variaveis[nome] ?? inteiro);
}

function variaveisDoEmail(dados: DadosEmailNfd): Record<string, string> {
  const t = totais(dados.notas);
  const tipo = tipoDoEmail(dados.notas);
  return {
    tipo: tipo === 'misto' ? 'Devoluções' : ROTULOS_TIPO_NOTA[tipo],
    fornecedor: dados.fornecedor.razaoSocial,
    cnpj: formatarCnpj(dados.fornecedor.cnpj),
    qtd_notas: String(t.notas),
    notas: plural(t.notas, 'nota', 'notas'),
    nf: t.notas === 1 ? rotuloNotaEmail(dados.notas[0]) : plural(t.notas, 'nota', 'notas'),
    valor_total: formatarMoeda(t.valorCentavos),
    usuario: dados.usuario,
    filial: dados.fornecedor.filial ?? '',
    comercial: dados.fornecedor.comerciais.join(', '),
  };
}

/** Modelo do texto de abertura: uma ou várias notas, no lançamento ou depois. */
function modeloAbertura(dados: DadosEmailNfd): string {
  const uma = dados.notas.length === 1;
  if (dados.posterior) {
    return uma ? dados.modelo.aberturaUmaNotaPosterior : dados.modelo.aberturaVariasNotasPosterior;
  }
  return uma ? dados.modelo.aberturaUmaNota : dados.modelo.aberturaVariasNotas;
}

/** Assunto do e-mail (igual em todas as partes; as partes 2 em diante levam "Re: "). */
export function assuntoEmailNfd(dados: DadosEmailNfd): string {
  const tipo = tipoDoEmail(dados.notas);
  const modelo = {
    falta: dados.modelo.assuntoFalta,
    avaria: dados.modelo.assuntoAvaria,
    rejeicao: dados.modelo.assuntoRejeicao,
    misto: dados.modelo.assuntoMisto,
  }[tipo];
  const assunto = aplicarVariaveis(modelo, variaveisDoEmail(dados)).replace(/\s+/g, ' ').trim();
  return dados.ambienteTestes ? `[TESTE] ${assunto}` : assunto;
}

/** Texto de prévia da caixa de entrada (requisitos §10.3). */
function previaDaParte1(dados: DadosEmailNfd): string {
  const t = totais(dados.notas);
  const tipo = tipoDoEmail(dados.notas);
  const valor = formatarMoeda(t.valorCentavos);
  const detalhes = [
    plural(t.pecas, 'peça', 'peças'),
    plural(t.volumes, 'volume', 'volumes'),
    ...(t.pallets ? [plural(t.pallets, 'pallet', 'pallets')] : []),
    valor,
  ];
  let inicio: string;
  if (tipo === 'rejeicao' && t.notas === 1) {
    inicio = `NF de venda ${formatarNumeroNota(dados.notas[0].numero)} rejeitada inteira pela Havan`;
  } else if (tipo === 'misto') {
    const porTipo = (['avaria', 'falta', 'rejeicao'] as const)
      .map((tp) => [tp, dados.notas.filter((n) => n.tipo === tp).length] as const)
      .filter(([, n]) => n > 0)
      .map(([tp, n]) => `${n} ${PLURAL_TIPO[tp][n === 1 ? 0 : 1]}`)
      .join(', ');
    inicio = `${t.notas} notas (${porTipo}) ${dados.posterior ? 'enviadas' : 'lançadas'} por ${dados.usuario}`;
    detalhes.splice(0, detalhes.length - 1);
  } else {
    const nome =
      tipo === 'rejeicao' ? 'NF rejeitada' : `NFD de ${ROTULOS_TIPO_NOTA[tipo].toLowerCase()}`;
    const nomes =
      tipo === 'rejeicao' ? 'NFs rejeitadas' : `NFDs de ${ROTULOS_TIPO_NOTA[tipo].toLowerCase()}`;
    const verbo = dados.posterior ? 'enviada' : 'lançada';
    inicio = `${t.notas} ${t.notas === 1 ? nome : nomes} ${t.notas === 1 ? verbo : `${verbo}s`} por ${dados.usuario}`;
  }
  // Sem o espaço não separável da moeda: a prévia aparece em texto puro na caixa de entrada.
  const previa = [inicio, ...detalhes].join(' · ').replace(/\s+/g, ' ');
  return dados.partes.length > 1 ? `Parte 1 de ${dados.partes.length} · ${previa}` : previa;
}

// --- Peças do HTML (copiadas dos protótipos aprovados) ---

const linha = (conteudo: string, padding = '14px 22px 0') =>
  `<tr><td style="padding:${padding}">${conteudo}</td></tr>`;

const caixa = (conteudo: string, fundo = '#F5F6FA', cor = '#1F2937') =>
  linha(
    `<div style="padding:10px 14px;border-radius:10px;background:${fundo};font-size:13px;line-height:20px;color:${cor}">${conteudo}</div>`,
    '10px 22px 0',
  );

export function selo(tipo: TipoNota): string {
  const c = CORES_TIPO[tipo];
  return `<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:${c.fundo};border:1px solid ${c.borda};color:${c.forte};font-size:12px;font-weight:bold;line-height:18px;white-space:nowrap">${ROTULOS_TIPO_NOTA[tipo]}</span>`;
}

function topo(dados: DadosEmailNfd, momento: number): string {
  const referencia = [dados.codigo, `${dataBrasilia(momento)} · ${horaBrasilia(momento)}`]
    .filter(Boolean)
    .join(' · ');
  return `<tr><td style="padding:18px 22px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td valign="middle"><img src="${escaparHtml(dados.imagens.logo)}" width="124" alt="Transben" style="display:block;border:0;width:124px;height:auto"></td>
    <td valign="middle" align="right"><span style="display:inline-block;background:#EEF0F7;color:#17215A;border-radius:999px;padding:4px 12px;font-size:12px;line-height:18px;font-weight:bold;white-space:nowrap">${escaparHtml(referencia)}</span></td>
  </tr></table></td></tr>`;
}

function avisoAmbienteTestes(dados: DadosEmailNfd): string {
  if (!dados.ambienteTestes) return '';
  const { destinatariosReais, redirecionadoPara } = dados.ambienteTestes;
  const seria = destinatariosReais.length
    ? destinatariosReais.join(', ')
    : 'ninguém (sem destinatários)';
  const foi = redirecionadoPara.length
    ? redirecionadoPara.join(', ')
    : 'ninguém: o envio foi só simulado';
  return linha(
    `<div style="padding:10px 14px;border-radius:10px;background:#FFD400;color:#111111;font-size:13px;line-height:20px"><b style="letter-spacing:1px">⚠ AMBIENTE DE TESTES</b><br>Este e-mail <b>não foi enviado</b> aos destinatários reais. Seria para: ${escaparHtml(seria)}. Foi redirecionado para: ${escaparHtml(foi)}</div>`,
  );
}

function linhaFornecedor(dados: DadosEmailNfd): string {
  const partes = [
    `CNPJ ${escaparHtml(formatarCnpj(dados.fornecedor.cnpj))}`,
    `${dados.posterior ? 'Enviado' : 'Lançado'} por <b style="color:#1F2937">${escaparHtml(dados.usuario)}</b>`,
    ...(dados.fornecedor.filial ? [escaparHtml(dados.fornecedor.filial)] : []),
    ...(dados.fornecedor.comerciais.length
      ? [
          `${dados.fornecedor.comerciais.length === 1 ? 'Comercial' : 'Comerciais'}: ${escaparHtml(dados.fornecedor.comerciais.join(', '))}`,
        ]
      : []),
  ];
  return `<div style="font-size:12px;line-height:18px;color:#4B5563;padding-top:8px">${partes.join(' · ')}</div>`;
}

function destaque(dados: DadosEmailNfd): string {
  const t = totais(dados.notas);
  const tipo = tipoDoEmail(dados.notas);
  const rotulo = tipo === 'misto' ? 'Devoluções' : ROTULO_DESTAQUE[tipo];
  const corRotulo = tipo === 'misto' ? '#DB1920' : CORES_TIPO[tipo].forte;
  const resumo = [
    plural(t.notas, 'nota', 'notas'),
    plural(t.pecas, 'peça', 'peças'),
    plural(t.volumes, 'volume', 'volumes'),
    ...(t.pallets ? [plural(t.pallets, 'pallet', 'pallets')] : []),
  ].join(' · ');
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#17215A;border-radius:14px;border-collapse:separate;overflow:hidden"><tr><td style="padding:16px 20px 16px"><span style="display:inline-block;background:${corRotulo};color:#FFFFFF;border-radius:999px;padding:3px 10px;font-size:11px;line-height:16px;font-weight:bold;letter-spacing:.8px;text-transform:uppercase">${rotulo}</span><div style="font-size:16px;line-height:22px;font-weight:bold;color:#FFFFFF;padding-top:10px">${escaparHtml(dados.fornecedor.razaoSocial)}</div><div style="font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:36px;line-height:42px;font-weight:bold;color:#FFFFFF;padding-top:2px">${formatarMoeda(t.valorCentavos)}</div><div style="font-size:13px;line-height:20px;color:#C9D0F2">${resumo}</div></td></tr><tr><td style="height:4px;line-height:4px;font-size:0;background:#DB1920">&nbsp;</td></tr></table>${linhaFornecedor(dados)}`,
  );
}

function abertura(dados: DadosEmailNfd): string {
  const variaveis = Object.fromEntries(
    Object.entries(variaveisDoEmail(dados)).map(([k, v]) => [k, escaparHtml(v)]),
  );
  variaveis.fornecedor = `<b>${variaveis.fornecedor}</b>`;
  const modelo = modeloAbertura(dados);
  // O modelo é texto puro: escapa tudo e só então troca as variáveis (já escapadas).
  const mensagem = dados.mensagem?.trim()
    ? `<div style="font-size:15px;line-height:23px;color:#1F2937;padding-top:10px">${escaparHtml(dados.mensagem.trim()).replace(/\r?\n/g, '<br>')}</div>`
    : '';
  return linha(
    `<div style="font-size:15px;line-height:23px;color:#1F2937">${aplicarVariaveis(escaparHtml(modelo), variaveis)}</div>${mensagem}`,
  );
}

function kpis(dados: DadosEmailNfd): string {
  const t = totais(dados.notas);
  const itens: [string, string][] = [
    [t.notas.toLocaleString('pt-BR'), 'Notas'],
    [t.pecas.toLocaleString('pt-BR'), 'Peças'],
    [t.volumes.toLocaleString('pt-BR'), 'Volumes'],
    [formatarPeso(t.pesoBruto), 'Peso bruto'],
  ];
  const celulas = itens
    .map(
      ([valor, rotulo]) =>
        `<td class="kpi" valign="top" style="padding:4px"><div style="background:#F5F6FA;border-radius:10px;padding:10px 12px"><div style="font-size:17px;line-height:22px;font-weight:bold;color:#17215A;white-space:nowrap">${valor}</div><div style="font-size:11px;line-height:16px;color:#6B7280">${rotulo}</div></div></td>`,
    )
    .join('');
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${celulas}</tr></table>`,
    '12px 18px 0',
  );
}

type Coluna = { titulo: string; alinhar: 'left' | 'right'; classe?: string };

function tabela(colunas: Coluna[], linhas: string[][]): string {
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

/** Subtotal por tipo: só quando o e-mail mistura tipos (requisitos §10.3). */
function subtotalPorTipo(dados: DadosEmailNfd): string {
  if (tipoDoEmail(dados.notas) !== 'misto') return '';
  const linhas = (['falta', 'avaria', 'rejeicao'] as const)
    .map((tipo) => dados.notas.filter((n) => n.tipo === tipo))
    .filter((notas) => notas.length)
    .map((notas) => [
      selo(notas[0].tipo),
      plural(notas.length, 'nota', 'notas'),
      `<b>${formatarMoeda(notas.reduce((s, n) => s + n.valorCentavos, 0))}</b>`,
    ]);
  return tabela(
    [
      { titulo: 'Tipo', alinhar: 'left' },
      { titulo: 'Notas', alinhar: 'left' },
      { titulo: 'Valor', alinhar: 'right' },
    ],
    linhas,
  );
}

function textoAnexosDaNota(anexos: AnexosDaNota): string {
  const partes = [
    ...(anexos.fotos ? [plural(anexos.fotos, 'foto', 'fotos')] : []),
    ...(anexos.comunicados
      ? [anexos.comunicados === 1 ? 'comunicado' : `${anexos.comunicados} comunicados`]
      : []),
    ...(anexos.danfe ? ['DANFE'] : []),
    ...(anexos.xml ? ['XML'] : []),
  ];
  return partes.length ? `anexos: ${partes.join(' · ')}` : '';
}

/** Um bloco por nota (até o limite do Admin; protótipo de 1 nota). */
function blocoNota(nota: NotaDoEmail): string {
  const cor = CORES_TIPO[nota.tipo].forte;
  const origem =
    nota.documento === 'nf-venda'
      ? 'NF de venda rejeitada inteira'
      : [
          nota.nfOrigem ? `NF de origem <b>${nota.nfOrigem}</b>` : null,
          nota.percentualDevolvido != null
            ? `${formatarPercentual(nota.percentualDevolvido)} devolvido`
            : null,
        ]
          .filter(Boolean)
          .join(' · ');
  const linhaOrigem = [origem, `emitida em ${dataBrasilia(nota.emissao)}`]
    .filter(Boolean)
    .join(' · ');
  const motivo = nota.motivo
    ? `<div style="font-size:13px;line-height:20px;color:#1F2937;padding-top:6px"><b>Motivo:</b> ${escaparHtml(nota.motivo)} <span style="font-size:11px;color:#4B5563">· como a Havan escreveu na nota</span></div>`
    : '';
  const observacao = nota.observacoes
    ? `<div style="font-size:13px;line-height:20px;color:#1F2937"><b>Obs. do lançamento:</b> ${escaparHtml(nota.observacoes)}</div>`
    : '';
  const itens = nota.itens.length
    ? `<div style="border-top:1px solid #E3E6EE;margin-top:8px;padding-top:6px">${nota.itens
        .slice(0, 3)
        .map(
          (item) =>
            `<div style="font-size:13px;line-height:20px;color:#1F2937">${escaparHtml(`${item.quantidade.toLocaleString('pt-BR')} ${item.unidade} · ${item.descricao}`.trim())}${item.variacao ? `<span style="color:#4B5563"> · ${escaparHtml(item.variacao)}</span>` : ''}<span style="float:right">${formatarMoeda(Math.round(item.valor * 100))}</span></div>`,
        )
        .join(
          '',
        )}${nota.itens.length > 3 ? `<div style="font-size:12px;color:#4B5563">+ ${plural(nota.itens.length - 3, 'item', 'itens')}</div>` : ''}</div>`
    : '';
  const rodape = [
    volumesComEspecie(nota.volumes, nota.especie),
    formatarPeso(nota.pesoBruto),
    ...(nota.pallets ? [plural(nota.pallets, 'pallet', 'pallets')] : []),
    textoAnexosDaNota(nota.anexos),
  ]
    .filter(Boolean)
    .join(' · ');
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-radius:12px;background:#F5F6FA"><tr>
<td style="width:6px;background:${cor};border-radius:12px 0 0 12px"></td><td style="padding:12px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:16px;font-weight:bold;color:#1F2937">${rotuloNotaEmail(nota)} &nbsp;${selo(nota.tipo)}</td>
<td align="right" style="font-size:16px;font-weight:bold;color:#17215A;white-space:nowrap">${formatarMoeda(nota.valorCentavos)}</td></tr></table>
<div style="font-size:12px;line-height:18px;color:#4B5563;padding-top:4px">${linhaOrigem}</div>${motivo}${observacao}
${itens}
<div style="font-size:12px;line-height:18px;color:#4B5563;padding-top:6px">${rodape}</div>
</td></tr></table>`,
    '10px 22px 0',
  );
}

const semFotos = (nota: NotaDoEmail) => nota.tipo !== 'falta' && nota.anexos.fotos === 0;

/** Tabela compacta (acima do limite de notas; protótipo de 20 notas). */
function tabelaNotas(dados: DadosEmailNfd): string {
  const linhas = dados.notas.map((nota) => {
    const produto = nota.itens.length
      ? `${nota.itens[0].descricao}${nota.itens.length > 1 ? ` +${nota.itens.length - 1}` : ''}`
      : '';
    const origem =
      nota.documento === 'nf-venda' ? 'rejeitada' : nota.nfOrigem ? `NF ${nota.nfOrigem}` : '';
    const detalhe = [origem, produto, nota.tipo === 'rejeicao' ? '' : nota.motivo]
      .filter(Boolean)
      .map(escaparHtml)
      .join(' · ');
    return [
      `<b>${formatarNumeroNota(nota.numero)}</b>${semFotos(nota) ? ' <span title="sem fotos">⚠️</span>' : ''}${detalhe ? `<div style="font-size:12px;color:#4B5563;padding-top:2px">${detalhe}</div>` : ''}`,
      selo(nota.tipo),
      pecas(nota).toLocaleString('pt-BR'),
      `<span style="white-space:nowrap">${formatarMoeda(nota.valorCentavos)}</span>`,
    ];
  });
  return tabela(
    [
      { titulo: 'NFD / NF', alinhar: 'left' },
      { titulo: 'Tipo', alinhar: 'left' },
      { titulo: 'Peças', alinhar: 'right', classe: 'hm' },
      { titulo: 'Valor', alinhar: 'right' },
    ],
    linhas,
  );
}

function resumoAnexos(anexos: Omit<AnexosDaParte, 'notas'>): string {
  return [
    ...(anexos.danfes ? [plural(anexos.danfes, 'DANFE', 'DANFEs')] : []),
    ...(anexos.xmls ? [plural(anexos.xmls, 'XML', 'XMLs')] : []),
    ...(anexos.fotos ? [plural(anexos.fotos, 'foto', 'fotos')] : []),
    ...(anexos.comunicados ? [plural(anexos.comunicados, 'comunicado', 'comunicados')] : []),
  ].join(' · ');
}

function somarPartes(partes: AnexosDaParte[]) {
  return partes.reduce(
    (s, p) => ({
      danfes: s.danfes + p.danfes,
      xmls: s.xmls + p.xmls,
      fotos: s.fotos + p.fotos,
      comunicados: s.comunicados + p.comunicados,
    }),
    { danfes: 0, xmls: 0, fotos: 0, comunicados: 0 },
  );
}

function caixaEmAnexo(dados: DadosEmailNfd, detalhada: boolean): string {
  const dividido = dados.partes.length > 1;
  if (detalhada && !dividido) return '';
  const lista = resumoAnexos(somarPartes(dados.partes));
  if (!lista && !dividido) return '';
  const divisao = dividido
    ? `<br><span style="color:#4B5563">Por causa do tamanho, os anexos foram divididos: esta é a <b>parte 1 de ${dados.partes.length}</b>. ${dados.partes.length === 2 ? 'A parte 2 chega' : 'As demais partes chegam'} como resposta nesta mesma conversa.</span>`
    : '';
  return caixa(`📎 <b>Em anexo:</b> ${lista || 'nenhum arquivo'}${divisao}`);
}

function caixaObservacoes(dados: DadosEmailNfd, detalhada: boolean): string {
  const textos: string[] = [];
  if (dados.notas.some((n) => n.tipo === 'falta'))
    textos.push(escaparHtml(dados.modelo.observacaoFalta));
  if (!detalhada) {
    const comObservacao = dados.notas.filter((n) => n.observacoes);
    const distintas = new Set(comObservacao.map((n) => n.observacoes));
    if (distintas.size === 1 && comObservacao.length === dados.notas.length) {
      textos.push(escaparHtml(comObservacao[0].observacoes));
    } else {
      textos.push(
        ...comObservacao.map((n) => `${rotuloNotaEmail(n)}: ${escaparHtml(n.observacoes)}`),
      );
    }
  }
  return textos.length ? caixa(`<b>Observações:</b> ${textos.join('<br>')}`) : '';
}

function assinatura(dados: DadosEmailNfd): string {
  const conteudo = dados.imagens.assinatura
    ? `<img src="${escaparHtml(dados.imagens.assinatura)}" alt="Assinatura de ${escaparHtml(dados.usuario)}" style="display:block;border:0;max-width:280px;height:auto">`
    : `<div style="font-size:14px;line-height:20px;color:#1F2937"><b>${escaparHtml(dados.usuario)}</b></div>`;
  return linha(conteudo, '20px 22px 0');
}

function rodape(dados: DadosEmailNfd): string {
  const texto = escaparHtml(dados.modelo.rodape).replace(
    /RMS · Controle de Devoluções Transben/,
    '<b>$&</b>',
  );
  return `<tr><td align="center" style="padding:22px 22px 22px;font-size:11px;line-height:17px;color:#9CA3AF">${texto}</td></tr>`;
}

function documento(assunto: string, previa: string, linhas: string): string {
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

/** Texto puro (versão sem HTML, para quem lê assim e para os filtros de spam). */
function textoPuro(dados: DadosEmailNfd, previa: string): string {
  const variaveis = variaveisDoEmail(dados);
  const modelo = modeloAbertura(dados);
  const linhas = [
    ...(dados.ambienteTestes
      ? [
          `AMBIENTE DE TESTES: este e-mail não foi enviado aos destinatários reais (${dados.ambienteTestes.destinatariosReais.join(', ') || 'nenhum'}).`,
          '',
        ]
      : []),
    aplicarVariaveis(modelo, variaveis),
    ...(dados.mensagem?.trim() ? ['', dados.mensagem.trim()] : []),
    '',
    previa,
    '',
    ...dados.notas.map(
      (n) =>
        `${rotuloNotaEmail(n)} · ${ROTULOS_TIPO_NOTA[n.tipo]} · ${formatarMoeda(n.valorCentavos)}${n.motivo ? ` · ${n.motivo}` : ''}`,
    ),
    '',
    dados.usuario,
    '',
    dados.modelo.rodape,
  ];
  return linhas.join('\n').replace(/\u00a0/g, ' ');
}

/**
 * E-mail de NFD de um fornecedor (parte 1): assunto, texto de prévia, HTML e texto puro.
 * Até `notasDetalhadas` notas mostra um bloco por nota; acima, a tabela compacta.
 */
export function montarEmailNfd(dados: DadosEmailNfd, notasDetalhadas: number): EmailMontado {
  if (!dados.notas.length) throw new Error('O e-mail precisa de pelo menos uma nota.');
  const assunto = assuntoEmailNfd(dados);
  const previa = previaDaParte1(dados);
  const detalhada = dados.notas.length <= notasDetalhadas;
  const semFotosLista = dados.notas.filter(semFotos);
  if (dados.visual === 'simples') {
    return {
      assunto,
      previa,
      html: documento(assunto, previa, linhasSimples(dados, detalhada)),
      texto: textoPuro(dados, previa),
    };
  }
  const linhas = [
    topo(dados, dados.momento),
    avisoAmbienteTestes(dados),
    destaque(dados),
    abertura(dados),
    kpis(dados),
    subtotalPorTipo(dados),
    detalhada ? dados.notas.map(blocoNota).join('') : tabelaNotas(dados),
    semFotosLista.length
      ? caixa(
          `⚠️ <b>Sem fotos:</b> ${semFotosLista.map(rotuloNotaEmail).join(', ')}`,
          '#FFF7E6',
          '#92400E',
        )
      : '',
    caixaEmAnexo(dados, detalhada),
    caixaObservacoes(dados, detalhada),
    assinatura(dados),
    rodape(dados),
  ].join('\n');
  return {
    assunto,
    previa,
    html: documento(assunto, previa, linhas),
    texto: textoPuro(dados, previa),
  };
}

function faixaNotas(numeros: number[]): string {
  if (!numeros.length) return '';
  const ordenados = [...numeros].sort((a, b) => a - b).map(formatarNumeroNota);
  return ordenados.length === 1
    ? ` (nota ${ordenados[0]})`
    : ` (notas ${ordenados[0]} a ${ordenados[ordenados.length - 1]})`;
}

/**
 * Parte 2 em diante do e-mail dividido (rodada 6, "NFD parte 2/2"): sai como resposta na mesma
 * conversa, com o restante dos anexos. `momentoParte1` é quando a parte 1 foi escrita.
 */
export function montarParteSeguinte(
  dados: DadosEmailNfd,
  parte: number,
  momentoParte1: number,
): EmailMontado {
  const total = dados.partes.length;
  const assunto = `Re: ${assuntoEmailNfd(dados)}`;
  const tipo = tipoDoEmail(dados.notas);
  const nome = tipo === 'misto' ? 'Devoluções' : ROTULO_DESTAQUE[tipo];
  const umaNota = dados.notas.length === 1;
  const dasNotas = umaNota ? 'da nota' : `das ${dados.notas.length} notas`;
  const previa = `Parte ${parte} de ${total} · continuação dos anexos ${dasNotas} de devolução`;
  const desta = dados.partes[parte - 1];
  const outras = dados.partes
    .map((p, i) => ({ p, numero: i + 1 }))
    .filter(({ numero }) => numero !== parte)
    .map(
      ({ p, numero }) =>
        `Na parte ${numero}: ${resumoAnexos(p) || 'nenhum arquivo'}${faixaNotas(p.notas)}`,
    );
  const variaveis = variaveisDoEmail(dados);
  const aberturaParte1 = aplicarVariaveis(modeloAbertura(dados), variaveis);
  const linhas = [
    dados.visual === 'simples' ? topoSimples(dados) : topo(dados, dados.momento),
    avisoAmbienteTestes(dados),
    linha(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#17215A;border-radius:14px;border-collapse:separate;overflow:hidden"><tr><td style="padding:16px 20px 16px"><span style="display:inline-block;background:#3B509E;color:#FFFFFF;border-radius:999px;padding:3px 10px;font-size:11px;line-height:16px;font-weight:bold;letter-spacing:.8px;text-transform:uppercase">${nome} · parte ${parte} de ${total}</span><div style="font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:30px;line-height:36px;font-weight:bold;color:#FFFFFF;padding-top:8px">${escaparHtml(dados.fornecedor.razaoSocial)}</div><div style="font-size:13px;line-height:20px;color:#C9D0F2;padding-top:2px">CNPJ ${escaparHtml(formatarCnpj(dados.fornecedor.cnpj))} · continuação do e-mail anterior</div></td></tr><tr><td style="height:4px;line-height:4px;font-size:0;background:#DB1920">&nbsp;</td></tr></table>`,
    ),
    linha(
      `<div style="font-size:15px;line-height:23px;color:#1F2937">Este e-mail traz <b>o restante dos anexos</b> ${dasNotas} ${umaNota ? 'enviada' : 'enviadas'} na parte 1. O resumo das notas está no e-mail anterior desta conversa.</div>`,
    ),
    caixa(
      `📎 <b>Nesta parte:</b> ${resumoAnexos(desta) || 'nenhum arquivo'}${faixaNotas(desta.notas)}<br><span style="color:#4B5563">${outras.map(escaparHtml).join('<br>')}</span>`,
    ),
    linha(
      `<div style="border-left:3px solid #D5D9E4;padding:6px 0 6px 12px;font-size:12px;line-height:18px;color:#6B7280"><b>Em ${dataBrasilia(momentoParte1)} ${horaBrasilia(momentoParte1)}, ${escaparHtml(dados.usuario)} escreveu:</b><br>${escaparHtml(aberturaParte1.length > 90 ? `${aberturaParte1.slice(0, 90).trimEnd()}…` : aberturaParte1)}</div>`,
      '18px 22px 0',
    ),
    assinatura(dados),
    rodape(dados),
  ].join('\n');
  const texto = [
    previa,
    '',
    `Nesta parte: ${resumoAnexos(desta)}`,
    ...outras,
    '',
    dados.usuario,
  ].join('\n');
  return { assunto, previa, html: documento(assunto, previa, linhas), texto };
}

// --- Visual "simples" (o mesmo padrão dos cartões, com menos caixas e repetições) ---

/** Cor do tipo sobre a faixa azul. */
const COR_TIPO_NA_FAIXA: Record<TipoNota, string> = {
  falta: '#93C5FD',
  avaria: '#FCD34D',
  rejeicao: '#FCA5A5',
};

/** Tipo em texto pequeno colorido (no lugar do selo), só nos e-mails com tipos diferentes. */
const rotuloTipo = (tipo: TipoNota) =>
  `<span style="font-size:11px;font-weight:bold;color:${CORES_TIPO[tipo].forte}">${ROTULOS_TIPO_NOTA[tipo]}</span>`;

function topoSimples(dados: DadosEmailNfd): string {
  const referencia = [
    dados.codigo,
    `${dataBrasilia(dados.momento)} · ${horaBrasilia(dados.momento)}`,
  ]
    .filter(Boolean)
    .join(' · ');
  return `<tr><td style="padding:20px 22px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td valign="middle"><img src="${escaparHtml(dados.imagens.logo)}" width="124" alt="Transben" style="display:block;border:0;width:124px;height:auto"></td>
    <td valign="middle" align="right" style="font-size:12px;line-height:18px;color:#6B7280;white-space:nowrap">${escaparHtml(referencia)}</td>
  </tr></table></td></tr>`;
}

/** Faixa azul com o tipo, o fornecedor, o valor total e os números (sem os quadros). */
function destaqueSimples(dados: DadosEmailNfd): string {
  const t = totais(dados.notas);
  const tipo = tipoDoEmail(dados.notas);
  let rotulo: string;
  if (tipo === 'misto') {
    const porTipo = (['avaria', 'falta', 'rejeicao'] as const)
      .map((tp) => [tp, dados.notas.filter((n) => n.tipo === tp).length] as const)
      .filter(([, n]) => n > 0)
      .map(([tp, n]) => `${n} ${PLURAL_TIPO[tp][n === 1 ? 0 : 1]}`);
    const ultimo = porTipo.pop();
    rotulo = `Devoluções · ${porTipo.length ? `${porTipo.join(', ')} e ${ultimo}` : ultimo}`;
  } else {
    rotulo = ROTULO_DESTAQUE[tipo];
  }
  const corRotulo = tipo === 'misto' ? '#FFFFFF' : COR_TIPO_NA_FAIXA[tipo];
  const resumo = [
    plural(t.notas, 'nota', 'notas'),
    plural(t.pecas, 'peça', 'peças'),
    plural(t.volumes, 'volume', 'volumes'),
    ...(t.pallets ? [plural(t.pallets, 'pallet', 'pallets')] : []),
    formatarPeso(t.pesoBruto),
  ].join(' · ');
  // Subtotal por tipo: só quando o e-mail mistura tipos (requisitos §10.3).
  const subtotal =
    tipo === 'misto'
      ? `<div style="font-size:13px;line-height:20px;color:#C9D0F2">${(
          ['avaria', 'falta', 'rejeicao'] as const
        )
          .map((tp) => dados.notas.filter((n) => n.tipo === tp))
          .filter((notas) => notas.length)
          .map(
            (notas) =>
              `${ROTULOS_TIPO_NOTA[notas[0].tipo]} ${formatarMoeda(notas.reduce((s, n) => s + n.valorCentavos, 0))}`,
          )
          .join(' · ')}</div>`
      : '';
  const fornecedor = [
    `CNPJ ${escaparHtml(formatarCnpj(dados.fornecedor.cnpj))}`,
    ...(dados.fornecedor.filial ? [escaparHtml(dados.fornecedor.filial)] : []),
    ...(dados.fornecedor.comerciais.length
      ? [
          `${dados.fornecedor.comerciais.length === 1 ? 'Comercial' : 'Comerciais'}: ${escaparHtml(dados.fornecedor.comerciais.join(', '))}`,
        ]
      : []),
  ].join(' · ');
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#17215A;border-radius:14px;border-collapse:separate;overflow:hidden"><tr><td style="padding:18px 22px"><div style="font-size:12px;line-height:16px;font-weight:bold;letter-spacing:.8px;text-transform:uppercase;color:${corRotulo}">${rotulo}</div><div style="font-size:16px;line-height:22px;font-weight:bold;color:#FFFFFF;padding-top:6px">${escaparHtml(dados.fornecedor.razaoSocial)}</div><div style="font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:36px;line-height:42px;font-weight:bold;color:#FFFFFF">${formatarMoeda(t.valorCentavos)}</div><div style="font-size:13px;line-height:20px;color:#C9D0F2">${resumo}</div>${subtotal}</td></tr><tr><td style="height:4px;line-height:4px;font-size:0;background:#DB1920">&nbsp;</td></tr></table><div style="font-size:12px;line-height:18px;color:#6B7280;padding-top:8px">${fornecedor}</div>`,
    '16px 22px 0',
  );
}

/** "NFO 2002 · emitida em 18/09/2026" (sem o percentual devolvido). */
function origemSimples(nota: NotaDoEmail): string {
  return [
    nota.documento === 'nf-venda'
      ? 'NF de venda rejeitada inteira'
      : nota.nfOrigem
        ? `NFO ${nota.nfOrigem}`
        : null,
    `emitida em ${dataBrasilia(nota.emissao)}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Cartão da nota: só o contorno; anexos e peso ficam no fim do e-mail e no total. */
function blocoNotaSimples(nota: NotaDoEmail, mostrarTipo: boolean): string {
  const motivo = nota.motivo
    ? `<div style="font-size:14px;line-height:21px;color:#1F2937;padding-top:10px"><b>Motivo:</b> ${escaparHtml(nota.motivo)}</div>`
    : '';
  const observacao = nota.observacoes
    ? `<div style="font-size:14px;line-height:21px;color:#1F2937;${motivo ? '' : 'padding-top:10px'}"><b>Obs.:</b> ${escaparHtml(nota.observacoes)}</div>`
    : '';
  const itens = nota.itens.length
    ? `<div style="font-size:13px;line-height:20px;color:#4B5563;padding-top:10px">${nota.itens
        .slice(0, 3)
        .map((item) =>
          escaparHtml(
            [
              `${item.quantidade.toLocaleString('pt-BR')} ${item.unidade}`,
              item.descricao,
              item.variacao,
            ]
              .filter((parte) => parte.trim())
              .join(' · '),
          ),
        )
        .join(
          '<br>',
        )}${nota.itens.length > 3 ? `<br>+ ${plural(nota.itens.length - 3, 'item', 'itens')}` : ''}</div>`
    : '';
  const carga = [
    volumesComEspecie(nota.volumes, nota.especie),
    ...(nota.pallets ? [plural(nota.pallets, 'pallet', 'pallets')] : []),
  ].join(' · ');
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E5E7EB;border-radius:12px;border-collapse:separate"><tr><td style="padding:14px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:16px;line-height:22px;font-weight:bold;color:#1F2937">${rotuloNotaEmail(nota)}${mostrarTipo ? ` &nbsp;${rotuloTipo(nota.tipo)}` : ''}</td>
<td align="right" style="font-size:16px;line-height:22px;font-weight:bold;color:#17215A;white-space:nowrap">${formatarMoeda(nota.valorCentavos)}</td></tr></table>
<div style="font-size:12px;line-height:18px;color:#6B7280;padding-top:2px">${origemSimples(nota)}</div>${motivo}${observacao}${itens}
<div style="font-size:12px;line-height:18px;color:#6B7280;padding-top:2px">${carga}</div>
</td></tr></table>`,
    '12px 22px 0',
  );
}

/** Tabela das muitas notas: só divisórias, tipo ao lado do número e total no fim. */
function tabelaNotasSimples(dados: DadosEmailNfd): string {
  const borda = 'border-bottom:1px solid #F0F1F4';
  const titulo = (texto: string, alinhar: 'left' | 'right', extra = '') =>
    `<th align="${alinhar}"${extra} style="padding:0 6px 6px;font-size:11px;color:#9CA3AF;font-weight:normal;border-bottom:1px solid #E5E7EB">${texto}</th>`;
  const linhas = dados.notas
    .map((nota) => {
      const produto = nota.itens.length
        ? `${nota.itens[0].descricao}${nota.itens.length > 1 ? ` +${nota.itens.length - 1}` : ''}`
        : '';
      const origem =
        nota.documento === 'nf-venda' ? 'rejeitada' : nota.nfOrigem ? `NFO ${nota.nfOrigem}` : '';
      const detalhe = [origem, produto, nota.tipo === 'rejeicao' ? '' : nota.motivo]
        .filter(Boolean)
        .map(escaparHtml)
        .join(' · ');
      return `<tr><td style="padding:9px 6px;${borda}"><b>${formatarNumeroNota(nota.numero)}</b>${semFotos(nota) ? ' <span title="sem fotos">⚠️</span>' : ''} ${rotuloTipo(nota.tipo)}${detalhe ? `<div style="font-size:12px;color:#6B7280">${detalhe}</div>` : ''}</td><td align="right" valign="top" class="hm" style="padding:9px 6px;${borda}">${pecas(nota).toLocaleString('pt-BR')}</td><td align="right" valign="top" style="padding:9px 6px;${borda};white-space:nowrap">${formatarMoeda(nota.valorCentavos)}</td></tr>`;
    })
    .join('');
  const total = formatarMoeda(totais(dados.notas).valorCentavos);
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;line-height:19px;color:#1F2937"><tr>${titulo('NFD / NF', 'left')}${titulo('Peças', 'right', ' class="hm"')}${titulo('Valor', 'right')}</tr>${linhas}<tr><td align="right" style="padding:10px 6px;font-weight:bold">Total</td><td class="hm"></td><td align="right" style="padding:10px 6px;font-weight:bold;color:#17215A;white-space:nowrap">${total}</td></tr></table>`,
    '14px 22px 0',
  );
}

const textoSimples = (conteudo: string, padding = '14px 22px 0') =>
  linha(`<div style="font-size:13px;line-height:21px;color:#4B5563">${conteudo}</div>`, padding);

/** Anexos (uma vez só, para o e-mail todo), aviso de notas sem fotos e observações. */
function finalSimples(dados: DadosEmailNfd, detalhada: boolean): string {
  const total = dados.partes.length;
  const lista = resumoAnexos(somarPartes(dados.partes));
  const anexos = [
    ...(lista || total > 1 ? [`📎 Em anexo: ${lista || 'nenhum arquivo'}`] : []),
    ...(total > 1
      ? [
          `Por causa do tamanho, os anexos foram divididos: esta é a <b>parte 1 de ${total}</b>. ${total === 2 ? 'A parte 2 chega' : 'As demais partes chegam'} como resposta nesta mesma conversa.`,
        ]
      : []),
  ];
  const semFotosLista = dados.notas.filter(semFotos);
  const avisos = [
    ...anexos,
    ...(semFotosLista.length
      ? [
          `<span style="color:#B45309">⚠️ Sem fotos: ${semFotosLista.map(rotuloNotaEmail).join(', ')}</span>`,
        ]
      : []),
  ];
  const observacoes: string[] = [];
  if (dados.notas.some((n) => n.tipo === 'falta'))
    observacoes.push(escaparHtml(dados.modelo.observacaoFalta));
  // Nos cartões, a observação de cada nota já está no cartão.
  if (!detalhada) {
    const comObservacao = dados.notas.filter((n) => n.observacoes);
    const distintas = new Set(comObservacao.map((n) => n.observacoes));
    if (distintas.size === 1 && comObservacao.length === dados.notas.length) {
      observacoes.push(escaparHtml(comObservacao[0].observacoes));
    } else {
      observacoes.push(
        ...comObservacao.map((n) => `${rotuloNotaEmail(n)}: ${escaparHtml(n.observacoes)}`),
      );
    }
  }
  return [
    avisos.length ? textoSimples(avisos.join('<br>')) : '',
    observacoes.length ? textoSimples(observacoes.join('<br>'), '12px 22px 0') : '',
  ].join('');
}

function linhasSimples(dados: DadosEmailNfd, detalhada: boolean): string {
  const misto = tipoDoEmail(dados.notas) === 'misto';
  return [
    topoSimples(dados),
    avisoAmbienteTestes(dados),
    destaqueSimples(dados),
    abertura(dados),
    detalhada
      ? dados.notas.map((nota) => blocoNotaSimples(nota, misto)).join('')
      : tabelaNotasSimples(dados),
    finalSimples(dados, detalhada),
    assinatura(dados),
    rodape(dados),
  ].join('\n');
}
