import { encode } from 'uqr';
import { barrasCode128, modulosCode128, textoValidoCode128 } from '@/shared/codigo-barras';
import { moduloEmMm } from '@/shared/documentos-regras';

/**
 * Código de barras Code 128 em SVG, com as medidas em milímetros. Com `dpi`, a barra mais fina
 * fica com um número inteiro de pontos da impressora (Zebra), para a leitura não falhar.
 */
export function CodigoBarras({
  texto,
  larguraMm,
  alturaMm,
  dpi = 300,
}: {
  texto: string;
  larguraMm: number;
  alturaMm: number;
  dpi?: number;
}) {
  if (!textoValidoCode128(texto)) return null;
  const total = modulosCode128(texto).length;
  const modulo = moduloEmMm(total, larguraMm, dpi);
  const largura = total * modulo;
  return (
    <svg
      role="img"
      aria-label={`Código de barras ${texto}`}
      width={`${largura}mm`}
      height={`${alturaMm}mm`}
      viewBox={`0 0 ${total} 1`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
    >
      {barrasCode128(texto).map((b) => (
        <rect key={b.x} x={b.x} y={0} width={b.largura} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}

/** QR Code em SVG (ex.: chave de acesso da NF), no tamanho pedido em milímetros. */
export function CodigoQr({ texto, ladoMm }: { texto: string; ladoMm: number }) {
  const { data, size } = encode(texto, { ecc: 'M', border: 0 });
  return (
    <svg
      role="img"
      aria-label="QR Code da nota"
      width={`${ladoMm}mm`}
      height={`${ladoMm}mm`}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
    >
      <path
        fill="currentColor"
        d={data
          .flatMap((linha, y) => linha.map((preto, x) => (preto ? `M${x} ${y}h1v1h-1z` : '')))
          .join('')}
      />
    </svg>
  );
}
