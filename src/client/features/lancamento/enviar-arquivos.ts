import { conferirArquivo, type CategoriaArquivo } from '@/shared/arquivos';
import { prepararFoto } from '@/client/lib/imagem';
import type { ArquivoDaNota } from './leituras';
import { apagarArquivo, enviarArquivo } from './usar-lancamento';

/** Arquivos escolhidos pelo usuário, prontos para a lista da nota. */
export function novosArquivos(arquivos: File[], categoria: CategoriaArquivo): ArquivoDaNota[] {
  return arquivos.map((arquivo) => ({
    idLocal: crypto.randomUUID(),
    categoria,
    nome: arquivo.name,
    tamanho: arquivo.size,
    previa: null,
    estado: categoria === 'foto' ? 'preparando' : 'enviando',
    id: null,
    mensagem: '',
  }));
}

/**
 * Prepara e envia um arquivo da nota (requisitos §7): a foto é carimbada e comprimida no
 * navegador; o comunicado vai como está. Avisa cada mudança em `aoMudar`.
 */
export async function prepararEEnviarArquivo({
  arquivo,
  novo,
  linhasCarimbo,
  tamanhoKb,
  aoMudar,
  continua,
}: {
  arquivo: File;
  novo: ArquivoDaNota;
  linhasCarimbo: string[];
  tamanhoKb: number;
  aoMudar: (mudanca: Partial<ArquivoDaNota>) => void;
  /** Se o arquivo ainda está na nota (o usuário pode tirá-lo enquanto envia). */
  continua: () => boolean;
}) {
  try {
    let paraEnviar = arquivo;
    if (novo.categoria === 'foto') {
      const foto = await prepararFoto(arquivo, linhasCarimbo, tamanhoKb);
      const nome = `${arquivo.name.replace(/\.[^.]+$/, '') || 'foto'}.jpg`;
      paraEnviar = new File([foto], nome, { type: 'image/jpeg' });
      aoMudar({ nome, tamanho: foto.size, previa: URL.createObjectURL(foto), estado: 'enviando' });
    } else {
      const problema = conferirArquivo('comunicado', arquivo);
      if (problema) throw new Error(problema);
    }
    const enviado = await enviarArquivo(paraEnviar, novo.categoria);
    if (!continua()) {
      apagarArquivo(enviado.id);
      return;
    }
    aoMudar({ estado: 'enviado', id: enviado.id });
  } catch (erro) {
    aoMudar({
      estado: 'erro',
      mensagem: erro instanceof Error ? erro.message : 'Não foi possível enviar.',
    });
  }
}

/** Tira o arquivo do servidor (se já enviado) e libera a prévia. */
export function descartarArquivo(arquivo: ArquivoDaNota | undefined) {
  if (arquivo?.id) apagarArquivo(arquivo.id);
  if (arquivo?.previa) URL.revokeObjectURL(arquivo.previa);
}
