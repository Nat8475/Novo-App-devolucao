import type { TipoNota } from '../alertas';
import { formatarCnpj } from '../cnpj';
import type { Configuracao } from '../configuracoes';
import { formatarMoeda, formatarNumeroNota } from '../formatacao';
import { diaCompleto, diaCurto, formatarFrota } from '../transferencias';
import { aplicarVariaveis, dataBrasilia, selo, type EmailMontado } from './modelo-nfd';
import {
  abertura,
  assinatura,
  avisoAmbienteTestes,
  avisoTestesTexto,
  botao,
  caixa,
  citacao,
  dados as paresDados,
  destaque,
  documento,
  escaparHtml,
  kpis,
  plural,
  rodape,
  semNbsp,
  tabela,
  textoHtml,
  topo,
  type AmbienteTestesEmail,
  type ImagensEmail,
} from './pecas';

/**
 * E-mail de transferência e as respostas na mesma conversa (requisitos §9.2 e §9.3; protótipos
 * `docs/prototipos/rodada-4/emails/`): transferência programada, reagendamento, cancelamento,
 * entrega e o lembrete à filial. Regra pura: a prévia da tela e o e-mail enviado são iguais.
 */

export type ConfigEmailTransferencia = Configuracao<'emailTransferencia'>;

export type NotaDaTransferenciaEmail = {
  numero: number;
  documento: 'nfd' | 'nf-venda';
  tipo: TipoNota;
  nfOrigem: number | null;
  volumes: number;
  pallets: number | null;
  valorCentavos: number;
};

/** O que a transferência tem: base do e-mail e das respostas. */
export type TransferenciaDoEmail = {
  /** `TR-000124`. */
  codigo: string;
  fornecedor: { razaoSocial: string; cnpj: string; comerciais: string[] };
  /** "F2 – Itajaí", ou null quando a Matriz entrega direto. */
  filial: string | null;
  /** `AAAA-MM-DD`. */
  agendadaPara: string;
  motorista: string;
  frota: string[];
  tipoFrete: string;
  freteCentavos: number | null;
  transportadora: string;
  pedido: string;
  pallets: number | null;
  observacoes: string;
  notas: NotaDaTransferenciaEmail[];
};

export type AnexosTransferencia = {
  danfes: number;
  xmls: number;
  fotos: number;
  comunicados: number;
};

type Comum = {
  momento: number;
  /** Quem envia. */
  usuario: string;
  mensagem: string;
  ambienteTestes: AmbienteTestesEmail | null;
  imagens: ImagensEmail;
  /** Rodapé dos e-mails (o mesmo do e-mail de NFD). */
  rodape: string;
};

export type DadosEmailTransferencia = Comum & {
  transferencia: TransferenciaDoEmail;
  /** Assunto escrito na tela; vazio = o do modelo. */
  assunto?: string;
  anexos: AnexosTransferencia;
  /** Link para a filial confirmar a entrega (requisitos §9.4). */
  link: { url: string; expiraEm: number } | null;
  modelo: ConfigEmailTransferencia['modelo'];
};

export type EventoTransferencia =
  | {
      tipo: 'reagendamento';
      /** `AAAA-MM-DD`. */
      de: string;
      para: string;
      motivo: string;
      trocouVeiculo: boolean;
    }
  | { tipo: 'cancelamento'; motivo: string; notas: number }
  | {
      tipo: 'entrega';
      entregueEm: string;
      recebedor: string;
      /** "Filial 2 – Itajaí, pelo link" quando veio da confirmação da filial. */
      confirmacao: string | null;
      observacao: string;
      anexos: { canhotos: number; comunicados: number };
    }
  | { tipo: 'lembrete'; link: { url: string; expiraEm: number } };

/**
 * O lembrete sai pela tarefa agendada, que não conhece o endereço do sistema nem o token (só o
 * hash fica no banco): sem `url`, ele aponta para o e-mail da transferência, na mesma conversa.
 */
const LEMBRETE_SEM_LINK = 'O link para confirmar a entrega está no primeiro e-mail desta conversa.';

export type TipoResposta = EventoTransferencia['tipo'];

export type DadosRespostaTransferencia = Comum & {
  transferencia: TransferenciaDoEmail;
  /** Assunto da conversa, sem o "Re: ". */
  assuntoConversa: string;
  /** Mensagem citada: a do e-mail da transferência (null = sem e-mail anterior). */
  original: { momento: number; usuario: string } | null;
  evento: EventoTransferencia;
  /** Texto de abertura do modelo (Admin), com variáveis. */
  textoAbertura: string;
};

