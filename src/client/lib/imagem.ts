/**
 * Prepara a foto da nota no navegador (requisitos §7): reduz, grava o carimbo numa faixa
 * embaixo (rodada 7) e comprime em JPEG até o tamanho definido no Admin (~300 KB).
 */
export async function prepararFoto(
  arquivo: Blob,
  linhasCarimbo: string[],
  tamanhoKb: number,
): Promise<Blob> {
  let imagem: ImageBitmap;
  try {
    imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Não foi possível abrir a imagem. Use uma foto em JPEG ou PNG.');
  }

  const alvo = tamanhoKb * 1024;
  let maiorLado = 1600;
  let ultima: Blob | null = null;
  try {
    while (maiorLado >= 640) {
      const canvas = desenhar(imagem, maiorLado, linhasCarimbo);
      for (const qualidade of [0.82, 0.72, 0.62, 0.52]) {
        ultima = await paraJpeg(canvas, qualidade);
        if (ultima.size <= alvo) return ultima;
      }
      maiorLado = Math.round(maiorLado * 0.75);
    }
  } finally {
    imagem.close();
  }
  // Foto com muito detalhe: fica a menor que conseguimos.
  return ultima!;
}

function desenhar(imagem: ImageBitmap, maiorLado: number, linhas: string[]) {
  const escala = Math.min(1, maiorLado / Math.max(imagem.width, imagem.height));
  const largura = Math.round(imagem.width * escala);
  const altura = Math.round(imagem.height * escala);
  const canvas = document.createElement('canvas');
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(imagem, 0, 0, largura, altura);

  if (linhas.length) {
    const fonte = Math.max(14, Math.round(Math.min(largura, altura) * 0.035));
    const entrelinha = Math.round(fonte * 1.3);
    const margem = Math.round(fonte * 0.6);
    const faixa = entrelinha * linhas.length + margem * 2;
    // Gravado na imagem: não segue o tema da tela (mesma faixa escura do protótipo).
    ctx.fillStyle = 'rgba(10, 14, 38, 0.72)';
    ctx.fillRect(0, altura - faixa, largura, faixa);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${fonte}px Barlow, Arial, sans-serif`;
    ctx.textBaseline = 'top';
    linhas.forEach((linha, i) => {
      ctx.fillText(linha, margem, altura - faixa + margem + i * entrelinha, largura - margem * 2);
    });
  }
  return canvas;
}

function paraJpeg(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob> {
  return new Promise((resolver, rejeitar) =>
    canvas.toBlob(
      (blob) => (blob ? resolver(blob) : rejeitar(new Error('Não foi possível preparar a foto.'))),
      'image/jpeg',
      qualidade,
    ),
  );
}
