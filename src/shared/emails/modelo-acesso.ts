import type { EmailMontado } from './modelo-nfd';
import {
  abertura,
  avisoAmbienteTestes,
  avisoTestesTexto,
  caixa,
  destaque,
  documento,
  escaparHtml,
  linha,
  rodape,
  semNbsp,
  topo,
  type AmbienteTestesEmail,
} from './pecas';

/**
 * E-mail "Acesso liberado" (design: rodada 6, `email-acesso-liberado.html`): sai quando o
 * administrador cadastra um usuário, avisando que ele já pode entrar com a conta Google. Sem
 * anexos, montado inteiro pelo Worker. Regra pura.
 */

export type DadosEmailAcesso = {
  momento: number;
  ambienteTestes: AmbienteTestesEmail | null;
  logo: string;
  /** E-mail da conta Google cadastrada. */
  email: string;
  cargo: string;
  /** Quem liberou (nome ou, sem nome, o e-mail). */
  liberadoPor: string;
  /** Endereço do sistema (`https://…`), destino do botão. */
  endereco: string;
};

const ASSUNTO = 'Seu acesso ao RMS Transben foi liberado';
const DICA =
  'No primeiro acesso, um tour rápido mostra as principais telas. No celular ou no coletor, o sistema pode ser instalado como aplicativo.';
const RODAPE =
  'Mensagem automática do RMS · Controle de Devoluções Transben. Se você não esperava este acesso, avise o administrador.';

/** Rótulo e valor, um por linha (como no protótipo). */
function itens(pares: [string, string][]): string {
  const linhas = pares
    .map(
      ([rotulo, valor]) =>
        `<tr><td valign="top" style="padding:6px 12px 6px 0;font-size:13px;color:#4B5563;width:38%">${escaparHtml(rotulo)}</td><td valign="top" style="padding:6px 0;font-size:13px;color:#1F2937;font-weight:bold">${escaparHtml(valor)}</td></tr>`,
    )
    .join('');
  return linha(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${linhas}</table>`,
  );
}

/** Botão na largura toda (o do protótipo). */
function botaoLargo(url: string, texto: string): string {
  return linha(
    `<a href="${escaparHtml(url)}" style="display:block;text-align:center;background:#17215A;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:bold;line-height:20px;padding:14px 18px;border-radius:12px">${escaparHtml(texto)}</a>`,
    '16px 22px 0',
  );
}

export function montarEmailAcesso(d: DadosEmailAcesso): EmailMontado {
  const assunto = d.ambienteTestes ? `[TESTE] ${ASSUNTO}` : ASSUNTO;
  const previa = `Entre com a sua conta Google ${d.email}`;
  const host = new URL(d.endereco).host;
  const linhas = [
    topo(d.logo, 'ACESSO', d.momento),
    avisoAmbienteTestes(d.ambienteTestes),
    destaque({
      rotulo: 'Acesso liberado',
      corRotulo: '#166534',
      grande: 'Olá!',
      resumo: 'RMS · Controle de Devoluções Transben',
    }),
    abertura(
      `${escaparHtml(d.liberadoPor)} liberou o seu acesso ao <b>controle de devoluções</b>. Entre com a sua conta Google; não há senha para criar.`,
    ),
    itens([
      ['Conta Google', d.email],
      ['Cargo', d.cargo],
      ['Endereço', host],
    ]),
    botaoLargo(d.endereco, 'Entrar com Google'),
    caixa(escaparHtml(DICA)),
    rodape(RODAPE),
  ].join('\n');
  const texto = [
    ...avisoTestesTexto(d.ambienteTestes),
    'Olá!',
    '',
    `${d.liberadoPor} liberou o seu acesso ao controle de devoluções. Entre com a sua conta Google; não há senha para criar.`,
    '',
    `Conta Google: ${d.email}`,
    `Cargo: ${d.cargo}`,
    `Endereço: ${d.endereco}`,
    '',
    DICA,
    '',
    RODAPE,
  ];
  return {
    assunto,
    previa,
    html: documento(assunto, previa, linhas),
    texto: semNbsp(texto.join('\n')),
  };
}
