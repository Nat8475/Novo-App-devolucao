/**
 * Montagem da mensagem de e-mail no formato MIME (RFC 5322 / 2045 / 2047), sem bibliotecas.
 *
 * Divisão do trabalho (requisitos §18.3): o Worker monta só o começo da mensagem (cabeçalhos,
 * texto, HTML e imagens pequenas) e o navegador monta os anexos, que são a parte pesada. Os
 * anexos chegam ao Worker já codificados e ele só os repassa ao Gmail, sem gastar CPU.
 */

const CRLF = '\r\n';

const ehAscii = (texto: string) => /^[\x20-\x7E]*$/.test(texto);

/** Base64 de bytes (usa o nativo quando existe). */
export function paraBase64(bytes: Uint8Array): string {
  const nativo = (bytes as Uint8Array & { toBase64?: () => string }).toBase64;
  if (typeof nativo === 'function') return nativo.call(bytes);
  let binario = '';
  const BLOCO = 0x8000;
  for (let i = 0; i < bytes.length; i += BLOCO) {
    binario += String.fromCharCode(...bytes.subarray(i, i + BLOCO));
  }
  return btoa(binario);
}

/** Base64 em linhas de 76 caracteres, como pede o MIME. */
export function base64EmLinhas(base64: string): string {
  const limpo = base64.replace(/\s/g, '');
  const linhas: string[] = [];
  for (let i = 0; i < limpo.length; i += 76) linhas.push(limpo.slice(i, i + 76));
  return linhas.join(CRLF);
}

const textoParaBase64 = (texto: string) => paraBase64(new TextEncoder().encode(texto));

/**
 * Cabeçalho com acentos (RFC 2047): `=?UTF-8?B?...?=`, em pedaços que não cortam letras ao
 * meio e cabem nas linhas de 78 caracteres.
 */
export function codificarCabecalho(texto: string): string {
  const limpo = texto.replace(/[\r\n]+/g, ' ');
  if (ehAscii(limpo)) return limpo;
  const pedacos: string[] = [];
  let atual = '';
  for (const letra of limpo) {
    const tentativa = atual + letra;
    // 45 bytes viram 60 caracteres em base64: a palavra codificada fica com 72.
    if (new TextEncoder().encode(tentativa).length > 45) {
      pedacos.push(atual);
      atual = letra;
    } else {
      atual = tentativa;
    }
  }
  if (atual) pedacos.push(atual);
  return pedacos.map((p) => `=?UTF-8?B?${textoParaBase64(p)}?=`).join(`${CRLF} `);
}

