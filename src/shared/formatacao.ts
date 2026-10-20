import type { FormatoData, FormatoDados } from './identidade';

const MINUTO = 60_000;
const HORA = 60 * MINUTO;

/**
 * Momento de forma curta, como na lista de usuários (rodada 3c):
 * "agora", "há 5 min", "há 2 h", "ontem", "há 3 dias", "12/09", "12/09/2025", "nunca".
 */
export function formatarMomento(
  data: Date | string | number | null | undefined,
  agora: Date = new Date(),
): string {
  if (data == null) return 'nunca';
  const momento = new Date(data);
  const diferenca = agora.getTime() - momento.getTime();

  if (diferenca < 2 * MINUTO) return 'agora';
  if (diferenca < HORA) return `há ${Math.floor(diferenca / MINUTO)} min`;

  const dias = diasEntre(momento, agora);
  if (dias === 0) return `há ${Math.floor(diferenca / HORA)} h`;
  if (dias === 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;

  const dia = String(momento.getDate()).padStart(2, '0');
  const mes = String(momento.getMonth() + 1).padStart(2, '0');
  return momento.getFullYear() === agora.getFullYear()
    ? `${dia}/${mes}`
    : `${dia}/${mes}/${momento.getFullYear()}`;
}

/** Dias de calendário entre duas datas (no fuso local). */
function diasEntre(inicio: Date, fim: Date): number {
  const a = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
  const b = new Date(fim.getFullYear(), fim.getMonth(), fim.getDate());
  return Math.round((b.getTime() - a.getTime()) / (24 * HORA));
}

/** Valor em reais a partir de centavos: "R$ 11.283,75". */
export function formatarMoeda(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Número de nota com separador de milhar: "3.199.447". */
export function formatarNumeroNota(numero: number): string {
  return numero.toLocaleString('pt-BR');
}

/**
 * Formato de dados do Painel Admin (requisitos §17, "Formato de dados"; configuração
 * `identidade.formato`). As telas e o Worker definem o formato ao ler a configuração
 * (`definirFormatoDados`); até lá vale o padrão.
 */
let formatoAtual: FormatoDados = { casasPeso: 1, formatoData: 'dd/mm/aaaa' };

export function definirFormatoDados(formato: FormatoDados) {
  formatoAtual = { ...formato };
}

export function formatoDados(): FormatoDados {
  return formatoAtual;
}

/** Peso em kg com as casas do Painel Admin (padrão uma): "234,0 kg". */
export function formatarPeso(kg: number, casas = formatoAtual.casasPeso): string {
  return `${kg.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })} kg`;
}

/**
 * Data completa no formato do Painel Admin: "12/10/2026", "12/10/26" ou "2026-10-12".
 * `timeZone` opcional (ex.: documentos e e-mails no horário de Brasília).
 */
export function formatarData(
  data: Date | number,
  opcoes: { formato?: FormatoData; timeZone?: string } = {},
): string {
  const formato = opcoes.formato ?? formatoAtual.formatoData;
  const partes = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: opcoes.timeZone,
  }).formatToParts(new Date(data));
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  const [dia, mes, ano] = [parte('day'), parte('month'), parte('year')];
  if (formato === 'aaaa-mm-dd') return `${ano}-${mes}-${dia}`;
  if (formato === 'dd/mm/aa') return `${dia}/${mes}/${ano.slice(-2)}`;
  return `${dia}/${mes}/${ano}`;
}

/** Percentual curto: "100%", "2,78%". */
export function formatarPercentual(valor: number): string {
  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}

/** Hora "14:32" no fuso local. */
export function formatarHora(data: Date | number): string {
  return new Date(data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/** Dia e hora curtos: "02/10 às 09:14". */
export function formatarDiaHora(data: Date | number): string {
  const d = new Date(data);
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${dia} às ${formatarHora(d)}`;
}

/**
 * Lê número digitado no formato brasileiro: "3.480,00" → 3480, "42,5" → 42.5, "3.210.455" →
 * 3210455. Vazio → undefined; texto que não é número → NaN (o schema avisa).
 */
export function lerNumeroBr(texto: string): number | undefined {
  const limpo = texto
    .trim()
    .replace(/^R\$\s*/, '')
    .replace(/\s/g, '');
  if (!limpo) return undefined;
  if (!/^-?[\d.,]+$/.test(limpo)) return Number.NaN;
  const semMilhar = limpo.includes(',')
    ? limpo.replace(/\./g, '')
    : limpo.replace(/\.(?=\d{3}(\D|$))/g, '');
  return Number(semMilhar.replace(',', '.'));
}

/** Data de hoje (fuso local) no formato do campo de data: "2026-10-12". */
export function hojeIso(agora = new Date()): string {
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

/** Tamanho de arquivo ou banco: "96,4 MB". */
export function formatarTamanho(bytes: number): string {
  const unidades = ['B', 'KB', 'MB', 'GB', 'TB'];
  let valor = bytes;
  let i = 0;
  while (valor >= 1000 && i < unidades.length - 1) {
    valor /= 1000;
    i++;
  }
  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: i === 0 ? 0 : 1 })} ${unidades[i]}`;
}
