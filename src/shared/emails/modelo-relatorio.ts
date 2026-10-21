import { aplicarVariaveis, dataBrasilia, type EmailMontado } from './modelo-nfd';
import {
  abertura,
  avisoAmbienteTestes,
  avisoTestesTexto,
  destaque,
  documento,
  escaparHtml,
  kpis,
  rodape,
  semNbsp,
  topo,
  type AmbienteTestesEmail,
} from './pecas';

/**
 * E-mail do relatório em PDF (requisitos §12): agendados e "Enviar por e-mail" da tela. Mesmo
 * desenho dos e-mails de alerta, com os números principais do relatório e o PDF anexo (o anexo
 * é do Worker). Regra pura.
 */
export type DadosEmailRelatorio = {
  momento: number;
  ambienteTestes: AmbienteTestesEmail | null;
  logo: string;
  rodape: string;
  /** Título do relatório ("Mensal · setembro/2026"): a variável {relatorio}. */
  titulo: string;
  /** Nome do tipo ("Relatório mensal"). */
  nome: string;
  /** "setembro/2026", "Pendentes em 20/10/2026 às 16:00". */
  periodo: string;
  /** Fornecedores e filiais cobertos ("Todos os fornecedores · todas as filiais"). */
  alcance: string;
  /** Números principais: valor já formatado e rótulo. */
  indicadores: [string, string][];
  /** Nome do PDF anexo. */
  arquivo: string;
  modelo: { assunto: string; abertura: string };
};

export function montarEmailRelatorio(d: DadosEmailRelatorio): EmailMontado {
  const variaveis = { relatorio: d.titulo, data: dataBrasilia(d.momento) };
  const assunto = aplicarVariaveis(d.modelo.assunto, variaveis);
  const comTeste = d.ambienteTestes ? `[TESTE] ${assunto}` : assunto;
  const abre = aplicarVariaveis(d.modelo.abertura, variaveis);
  const anexo = `PDF anexo: ${d.arquivo}`;
  const previa = `${d.nome} · ${d.periodo}`;
  const linhas = [
    topo(d.logo, null, d.momento),
    avisoAmbienteTestes(d.ambienteTestes),
    destaque({
      rotulo: 'Relatório',
      titulo: d.nome,
      resumo: d.periodo,
      abaixo: escaparHtml(d.alcance),
    }),
    d.indicadores.length ? kpis(d.indicadores) : '',
    abertura(escaparHtml(abre), anexo),
    rodape(d.rodape),
  ].join('\n');
  const texto = [
    ...avisoTestesTexto(d.ambienteTestes),
    abre,
    '',
    previa,
    d.alcance,
    ...d.indicadores.map(([valor, rotulo]) => `${rotulo}: ${valor}`),
    '',
    anexo,
    '',
    d.rodape,
  ];
  return {
    assunto: comTeste,
    previa,
    html: documento(comTeste, previa, linhas),
    texto: semNbsp(texto.join('\n')),
  };
}
