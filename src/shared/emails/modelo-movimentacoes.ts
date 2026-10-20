import type { TipoNota } from '../alertas';
import { ROTULOS_TIPO_NOTA } from '../alertas';
import { formatarCnpj } from '../cnpj';
import type { Configuracao } from '../configuracoes';
import { formatarMoeda, formatarNumeroNota } from '../formatacao';
import { ROTULOS_STATUS_NOTA, type StatusNota } from '../notas';
import { diaCompleto, diaCurto } from '../transferencias';
import { aplicarVariaveis, selo, type EmailMontado } from './modelo-nfd';
import {
  abertura,
  assinatura,
  avisoAmbienteTestes,
  avisoTestesTexto,
  caixa,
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
 * E-mails de baixa para venda e de reabertura (requisitos §8.2, §8.3 e §10.2; protótipos
 * `docs/prototipos/rodada-4/emails/email-venda.html` e `email-reabertura.html`). Regra pura.
 */

export type ModeloEmailMovimentacao = Configuracao<'emailVenda'>['modelo'];

type Comum = {
  momento: number;
  usuario: string;
  ambienteTestes: AmbienteTestesEmail | null;
  imagens: ImagensEmail;
  rodape: string;
  modelo: ModeloEmailMovimentacao;
};

export type FornecedorMovimentacao = { razaoSocial: string; cnpj: string; comerciais: string[] };

export type NotaVendaEmail = {
  numero: number;
  documento: 'nfd' | 'nf-venda';
  tipo: TipoNota;
  volumes: number;
  valorCentavos: number;
};

export type DadosEmailVenda = Comum & {
  /** `VEN-000031`. */
  codigo: string;
  fornecedores: FornecedorMovimentacao[];
  notas: NotaVendaEmail[];
  venda: {
    motivo: string;
    valorCentavos: number;
    /** `AAAA-MM-DD`. */
    data: string;
    numeroDocumento: string;
    observacoes: string;
  };
};

export type NotaReabertaEmail = NotaVendaEmail & {
  fornecedor: string;
  /** Situação antes de reabrir: Devolvido ou Venda. */
  anterior: 'devolvido' | 'venda';
  /** `AAAA-MM-DD` da saída (entrega ou venda). */
  saidaEm: string | null;
  /** Transferência concluída de onde a nota saiu (continua no histórico). */
  transferencia: string | null;
};

export type DadosEmailReabertura = Comum & {
  fornecedores: FornecedorMovimentacao[];
  notas: NotaReabertaEmail[];
  motivo: string;
  /** Nomes exibidos dos status (Painel Admin › Listas editáveis). Sem eles, os padrões. */
  nomesStatus?: Record<StatusNota, string>;
};

/** `VEN-000031`. */
export function codigoVenda(id: number): string {
  return `VEN-${String(id).padStart(6, '0')}`;
}

const rotuloNota = (n: { numero: number; documento: 'nfd' | 'nf-venda' }) =>
  `${n.documento === 'nfd' ? 'NFD' : 'NF'} ${formatarNumeroNota(n.numero)}`;

const nomeFornecedor = (f: FornecedorMovimentacao[]) =>
  f.length === 1 ? f[0].razaoSocial : `${f.length} fornecedores`;

const comTeste = (assunto: string, ambiente: AmbienteTestesEmail | null) =>
  ambiente ? `[TESTE] ${assunto}` : assunto;

const limpar = (texto: string) =>
  texto
    .replace(/\s+/g, ' ')
    .replace(/ · (?= · |$)/g, '')
    .trim();

function linhaFornecedor(f: FornecedorMovimentacao[]): string {
  if (f.length !== 1) return escaparHtml(f.map((x) => x.razaoSocial).join(', '));
  const c = f[0].comerciais;
  return [
    `CNPJ ${escaparHtml(formatarCnpj(f[0].cnpj))}`,
    ...(c.length
      ? [`${c.length === 1 ? 'Comercial' : 'Comerciais'}: ${escaparHtml(c.join(', '))}`]
      : []),
  ].join(' · ');
}

const soma = (notas: { valorCentavos: number }[]) => notas.reduce((s, n) => s + n.valorCentavos, 0);

export function variaveisVenda(d: DadosEmailVenda): Record<string, string> {
  return {
    codigo: d.codigo,
    fornecedor: nomeFornecedor(d.fornecedores),
    notas: plural(d.notas.length, 'nota', 'notas'),
    valor_venda: formatarMoeda(d.venda.valorCentavos),
    valor_total: formatarMoeda(soma(d.notas)),
    motivo: d.venda.motivo,
    documento: d.venda.numeroDocumento,
    usuario: d.usuario,
  };
}

/** E-mail de baixa para venda (rodada 4, "e-mail de venda"). */
export function montarEmailVenda(d: DadosEmailVenda): EmailMontado {
  if (!d.notas.length) throw new Error('A venda precisa de pelo menos uma nota.');
  const variaveis = variaveisVenda(d);
  const assunto = comTeste(limpar(aplicarVariaveis(d.modelo.assunto, variaveis)), d.ambienteTestes);
  const previa = semNbsp(
    `${plural(d.notas.length, 'nota baixada', 'notas baixadas')} para venda · motivo: ${d.venda.motivo.toLowerCase()} · ${d.venda.numeroDocumento}`,
  );
  const abre = aplicarVariaveis(d.modelo.abertura, variaveis);
  const volumes = d.notas.reduce((s, n) => s + n.volumes, 0);
  const linhas = [
    topo(d.imagens.logo, d.codigo, d.momento),
    avisoAmbienteTestes(d.ambienteTestes),
    destaque({
      rotulo: 'Baixa para venda',
      titulo: nomeFornecedor(d.fornecedores),
      grande: formatarMoeda(d.venda.valorCentavos),
      resumo: semNbsp(
        `valor da venda · ${plural(d.notas.length, 'nota', 'notas')} · ${d.venda.numeroDocumento}`,
      ),
      abaixo: linhaFornecedor(d.fornecedores),
    }),
    abertura(escaparHtml(abre)),
    kpis([
      [String(d.notas.length), 'Notas'],
      [volumes.toLocaleString('pt-BR'), 'Volumes'],
      [formatarMoeda(soma(d.notas)), 'Valor das notas'],
    ]),
    paresDados([
      ['Motivo', escaparHtml(d.venda.motivo)],
      ['Documento', escaparHtml(`${d.venda.numeroDocumento} · ${diaCompleto(d.venda.data)}`)],
    ]),
    tabela(
      [
        { titulo: 'NFD', alinhar: 'left' },
        { titulo: 'Tipo', alinhar: 'left' },
        { titulo: 'Vol.', alinhar: 'right', classe: 'hm' },
        { titulo: 'Valor', alinhar: 'right' },
      ],
      d.notas.map((n) => [
        `<b>${formatarNumeroNota(n.numero)}</b>`,
        selo(n.tipo),
        n.volumes.toLocaleString('pt-BR'),
        `<span style="white-space:nowrap">${formatarMoeda(n.valorCentavos)}</span>`,
      ]),
    ),
    d.venda.observacoes ? caixa(`<b>Observações:</b> ${textoHtml(d.venda.observacoes)}`) : '',
    assinatura(d.usuario, d.imagens.assinatura),
    rodape(d.rodape),
  ].join('\n');
  const texto = [
    ...avisoTestesTexto(d.ambienteTestes),
    abre,
    '',
    previa,
    '',
    ...d.notas.map((n) => `${rotuloNota(n)} · ${formatarMoeda(n.valorCentavos)}`),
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

export function variaveisReabertura(d: DadosEmailReabertura): Record<string, string> {
  return {
    nf: d.notas.length === 1 ? rotuloNota(d.notas[0]) : plural(d.notas.length, 'nota', 'notas'),
    fornecedor: nomeFornecedor(d.fornecedores),
    notas: plural(d.notas.length, 'nota', 'notas'),
    motivo: d.motivo,
    usuario: d.usuario,
  };
}

function situacaoAnterior(
  n: NotaReabertaEmail,
  nomes: Record<StatusNota, string> = ROTULOS_STATUS_NOTA,
): string {
  const base = nomes[n.anterior];
  return [
    n.saidaEm ? `${base} em ${diaCurto(n.saidaEm)}` : base,
    n.transferencia ? `(${n.transferencia})` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** E-mail de reabertura (rodada 4, "e-mail de reabertura"). */
export function montarEmailReabertura(d: DadosEmailReabertura): EmailMontado {
  if (!d.notas.length) throw new Error('A reabertura precisa de pelo menos uma nota.');
  const variaveis = variaveisReabertura(d);
  const assunto = comTeste(limpar(aplicarVariaveis(d.modelo.assunto, variaveis)), d.ambienteTestes);
  const uma = d.notas.length === 1;
  const nomes = d.nomesStatus ?? ROTULOS_STATUS_NOTA;
  const previa = semNbsp(
    `${uma ? rotuloNota(d.notas[0]) : plural(d.notas.length, 'nota', 'notas')} ${uma ? 'voltou' : 'voltaram'} para ${nomes.pendente} · ${d.motivo}`,
  );
  const abre = aplicarVariaveis(d.modelo.abertura, variaveis);
  const transferencias = [...new Set(d.notas.map((n) => n.transferencia).filter(Boolean))];
  const linhas = [
    topo(d.imagens.logo, uma ? rotuloNota(d.notas[0]) : null, d.momento),
    avisoAmbienteTestes(d.ambienteTestes),
    destaque({
      rotulo: 'Reabertura',
      corRotulo: '#3B509E',
      titulo: nomeFornecedor(d.fornecedores),
      resumo: semNbsp(
        `${plural(d.notas.length, 'nota', 'notas')} · ${formatarMoeda(soma(d.notas))}`,
      ),
      abaixo: linhaFornecedor(d.fornecedores),
    }),
    abertura(escaparHtml(abre)),
    uma
      ? paresDados([
          [
            rotuloNota(d.notas[0]).split(' ')[0],
            escaparHtml(
              `${formatarNumeroNota(d.notas[0].numero)} · ${ROTULOS_TIPO_NOTA[d.notas[0].tipo]} · ${formatarMoeda(d.notas[0].valorCentavos)}`,
            ),
          ],
          ['Situação anterior', escaparHtml(situacaoAnterior(d.notas[0], nomes))],
          ['Motivo', textoHtml(d.motivo)],
          ['Reaberta por', escaparHtml(d.usuario)],
        ])
      : [
          paresDados([
            ['Motivo', textoHtml(d.motivo)],
            ['Reabertas por', escaparHtml(d.usuario)],
          ]),
          tabela(
            [
              { titulo: 'Nota', alinhar: 'left' },
              { titulo: 'Tipo', alinhar: 'left' },
              { titulo: 'Situação anterior', alinhar: 'left', classe: 'hm' },
              { titulo: 'Valor', alinhar: 'right' },
            ],
            d.notas.map((n) => [
              `<b>${formatarNumeroNota(n.numero)}</b>${d.fornecedores.length > 1 ? `<div style="font-size:12px;color:#4B5563">${escaparHtml(n.fornecedor)}</div>` : ''}`,
              selo(n.tipo),
              escaparHtml(situacaoAnterior(n, nomes)),
              `<span style="white-space:nowrap">${formatarMoeda(n.valorCentavos)}</span>`,
            ]),
          ),
        ].join('\n'),
    transferencias.length
      ? caixa(
          `${transferencias.length === 1 ? `A ${escaparHtml(transferencias[0]!)} continua` : `As transferências ${escaparHtml(transferencias.join(', '))} continuam`} no histórico como foi, com a anotação desta reabertura.`,
        )
      : '',
    assinatura(d.usuario, d.imagens.assinatura),
    rodape(d.rodape),
  ].join('\n');
  const texto = [
    ...avisoTestesTexto(d.ambienteTestes),
    abre,
    '',
    previa,
    '',
    ...d.notas.map((n) => `${rotuloNota(n)} · antes: ${situacaoAnterior(n, nomes)}`),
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
