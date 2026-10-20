import { aplicarVariaveis, dataBrasilia, horaBrasilia, type EmailMontado } from './modelo-nfd';
import {
  abertura,
  avisoAmbienteTestes,
  avisoTestesTexto,
  destaque,
  documento,
  escaparHtml,
  rodape,
  semNbsp,
  tabela,
  topo,
  type AmbienteTestesEmail,
} from './pecas';

/**
 * E-mails dos alertas por tipo (requisitos §11.1) e das notificações por e-mail (§11.3): sem
 * anexos, montados inteiros pelo Worker, no desenho dos e-mails aprovados (rodada 6). Regra pura.
 */

type Comum = {
  momento: number;
  ambienteTestes: AmbienteTestesEmail | null;
  logo: string;
  rodape: string;
};

const comTeste = (assunto: string, ambiente: AmbienteTestesEmail | null) =>
  ambiente ? `[TESTE] ${assunto}` : assunto;

export type DadosEmailAlerta = Comum & {
  /** Nome do tipo ("Nota parada"). */
  rotulo: string;
  modelo: { assunto: string; abertura: string };
  /** Colunas e linhas da tabela (texto puro; a montagem escapa). */
  colunas: string[];
  linhas: string[][];
};

export function montarEmailAlerta(d: DadosEmailAlerta): EmailMontado {
  const variaveis = {
    quantidade: d.linhas.length.toLocaleString('pt-BR'),
    data: dataBrasilia(d.momento),
  };
  const assunto = comTeste(aplicarVariaveis(d.modelo.assunto, variaveis), d.ambienteTestes);
  const abre = aplicarVariaveis(d.modelo.abertura, variaveis);
  const resumo = d.linhas.length
    ? `${d.linhas.length.toLocaleString('pt-BR')} ${d.linhas.length === 1 ? 'item' : 'itens'}`
    : 'Nada a avisar hoje';
  const linhas = [
    topo(d.logo, null, d.momento),
    avisoAmbienteTestes(d.ambienteTestes),
    destaque({ rotulo: 'Alerta', titulo: d.rotulo, resumo }),
    abertura(escaparHtml(abre)),
    d.linhas.length
      ? tabela(
          d.colunas.map((titulo) => ({ titulo: escaparHtml(titulo), alinhar: 'left' as const })),
          d.linhas.map((celulas) => celulas.map(escaparHtml)),
        )
      : '',
    rodape(d.rodape),
  ].join('\n');
  const texto = [
    ...avisoTestesTexto(d.ambienteTestes),
    abre,
    '',
    ...d.linhas.map((celulas) => celulas.join(' · ')),
    '',
    d.rodape,
  ];
  return {
    assunto,
    previa: `${d.rotulo} · ${resumo}`,
    html: documento(assunto, `${d.rotulo} · ${resumo}`, linhas),
    texto: semNbsp(texto.join('\n')),
  };
}

export type DadosEmailNotificacoes = Comum & {
  /** Resumo diário ou "na hora". */
  resumo: boolean;
  itens: { texto: string; criadoEm: number }[];
};

export function montarEmailNotificacoes(d: DadosEmailNotificacoes): EmailMontado {
  const quantos = `${d.itens.length.toLocaleString('pt-BR')} ${d.itens.length === 1 ? 'aviso' : 'avisos'}`;
  const titulo = d.resumo ? 'Resumo diário das notificações' : 'Notificações do RMS';
  const assunto = comTeste(`${titulo} · ${quantos} · ${dataBrasilia(d.momento)}`, d.ambienteTestes);
  const quando = (ms: number) => `${dataBrasilia(ms)} ${horaBrasilia(ms)}`;
  const linhas = [
    topo(d.logo, null, d.momento),
    avisoAmbienteTestes(d.ambienteTestes),
    destaque({ rotulo: d.resumo ? 'Resumo diário' : 'Notificação', titulo, resumo: quantos }),
    abertura('Veja os detalhes no sininho do RMS.'),
    tabela(
      [
        { titulo: 'Aviso', alinhar: 'left' },
        { titulo: 'Quando', alinhar: 'right' },
      ],
      d.itens.map((i) => [escaparHtml(i.texto), escaparHtml(quando(i.criadoEm))]),
    ),
    rodape(d.rodape),
  ].join('\n');
  const texto = [
    ...avisoTestesTexto(d.ambienteTestes),
    titulo,
    '',
    ...d.itens.map((i) => `${quando(i.criadoEm)} · ${i.texto}`),
    '',
    d.rodape,
  ];
  return {
    assunto,
    previa: quantos,
    html: documento(assunto, quantos, linhas),
    texto: semNbsp(texto.join('\n')),
  };
}
