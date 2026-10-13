/**
 * Leitura de código de barras pela câmera (DANFE: Code 128 com a chave de acesso).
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

/** Lê os códigos do vídeo até `parar()`; cada leitura chama `aoLer` com o texto do código. */
export async function lerCodigos(
  video: HTMLVideoElement,
  aoLer: (texto: string) => void,
): Promise<Parar> {
  const Nativo = (window as unknown as { BarcodeDetector?: ClasseDetector }).BarcodeDetector;
  if (
    Nativo &&
    (await Nativo.getSupportedFormats().catch((): string[] => [])).includes('code_128')
  ) {
    const detector = new Nativo({ formats: ['code_128'] });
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
  const dicas = new Map<number, unknown>([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const leitor = new BrowserMultiFormatReader(dicas, { delayBetweenScanAttempts: 150 });
  const controles = await leitor.decodeFromVideoElement(video, (resultado) => {
    if (resultado) aoLer(resultado.getText());
  });
  return () => controles.stop();
}