const totais = (notas: NotaDaTransferenciaEmail[]) => ({
  volumes: notas.reduce((s, n) => s + n.volumes, 0),
  pallets: notas.reduce((s, n) => s + (n.pallets ?? 0), 0),
  valorCentavos: notas.reduce((s, n) => s + n.valorCentavos, 0),
});

const nfds = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'NFD' : 'NFDs'}`;

/** Pallets da transferência: o digitado, ou a soma das notas. */
const palletsDe = (t: TransferenciaDoEmail) => t.pallets ?? totais(t.notas).pallets;

/** Variáveis dos textos (`VARIAVEIS_EMAIL_TRANSFERENCIA`). */
export function variaveisTransferencia(
  t: TransferenciaDoEmail,
  usuario: string,
): Record<string, string> {
  return {
    codigo: t.codigo,
    fornecedor: t.fornecedor.razaoSocial,
    cnpj: formatarCnpj(t.fornecedor.cnpj),
    nfds: nfds(t.notas.length),
    data: diaCurto(t.agendadaPara),
    filial: t.filial ?? '',
    motorista: t.motorista,
    frota: formatarFrota(t.frota),
    valor_total: formatarMoeda(totais(t.notas).valorCentavos),
    usuario,
  };
}

/** Assunto sem os prefixos "[TESTE] " e "Re: ". */
const semPrefixos = (assunto: string) => assunto.replace(/^(\[TESTE\] |Re: )+/, '');

const comTeste = (assunto: string, ambiente: AmbienteTestesEmail | null) =>
  ambiente && !assunto.startsWith('[TESTE]') ? `[TESTE] ${assunto}` : assunto;

/** Assunto do modelo: "Transferência TR-000124 · Fornecedor · 2 NFDs · 10/10". */
export function assuntoTransferencia(
  t: TransferenciaDoEmail,
  modelo: ConfigEmailTransferencia['modelo'],
  usuario: string,
): string {
  return aplicarVariaveis(modelo.assunto, variaveisTransferencia(t, usuario))
    .replace(/\s+/g, ' ')
    .replace(/ · (?= · |$)/g, '')
    .trim();
}

function linhaFornecedor(t: TransferenciaDoEmail): string {
  const c = t.fornecedor.comerciais;
  return [
    `CNPJ ${escaparHtml(formatarCnpj(t.fornecedor.cnpj))}`,
    ...(c.length
      ? [`${c.length === 1 ? 'Comercial' : 'Comerciais'}: ${escaparHtml(c.join(', '))}`]
      : []),
  ].join(' · ');
}

function textoAnexos(a: AnexosTransferencia): string {
  return [
    ...(a.comunicados ? [plural(a.comunicados, 'comunicado de retorno', 'comunicados')] : []),
    ...(a.danfes ? [plural(a.danfes, 'DANFE', 'DANFEs')] : []),
    ...(a.xmls ? [plural(a.xmls, 'XML', 'XMLs')] : []),
    ...(a.fotos ? [plural(a.fotos, 'foto', 'fotos')] : []),
  ].join(' · ');
}

function previaTransferencia(t: TransferenciaDoEmail): string {
  const pallets = palletsDe(t);
  return semNbsp(
    [
      `${nfds(t.notas.length)} ${t.notas.length === 1 ? 'sai' : 'saem'} em ${diaCurto(t.agendadaPara)}${t.filial ? ` pela ${t.filial}` : ''}`,
      ...(t.frota.some(Boolean) ? [`frota ${formatarFrota(t.frota)}`] : []),
      plural(totais(t.notas).volumes, 'volume', 'volumes'),
      ...(pallets ? [plural(pallets, 'pallet', 'pallets')] : []),
    ].join(' · '),
  );
}

function tabelaNotas(t: TransferenciaDoEmail): string {
  return tabela(
    [
      { titulo: 'NFD', alinhar: 'left' },
      { titulo: 'Tipo', alinhar: 'left' },
      { titulo: 'Vol.', alinhar: 'right', classe: 'hm' },
      { titulo: 'Plts', alinhar: 'right', classe: 'hm' },
      { titulo: 'Valor', alinhar: 'right' },
    ],
    t.notas.map((n) => [
      `<b>${formatarNumeroNota(n.numero)}</b>${n.nfOrigem ? `<div style="font-size:12px;color:#4B5563">NF ${formatarNumeroNota(n.nfOrigem)}</div>` : ''}`,
      selo(n.tipo),
      n.volumes.toLocaleString('pt-BR'),
      n.pallets ? n.pallets.toLocaleString('pt-BR') : '—',
      `<span style="white-space:nowrap">${formatarMoeda(n.valorCentavos)}</span>`,
    ]),
  );
}

/** E-mail da transferência programada (rodada 4, "e-mail de transferência"). */
export function montarEmailTransferencia(d: DadosEmailTransferencia): EmailMontado {
  const t = d.transferencia;
  if (!t.notas.length) throw new Error('A transferência precisa de pelo menos uma nota.');
  const assunto = comTeste(
    d.assunto?.trim() || assuntoTransferencia(t, d.modelo, d.usuario),
    d.ambienteTestes,
  );
  const previa = previaTransferencia(t);
  const soma = totais(t.notas);
  const pallets = palletsDe(t);
  const variaveis = variaveisTransferencia(t, d.usuario);
  const variaveisHtml = Object.fromEntries(
    Object.entries(variaveis).map(([k, v]) => [k, escaparHtml(v)]),
  );
  variaveisHtml.filial = `<b>${variaveisHtml.filial}</b>`;
  const modeloAbertura = t.filial ? d.modelo.abertura : d.modelo.aberturaSemFilial;
  const anexos = textoAnexos(d.anexos);
  const linhas = [
    topo(d.imagens.logo, t.codigo, d.momento),
    avisoAmbienteTestes(d.ambienteTestes),
    destaque({
      rotulo: 'Transferência programada',
      titulo: t.fornecedor.razaoSocial,
      grande: `Sai em ${diaCurto(t.agendadaPara)}`,
      resumo: semNbsp(
        [
          t.filial ? `pela ${t.filial}` : 'pela Matriz',
          nfds(t.notas.length),
          plural(soma.volumes, 'volume', 'volumes'),
          ...(pallets ? [plural(pallets, 'pallet', 'pallets')] : []),
          formatarMoeda(soma.valorCentavos),
        ].join(' · '),
      ),
      abaixo: linhaFornecedor(t),
    }),
    abertura(aplicarVariaveis(escaparHtml(modeloAbertura), variaveisHtml), d.mensagem),
    kpis([
      [diaCurto(t.agendadaPara), 'Agendada'],
      [String(t.notas.length), 'Notas'],
      [soma.volumes.toLocaleString('pt-BR'), 'Volumes'],
      [pallets.toLocaleString('pt-BR'), 'Pallets'],
    ]),
    paresDados([
      ['Filial que entrega', escaparHtml(t.filial ?? 'Nenhuma · sai da Matriz')],
      ['Motorista', escaparHtml(t.motorista)],
      ['Frota', escaparHtml(formatarFrota(t.frota))],
      [
        'Frete',
        escaparHtml(
          `${t.tipoFrete}${t.freteCentavos != null ? ` · ${formatarMoeda(t.freteCentavos)}` : ''}`,
        ),
      ],
      ['Transportadora', escaparHtml(t.transportadora)],
      ['Nº do pedido', escaparHtml(t.pedido)],
    ]),
    tabelaNotas(t),
    t.observacoes ? caixa(`<b>Observações:</b> ${textoHtml(t.observacoes)}`) : '',
    anexos ? caixa(`📎 <b>Em anexo:</b> ${anexos}`) : '',
    ...(d.link
      ? [
          caixa(
            `<b>Filial:</b> depois da entrega, use o botão abaixo para enviar a foto do canhoto e do comunicado assinados. O link vale até ${dataBrasilia(d.link.expiraEm)}.`,
            '#EEF0F7',
          ),
          botao(d.link.url, 'Confirmar entrega desta transferência'),
        ]
      : []),
    assinatura(d.usuario, d.imagens.assinatura),
    rodape(d.rodape),
  ].join('\n');
  const texto = [
    ...avisoTestesTexto(d.ambienteTestes),
    aplicarVariaveis(modeloAbertura, variaveis),
    ...(d.mensagem.trim() ? ['', d.mensagem.trim()] : []),
    '',
    previa,
    '',
    ...t.notas.map(
      (n) =>
        `NFD ${formatarNumeroNota(n.numero)} · ${n.volumes} vol. · ${formatarMoeda(n.valorCentavos)}`,
    ),
    ...(anexos ? ['', `Em anexo: ${anexos}`] : []),
    ...(d.link
      ? [
          '',
          `Filial, confirme a entrega por este link (vale até ${dataBrasilia(d.link.expiraEm)}): ${d.link.url}`,
        ]
      : []),
    '',
    d.usuario,
    '',
    d.rodape,
  ];
  return {
    assunto,
    previa,
    html: documento(assunto, previa, linhas),
    texto: semNbsp(texto.join('\n')),
  };
}

/**
 * Parte 2 em diante, quando os anexos passam do tamanho de uma mensagem: resposta na mesma
 * conversa só com o restante dos arquivos (como no e-mail de NFD).
 */
export function montarContinuacaoTransferencia(d: {
  assunto: string;
  transferencia: TransferenciaDoEmail;
  momento: number;
  usuario: string;
  parte: number;
  total: number;
  anexos: AnexosTransferencia;
  ambienteTestes: AmbienteTestesEmail | null;
  imagens: ImagensEmail;
  rodape: string;
}): EmailMontado {
  const t = d.transferencia;
  const assunto = comTeste(`Re: ${semPrefixos(d.assunto)}`, d.ambienteTestes);
  const previa = `Parte ${d.parte} de ${d.total} · continuação dos anexos da ${t.codigo}`;
  const lista = textoAnexos(d.anexos) || 'nenhum arquivo';
  const linhas = [
    topo(d.imagens.logo, t.codigo, d.momento),
    avisoAmbienteTestes(d.ambienteTestes),
    destaque({
      rotulo: `Parte ${d.parte} de ${d.total}`,
      corRotulo: '#3B509E',
      titulo: t.fornecedor.razaoSocial,
      resumo: `${t.codigo} · continuação do e-mail anterior`,
    }),
    abertura(
      'Este e-mail traz <b>o restante dos anexos</b>. Os dados da transferência estão no e-mail anterior desta conversa.',
    ),
    caixa(`📎 <b>Nesta parte:</b> ${lista}`),
    assinatura(d.usuario, d.imagens.assinatura),
    rodape(d.rodape),
  ].join('\n');
  return {
    assunto,
    previa,
    html: documento(assunto, previa, linhas),
    texto: [previa, '', `Nesta parte: ${lista}`, '', d.usuario].join('\n'),
  };
}

const ROTULO_EVENTO: Record<TipoResposta, string> = {
  reagendamento: 'Reagendamento',
  cancelamento: 'Cancelamento',
  entrega: 'Entrega concluída',
  lembrete: 'Lembrete à filial',
};

function previaResposta(e: EventoTransferencia): string {
  switch (e.tipo) {
    case 'reagendamento':
      return e.de === e.para
        ? `Data mantida em ${diaCurto(e.para)}, veículo trocado · motivo: ${e.motivo}`
        : `Reagendada de ${diaCurto(e.de)} para ${diaCurto(e.para)} · motivo: ${e.motivo}`;
    case 'cancelamento':
      return `Transferência cancelada · motivo: ${e.motivo} · ${nfds(e.notas)} ${e.notas === 1 ? 'voltou' : 'voltaram'} para Pendente`;
    case 'entrega':
      return [
        `Entregue em ${diaCurto(e.entregueEm)}`,
        `recebido por ${e.recebedor}`,
        ...(e.confirmacao ? [`confirmado: ${e.confirmacao}`] : []),
      ].join(' · ');
    case 'lembrete':
      return `A entrega ainda não foi confirmada · o link vale até ${dataBrasilia(e.link.expiraEm)}`;
  }
}

function grandeResposta(e: EventoTransferencia, t: TransferenciaDoEmail): string {
  switch (e.tipo) {
    case 'reagendamento':
      return `Nova data: ${diaCurto(e.para)}`;
    case 'cancelamento':
      return 'Cancelada';
    case 'entrega':
      return `Entregue em ${diaCurto(e.entregueEm)}`;
    case 'lembrete':
      return `Agendada para ${diaCurto(t.agendadaPara)}`;
  }
}

function paresResposta(e: EventoTransferencia, t: TransferenciaDoEmail): [string, string][] {
  const veiculo =
    [t.motorista, formatarFrota(t.frota)].filter(Boolean).join(' · ') || 'sem motorista';
  switch (e.tipo) {
    case 'reagendamento':
      return [
        [
          'Data',
          e.de === e.para
            ? diaCurto(e.para)
            : `${diaCurto(e.de)} &nbsp;→&nbsp; ${diaCurto(e.para)}`,
        ],
        ['Motivo', escaparHtml(e.motivo)],
        [
          'Motorista e frota',
          `${escaparHtml(veiculo)}${e.trocouVeiculo ? '' : ' <span style="font-weight:normal;color:#6B7280">(sem alteração)</span>'}`,
        ],
      ];
    case 'cancelamento':
      return [
        ['Motivo', escaparHtml(e.motivo)],
        ['Notas', `${nfds(e.notas)} ${e.notas === 1 ? 'voltou' : 'voltaram'} para Pendente`],
      ];
    case 'entrega':
      return [
        ['Entregue em', diaCompleto(e.entregueEm)],
        ['Recebido por', escaparHtml(e.recebedor)],
        ['Confirmação', escaparHtml(e.confirmacao ?? '')],
        ['Observação', escaparHtml(e.observacao)],
      ];
    case 'lembrete':
      return [
        ['Filial que entrega', escaparHtml(t.filial ?? '')],
        ['Motorista e frota', escaparHtml(veiculo)],
      ];
  }
}

/**
 * Resposta na conversa da transferência (rodada 4: reagendamento e entrega; cancelamento e
 * lembrete no mesmo desenho): "Re: Transferência TR-… · …".
 */
export function montarRespostaTransferencia(d: DadosRespostaTransferencia): EmailMontado {
  const t = d.transferencia;
  const e = d.evento;
  const assunto = comTeste(`Re: ${semPrefixos(d.assuntoConversa)}`, d.ambienteTestes);
  const previa = semNbsp(previaResposta(e));
  const variaveis = variaveisTransferencia(t, d.usuario);
  const textoAbertura =
    e.tipo === 'lembrete'
      ? 'Filial: a entrega desta transferência ainda não foi confirmada. Depois de entregar, use o botão abaixo para enviar a foto do canhoto e do comunicado assinados.'
      : aplicarVariaveis(d.textoAbertura, variaveis);
  const anexosEntrega =
    e.tipo === 'entrega'
      ? [
          ...(e.anexos.canhotos ? [plural(e.anexos.canhotos, 'canhoto assinado', 'canhotos')] : []),
          ...(e.anexos.comunicados
            ? [plural(e.anexos.comunicados, 'comunicado assinado', 'comunicados assinados')]
            : []),
        ].join(' · ')
      : '';
  const linhas = [
    topo(d.imagens.logo, t.codigo, d.momento),
    avisoAmbienteTestes(d.ambienteTestes),
    destaque({
      rotulo: ROTULO_EVENTO[e.tipo],
      corRotulo:
        e.tipo === 'entrega' ? '#15803D' : e.tipo === 'cancelamento' ? '#DB1920' : '#3B509E',
      titulo: grandeResposta(e, t),
      resumo: `${t.codigo} · ${t.fornecedor.razaoSocial} · ${nfds(t.notas.length)}`,
    }),
    abertura(escaparHtml(textoAbertura), d.mensagem),
    paresDados(paresResposta(e, t)),
    anexosEntrega ? caixa(`📎 <b>Em anexo:</b> ${anexosEntrega}`) : '',
    ...(e.tipo === 'lembrete'
      ? [
          e.link.url
            ? botao(e.link.url, 'Confirmar entrega desta transferência')
            : caixa(escaparHtml(LEMBRETE_SEM_LINK)),
        ]
      : []),
    d.original
      ? citacao(d.original.momento, d.original.usuario, semPrefixos(d.assuntoConversa))
      : '',
    assinatura(d.usuario, d.imagens.assinatura),
    rodape(d.rodape),
  ].join('\n');
  const texto = [
    ...avisoTestesTexto(d.ambienteTestes),
    textoAbertura,
    ...(d.mensagem.trim() ? ['', d.mensagem.trim()] : []),
    '',
    previa,
    ...(anexosEntrega ? ['', `Em anexo: ${anexosEntrega}`] : []),
    ...(e.tipo === 'lembrete'
      ? ['', e.link.url ? `Confirmar a entrega: ${e.link.url}` : LEMBRETE_SEM_LINK]
      : []),
    '',
    d.usuario,
    '',
    d.rodape,
  ];
  return {
    assunto,
    previa,
    html: documento(assunto, previa, linhas),
    texto: semNbsp(texto.join('\n')),
  };
}
