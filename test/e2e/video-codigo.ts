import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Code128Reader } from '@zxing/library';

/**
 * Vídeo de câmera falso (formato y4m, que o Chromium aceita com
 * `--use-file-for-fake-video-capture`) mostrando o código de barras do DANFE com a chave dada,
 * em Code 128 (conjunto C, como no DANFE).
 */
export function gerarVideoCodigo(chave: string, caminho: string) {
  const padroes = (Code128Reader as unknown as { CODE_PATTERNS: number[][] }).CODE_PATTERNS;
  const INICIO_C = 105;
  const PARADA = 106;
  const dados = chave.match(/\d\d/g)!.map(Number);
  const verificador = dados.reduce((soma, valor, i) => soma + valor * (i + 1), INICIO_C) % 103;
  const simbolos = [INICIO_C, ...dados, verificador, PARADA];
  // Larguras alternando barra e espaço; a parada termina com a barra final de 2 módulos.
  const larguras = simbolos.flatMap((s) => [...padroes[s]]);
  if (larguras.length % 2 === 0) larguras.push(2);

  const largura = 640;
  const altura = 480;
  const modulo = 2;
  const total = larguras.reduce((t, l) => t + l, 0) * modulo;
  const y = new Uint8Array(largura * altura).fill(235);
  let x = Math.floor((largura - total) / 2);
  larguras.forEach((l, i) => {
    const preto = i % 2 === 0;
    for (let k = 0; k < l * modulo; k++, x++) {
      if (!preto) continue;
      for (let linha = 160; linha < 320; linha++) y[linha * largura + x] = 20;
    }
  });
  const cor = new Uint8Array((largura / 2) * (altura / 2) * 2).fill(128);

  const cabecalho = Buffer.from(`YUV4MPEG2 W${largura} H${altura} F10:1 Ip A1:1 C420jpeg\n`);
  const quadro = Buffer.concat([Buffer.from('FRAME\n'), Buffer.from(y), Buffer.from(cor)]);
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, Buffer.concat([cabecalho, quadro, quadro, quadro]));
}