/** `"Nome" <email>`, com o nome codificado se tiver acento. */
export function enderecoComNome(nome: string, email: string): string {
  const semAspas = nome.replace(/["\\\r\n]/g, '').trim();
  if (!semAspas) return email;
  return ehAscii(semAspas)
    ? `"${semAspas}" <${email}>`
    : `${codificarCabecalho(semAspas)} <${email}>`;
}

/** Nome de arquivo nos parâmetros (RFC 2231): `filename*=UTF-8''...`. */
function parametroNome(nome: string): string {
  const seguro = nome.replace(/[\r\n"\\]/g, '_');
  return ehAscii(seguro)
    ? `name="${seguro}"`
    : `name="${seguro.normalize('NFD').replace(/[^\x20-\x7E]/g, '')}"`;
}

function parametroArquivo(nome: string): string {
  const seguro = nome.replace(/[\r\n"\\]/g, '_');
  return ehAscii(seguro)
    ? `filename="${seguro}"`
    : `filename*=UTF-8''${encodeURIComponent(seguro)}`;
}

/** Separador aleatório das partes da mensagem. */
export function gerarSeparador(prefixo = 'rms'): string {
  const aleatorio = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
  return `${prefixo}_${aleatorio}`;
}

/** Separador gerado pelo sistema (o Worker confere antes de aceitar os anexos). */
export const SEPARADOR_VALIDO = /^[A-Za-z0-9_]{8,60}$/;

export type Anexo = {
  nome: string;
  tipo: string;
  /** Conteúdo já em base64 (sem quebras de linha ou com elas). */
  base64: string;
};

/** Uma parte de anexo, começando pelo separador (`--separador`). */
export function parteDeAnexo(separador: string, anexo: Anexo): string {
  return [
    `--${separador}`,
    `Content-Type: ${anexo.tipo}; ${parametroNome(anexo.nome)}`,
    `Content-Disposition: attachment; ${parametroArquivo(anexo.nome)}`,
    'Content-Transfer-Encoding: base64',
    '',
    base64EmLinhas(anexo.base64),
    '',
  ].join(CRLF);
}

/**
 * Tamanho exato (em bytes) de `parteDeAnexo` para um arquivo de `bytes` bytes, sem codificar:
 * o Worker confere com ele os anexos montados fora do sistema (página da filial).
 */
export function tamanhoParteDeAnexo(
  separador: string,
  anexo: Omit<Anexo, 'base64'>,
  bytes: number,
): number {
  const base64 = 4 * Math.ceil(bytes / 3);
  const linhas = Math.ceil(base64 / 76);
  const cabecalho = parteDeAnexo(separador, { ...anexo, base64: '' });
  return new TextEncoder().encode(cabecalho).length + base64 + 2 * Math.max(linhas - 1, 0);
}

/** Fim da mensagem (fecha o separador principal). */
export function fimDaMensagem(separador: string): string {
  return `--${separador}--${CRLF}`;
}

export type ImagemEmbutida = { cid: string; tipo: string; base64: string; nome: string };

export type CabecalhosMensagem = {
  de: { nome: string; email: string };
  para: string[];
  copia: string[];
  assunto: string;
  /** `<id@dominio>`. */
  messageId: string;
  /** Resposta na mesma conversa (partes 2 em diante). */
  emResposta?: string | null;
  /** `Message-ID` do primeiro e-mail da conversa (sem ele, a própria mensagem abre a conversa). */
  raiz?: string | null;
};

/**
 * Referência comum a todos os e-mails de uma conversa, derivada do `Message-ID` do primeiro.
 * O Gmail pode trocar o `Message-ID` que mandamos pelo dele; aí o `In-Reply-To` da resposta
 * aponta para um e-mail que o destinatário nunca recebeu e a caixa dele não junta os dois.
 * Como todos levam esta mesma referência em `References`, a conversa se junta de qualquer jeito.
 */
export function ancoraDaConversa(messageIdRaiz: string): string {
  return messageIdRaiz.replace(/^<(.*)>$/, '<conversa.$1>');
}

/**
 * Começo da mensagem: cabeçalhos, texto puro e HTML (com as imagens embutidas por `cid:`).
 * Os anexos vêm depois, cada um começando por `--separador`, e a mensagem termina com
 * `fimDaMensagem(separador)`.
 */
export function inicioDaMensagem(
  cabecalhos: CabecalhosMensagem,
  corpo: { texto: string; html: string; imagens: ImagemEmbutida[] },
  separador: string,
): string {
  const alternativo = `${separador}_alt`;
  const relacionado = `${separador}_rel`;
  const linhas = [
    `From: ${enderecoComNome(cabecalhos.de.nome, cabecalhos.de.email)}`,
    `To: ${cabecalhos.para.join(', ')}`,
    ...(cabecalhos.copia.length ? [`Cc: ${cabecalhos.copia.join(', ')}`] : []),
    `Subject: ${codificarCabecalho(cabecalhos.assunto)}`,
    `Message-ID: ${cabecalhos.messageId}`,
    ...(cabecalhos.emResposta ? [`In-Reply-To: ${cabecalhos.emResposta}`] : []),
    `References: ${[ancoraDaConversa(cabecalhos.raiz ?? cabecalhos.messageId), cabecalhos.emResposta].filter(Boolean).join(' ')}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${separador}"`,
    '',
    `--${separador}`,
    `Content-Type: multipart/alternative; boundary="${alternativo}"`,
    '',
    `--${alternativo}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    base64EmLinhas(textoParaBase64(corpo.texto)),
    `--${alternativo}`,
    `Content-Type: multipart/related; boundary="${relacionado}"`,
    '',
    `--${relacionado}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    base64EmLinhas(textoParaBase64(corpo.html)),
    ...corpo.imagens.flatMap((imagem) => [
      `--${relacionado}`,
      `Content-Type: ${imagem.tipo}; ${parametroNome(imagem.nome)}`,
      `Content-Disposition: inline; ${parametroArquivo(imagem.nome)}`,
      `Content-ID: <${imagem.cid}>`,
      'Content-Transfer-Encoding: base64',
      '',
      base64EmLinhas(imagem.base64),
    ]),
    `--${relacionado}--`,
    `--${alternativo}--`,
    '',
  ];
  return linhas.join(CRLF);
}

/**
 * Divide os anexos em partes de até `limiteBytes` (tamanho original dos arquivos), na ordem em
 * que vieram (requisitos §10.3: acima do limite, o e-mail sai em partes na mesma conversa).
 * Um arquivo maior que o limite vai sozinho numa parte. Sempre há pelo menos uma parte.
 */
export function dividirEmPartes<T extends { tamanho: number }>(
  anexos: T[],
  limiteBytes: number,
): T[][] {
  const partes: T[][] = [[]];
  let usado = 0;
  for (const anexo of anexos) {
    const atual = partes[partes.length - 1];
    if (atual.length && usado + anexo.tamanho > limiteBytes) {
      partes.push([anexo]);
      usado = anexo.tamanho;
    } else {
      atual.push(anexo);
      usado += anexo.tamanho;
    }
  }
  return partes;
}
