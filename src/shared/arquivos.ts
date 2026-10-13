import type { Configuracao } from './configuracoes';

/**
 * Arquivos guardados no R2 (requisitos §7 e §18): fotos das notas, já comprimidas e com o
 * carimbo gravado no navegador, e o comunicado de retorno enviado no lançamento.
 */
export const CATEGORIAS_ARQUIVO = ['foto', 'comunicado'] as const;

export type CategoriaArquivo = (typeof CATEGORIAS_ARQUIVO)[number];

const MB = 1024 * 1024;

export const LIMITES_ARQUIVO: Record<
  CategoriaArquivo,
  { tipos: readonly string[]; maximoBytes: number; maximoPorNota: number }
> = {
  // A foto chega comprimida (~300 KB); a folga cobre fotos com muito detalhe.
  foto: { tipos: ['image/jpeg'], maximoBytes: 2 * MB, maximoPorNota: 60 },
  comunicado: {
    tipos: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    maximoBytes: 10 * MB,
    maximoPorNota: 10,
  },
};

/** Extensão do arquivo guardado, pelo tipo. */
export const EXTENSOES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Confere tipo e tamanho; devolve a mensagem para a tela, ou null se estiver certo. */
export function conferirArquivo(
  categoria: CategoriaArquivo,
  arquivo: { type: string; size: number },
): string | null {
  const limite = LIMITES_ARQUIVO[categoria];
  if (!limite.tipos.includes(arquivo.type)) {
    return categoria === 'foto'
      ? 'A foto precisa ser JPEG. Tente de novo pelo botão "Adicionar fotos".'
      : 'Envie o comunicado em PDF ou imagem (JPEG, PNG ou WebP).';
  }
  if (arquivo.size === 0) return 'O arquivo está vazio.';
  if (arquivo.size > limite.maximoBytes) {
    return `O arquivo passa de ${formatarTamanho(limite.maximoBytes)}. Envie um menor.`;
  }
  return null;
}

/** "312 KB", "2,4 MB". */
export function formatarTamanho(bytes: number): string {
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / MB).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

export type DadosCarimbo = {
  momento: Date;
  /** "NFD 3.199.447" ou "NF 7.745". */
  nota: string;
  usuario: string;
  fornecedor: string;
  filial: string | null;
};

/**
 * Linhas do carimbo gravado na foto (rodada 7): "18/09/2026 14:20 · NFD 3.199.447" e, abaixo,
 * usuário, fornecedor e filial, conforme o Admin marcou.
 */
export function linhasDoCarimbo(
  config: Configuracao<'fotos'>['carimbo'],
  dados: DadosCarimbo,
): string[] {
  const data = dados.momento.toLocaleDateString('pt-BR');
  const hora = dados.momento.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const primeira = [config.dataHora && `${data} ${hora}`, config.numeroNota && dados.nota];
  const segunda = [
    config.usuario && dados.usuario,
    config.fornecedor && dados.fornecedor,
    config.filial && dados.filial,
  ];
  return [primeira, segunda].map((partes) => partes.filter(Boolean).join(' · ')).filter(Boolean);
}

/** Assinatura dos e-mails, enviada no perfil (requisitos §6.5; rodada 3c, "Meu perfil"). */
export const LIMITE_ASSINATURA = { tipos: ['image/png', 'image/jpeg'], maximoBytes: 300 * 1024 };

/** Confere a imagem da assinatura; devolve a mensagem para a tela, ou null se estiver certa. */
export function conferirAssinatura(arquivo: { type: string; size: number }): string | null {
  if (!LIMITE_ASSINATURA.tipos.includes(arquivo.type)) return 'Envie a assinatura em PNG ou JPG.';
  if (arquivo.size === 0) return 'O arquivo está vazio.';
  if (arquivo.size > LIMITE_ASSINATURA.maximoBytes) {
    return 'A assinatura passa de 300 KB. Envie uma imagem menor.';
  }
  return null;
}
