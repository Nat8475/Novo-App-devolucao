import type { TipoNota } from '@/shared/alertas';
import type { CategoriaArquivo } from '@/shared/arquivos';
import { formatarDiaHora } from '@/shared/formatacao';
import type { NotaDoLancamento } from '@/shared/notas';
import type { ResultadoLeitura } from '@/worker/services/leitura-notas';

/** Resposta da API para uma nota lida com sucesso. */
export type NotaLidaApi = Extract<ResultadoLeitura, { situacao: 'lida' }>;

type RespostaLeitura = Exclude<ResultadoLeitura, { situacao: 'erro' }>;

/** Foto ou arquivo do comunicado de uma nota, enviado ao R2 antes do lançamento. */
export type ArquivoDaNota = {
  idLocal: string;
  categoria: CategoriaArquivo;
  nome: string;
  tamanho: number;
  /** Endereço local da imagem já carimbada (só fotos). */
  previa: string | null;
  estado: 'preparando' | 'enviando' | 'enviado' | 'erro';
  /** Id no servidor, depois de enviado. */
  id: number | null;
  mensagem: string;
};

/**
 * Cada chave lida na tela de lançamento. As que têm problema ficam em "Precisam de atenção"
 * e não são lançadas (rodada 3a, tela 2).
 */
export type Leitura = {
  chave: string;
  estado: 'consultando' | 'lida' | 'nao-encontrada' | 'erro' | 'ja-lancada';
  mensagem: string;
  /** Consultas seguidas enquanto a SEFAZ processa. */
  tentativas: number;
  dados: NotaLidaApi | null;
  /** O que o usuário informa na nota. */
  tipo: TipoNota | null;
  motivo: string;
  pallets: string;
  observacoes: string;
  arquivos: ArquivoDaNota[];
};

export function novaLeitura(chave: string): Leitura {
  return {
    chave,
    estado: 'consultando',
    mensagem: 'Consultando o Meu DANFE…',
    tentativas: 0,
    dados: null,
    tipo: null,
    motivo: '',
    pallets: '',
    observacoes: '',
    arquivos: [],
  };
}

/**
 * "Já lançada em 02/10 às 09:14 por Bruno Lima · e-mail enviado em 02/10 às 09:15 por Bruno
 * Lima" (requisitos §7, passo 4: avisa se a nota já teve e-mail).
 */
export function textoJaLancada(ja: NonNullable<NotaLidaApi['jaLancada']>): string {
  if (ja.naLixeira) {
    return `Esta nota está na lixeira (lançada em ${formatarDiaHora(ja.lancadaEm)} por ${ja.por}). Para usá-la de novo, restaure-a na Lixeira.`;
  }
  const lancada = `Já lançada em ${formatarDiaHora(ja.lancadaEm)} por ${ja.por}`;
  if (ja.email === undefined) return lancada;
  if (!ja.email) return `${lancada} · sem e-mail enviado`;
  const verbo = ja.email.situacao === 'agendado' ? 'agendado para' : 'enviado em';
  return `${lancada} · e-mail ${verbo} ${formatarDiaHora(ja.email.quando)} por ${ja.email.por}`;
}

/** Atualiza a leitura com a resposta da API. */
export function aplicarResposta(leitura: Leitura, resposta: RespostaLeitura): Leitura {
  if (resposta.situacao === 'processando') {
    return {
      ...leitura,
      estado: 'consultando',
      mensagem: `${resposta.mensagem.replace(/…$/, '')}… pode levar alguns segundos`,
      tentativas: leitura.tentativas + 1,
    };
  }
  if (resposta.situacao === 'nao-encontrada') {
    return { ...leitura, estado: 'nao-encontrada', mensagem: resposta.mensagem };
  }
  const base = { ...leitura, chave: resposta.nota.chave, dados: resposta };
  if (resposta.jaLancada) {
    return {
      ...base,
      estado: 'ja-lancada',
      mensagem: textoJaLancada(resposta.jaLancada),
    };
  }
  if (resposta.nota.documento === 'desconhecido') {
    return {
      ...base,
      estado: 'erro',
      mensagem: 'Não é uma NFD da Havan nem uma NF de venda para a Havan.',
    };
  }
  return { ...base, estado: 'lida', mensagem: '' };
}

export function falhaNaLeitura(leitura: Leitura, mensagem: string): Leitura {
  return { ...leitura, estado: 'erro', mensagem };
}

/** Tipo que vale para a nota: o do XML ou, se ele não classificou, o escolhido. */
export function tipoDaNota(leitura: Leitura): TipoNota | null {
  return leitura.dados?.nota.tipo ?? leitura.tipo;
}

const PALLETS_VALIDOS = /^\d{1,3}$/;

