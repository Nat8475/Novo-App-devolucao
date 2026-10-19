/**
 * Leitura de código de barras pela câmera, nos formatos pedidos (DANFE no lançamento e na busca;
 * etiqueta sorter na conferência).
 * Usa o leitor do próprio navegador quando existe (Chrome no Android) e, sem ele (Safari no
 * iPhone, Chrome no computador), a biblioteca ZXing, carregada só quando a câmera abre.
 */

type Parar = () => void;

/** O aparelho tem câmera acessível pelo navegador (só em HTTPS ou no computador local). */
export function cameraDisponivel(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

/** Abre a câmera de trás no elemento de vídeo. */
export async function abrirCamera(video: HTMLVideoElement): Promise<MediaStream> {
  const fluxo = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
    audio: false,
  });
  video.srcObject = fluxo;
  video.setAttribute('playsinline', 'true');
  video.muted = true;
  await video.play();
  return fluxo;
}

export function fecharCamera(fluxo: MediaStream | null) {
  fluxo?.getTracks().forEach((faixa) => faixa.stop());
}

/** Mensagem pronta para a tela a partir do erro do `getUserMedia`. */
export function mensagemErroCamera(erro: unknown): string {
  const nome = erro instanceof DOMException ? erro.name : '';
  if (nome === 'NotAllowedError' || nome === 'SecurityError') {
    return 'Sem permissão para usar a câmera. Libere a câmera para este site nas configurações do navegador e tente de novo.';
  }
  if (nome === 'NotFoundError' || nome === 'OverconstrainedError') {
    return 'Nenhuma câmera encontrada neste aparelho. Use o leitor ou digite a chave.';
  }
  if (nome === 'NotReadableError') {
    return 'A câmera está sendo usada por outro aplicativo. Feche-o e tente de novo.';
  }
  return 'Não foi possível abrir a câmera. Tente de novo ou digite a chave.';
}

type DetectorNativo = { detect: (fonte: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type ClasseDetector = {
  new (opcoes: { formats: string[] }): DetectorNativo;
  getSupportedFormats: () => Promise<string[]>;
};

/** Formatos de código lidos pela câmera (nomes do leitor do navegador). */
export type FormatoCodigo = 'code_128' | 'qr_code' | 'itf' | 'ean_13';

/** DANFE: Code 128 com a chave de acesso. */
export const FORMATOS_DANFE: FormatoCodigo[] = ['code_128'];

/** Etiqueta sorter: QR (SGTIN-96) e código de barras do GTIN (ITF-14, GS1-128, EAN). */
export const FORMATOS_ETIQUETA: FormatoCodigo[] = ['qr_code', 'itf', 'code_128', 'ean_13'];

/**
 * Lê os códigos do vídeo até `parar()`; cada leitura chama `aoLer` com o texto do código.
 * O primeiro formato é o principal: sem ele no leitor do navegador, usa o ZXing. `insistir`
 * gasta mais processamento por quadro para ler códigos longos e finos (o do DANFE).
 */
export async function lerCodigos(
  video: HTMLVideoElement,
  aoLer: (texto: string) => void,
  {
    formatos = FORMATOS_DANFE,
    insistir = false,
  }: { formatos?: FormatoCodigo[]; insistir?: boolean } = {},
): Promise<Parar> {
  const Nativo = (window as unknown as { BarcodeDetector?: ClasseDetector }).BarcodeDetector;
  const suportados = Nativo ? await Nativo.getSupportedFormats().catch((): string[] => []) : [];
  if (Nativo && suportados.includes(formatos[0])) {
    const detector = new Nativo({ formats: formatos.filter((f) => suportados.includes(f)) });
    let ativo = true;
    const ciclo = async () => {
      if (!ativo) return;
      try {
        for (const codigo of await detector.detect(video)) aoLer(codigo.rawValue);
      } catch {
        // Quadro ainda sem imagem: tenta no próximo.
      }
      if (ativo) setTimeout(() => void ciclo(), 200);
    };
    void ciclo();
    return () => {
      ativo = false;
    };
  }

  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]);
  const doZxing: Record<FormatoCodigo, number> = {
    code_128: BarcodeFormat.CODE_128,
    qr_code: BarcodeFormat.QR_CODE,
    itf: BarcodeFormat.ITF,
    ean_13: BarcodeFormat.EAN_13,
  };
  const dicas = new Map<number, unknown>([
    [DecodeHintType.POSSIBLE_FORMATS, formatos.map((f) => doZxing[f])],
  ]);
  if (insistir) dicas.set(DecodeHintType.TRY_HARDER, true);
  const leitor = new BrowserMultiFormatReader(dicas, { delayBetweenScanAttempts: 150 });
  const controles = await leitor.decodeFromVideoElement(video, (resultado) => {
    if (resultado) aoLer(resultado.getText());
  });
  return () => controles.stop();
}