/** O que falta preencher para a nota poder ser lançada (null = pronta). */
export function pendencia(leitura: Leitura): string | null {
  if (leitura.estado !== 'lida') return null;
  const tipo = tipoDaNota(leitura);
  if (!tipo) return 'Falta o tipo';
  if (tipo === 'rejeicao' && !leitura.motivo.trim()) return 'Falta o motivo';
  if (leitura.pallets.trim() && !PALLETS_VALIDOS.test(leitura.pallets.trim())) {
    return 'Pallets inválidos';
  }
  if (leitura.arquivos.some((a) => a.estado === 'preparando' || a.estado === 'enviando')) {
    return 'Enviando arquivos';
  }
  if (leitura.arquivos.some((a) => a.estado === 'erro')) return 'Arquivo com erro';
  return null;
}

/** O que falta na nota para liberar o lançamento (resumo e revisão do coletor). */
export function textoPendencia(leitura: Leitura) {
  const nota = rotuloDaNota(leitura);
  switch (pendencia(leitura)) {
    case 'Falta o tipo':
      return `Escolha o tipo da NFD ${nota} para liberar.`;
    case 'Falta o motivo':
      return `Preencha o motivo da ${nota} para liberar.`;
    case 'Enviando arquivos':
      return `Aguarde o envio das fotos e arquivos da nota ${nota}.`;
    case 'Arquivo com erro':
      return `Tire o arquivo que não foi enviado da nota ${nota} para liberar.`;
    default:
      return `Confira os pallets da nota ${nota} para liberar.`;
  }
}

/** Avaria e rejeição sem foto (o e-mail avisa; a falta não precisa de foto). */
export function semFotos(leitura: Leitura): boolean {
  return (
    tipoDaNota(leitura) !== 'falta' &&
    !leitura.arquivos.some((a) => a.categoria === 'foto' && a.estado === 'enviado')
  );
}

function idsEnviados(leitura: Leitura, categoria: CategoriaArquivo): number[] {
  return leitura.arquivos
    .filter((a) => a.categoria === categoria && a.estado === 'enviado' && a.id)
    .map((a) => a.id!);
}

/** Número da nota para mostrar (rejeição: "NF 7.745"). */
export function rotuloDaNota(leitura: Leitura): string {
  const numero = leitura.dados?.nota.numero ?? Number(leitura.chave.slice(25, 34));
  const texto = numero.toLocaleString('pt-BR');
  return leitura.dados?.nota.documento === 'nf-venda' ? `NF ${texto}` : texto;
}

export type GrupoFornecedor = {
  cnpj: string;
  razaoSocial: string;
  cadastro: NotaLidaApi['fornecedor'];
  leituras: Leitura[];
  valorCentavos: number;
};

/** Notas lidas agrupadas por fornecedor (um e-mail por fornecedor), na ordem de leitura. */
export function agruparPorFornecedor(leituras: Leitura[]): GrupoFornecedor[] {
  const grupos = new Map<string, GrupoFornecedor>();
  for (const leitura of leituras) {
    if (leitura.estado !== 'lida' || !leitura.dados) continue;
    const { nota, fornecedor } = leitura.dados;
    const grupo = grupos.get(nota.fornecedor.cnpj) ?? {
      cnpj: nota.fornecedor.cnpj,
      razaoSocial: fornecedor?.razaoSocial ?? nota.fornecedor.razaoSocial,
      cadastro: fornecedor,
      leituras: [],
      valorCentavos: 0,
    };
    grupo.leituras.push(leitura);
    grupo.valorCentavos += Math.round(nota.valorTotal * 100);
    grupos.set(nota.fornecedor.cnpj, grupo);
  }
  return [...grupos.values()];
}

/** Leituras que precisam de atenção: não serão lançadas. */
export function leiturasComProblema(leituras: Leitura[]): Leitura[] {
  return leituras.filter((l) => l.estado !== 'lida');
}

export function resumir(leituras: Leitura[]) {
  const lidas = leituras.filter((l) => l.estado === 'lida');
  const comPendencia = lidas.filter((l) => pendencia(l));
  return {
    lidas: lidas.length,
    prontas: lidas.length - comPendencia.length,
    comPendencia,
    fornecedores: agruparPorFornecedor(leituras).length,
    consultando: leituras.filter((l) => l.estado === 'consultando').length,
    atencao: leituras.filter((l) => l.estado !== 'lida' && l.estado !== 'consultando').length,
    valorCentavos: lidas.reduce((t, l) => t + Math.round((l.dados?.nota.valorTotal ?? 0) * 100), 0),
  };
}

/** Corpo do `POST /api/lancamentos` com as notas lidas. */
export function paraLancamento(leituras: Leitura[]): NotaDoLancamento[] {
  return leituras
    .filter((l) => l.estado === 'lida')
    .map((l) => ({
      chave: l.chave,
      tipo: l.dados?.nota.tipo ? null : l.tipo,
      motivo: tipoDaNota(l) === 'rejeicao' ? l.motivo.trim() : '',
      pallets: l.pallets.trim() ? Number(l.pallets.trim()) : null,
      observacoes: l.observacoes.trim(),
      fotos: idsEnviados(l, 'foto'),
      comunicados: idsEnviados(l, 'comunicado'),
    }));
}
