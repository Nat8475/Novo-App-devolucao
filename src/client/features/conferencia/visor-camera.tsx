import { LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/client/components/ui/button';
import {
  abrirCamera,
  fecharCamera,
  FORMATOS_ETIQUETA,
  lerCodigos,
  mensagemErroCamera,
} from '@/client/features/camera/ler-codigo';

type Parar = () => void;

/**
 * Visor da câmera dentro da tela da conferência (rodada 4, celular 3B): mira com a linha
 * vermelha. O mesmo código seguido é ignorado por 2 s (a câmera lê várias vezes por segundo).
 */
export function VisorCamera({ aoLer, dica }: { aoLer: (texto: string) => void; dica: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<'abrindo' | 'lendo' | { erro: string }>('abrindo');
  const [tentativa, setTentativa] = useState(0);
  const aoLerRef = useRef(aoLer);
  useEffect(() => {
    aoLerRef.current = aoLer;
  });

  useEffect(() => {
    let fluxo: MediaStream | null = null;
    let parar: Parar | null = null;
    let ativo = true;
    let ultimo = { texto: '', em: 0 };
    void (async () => {
      try {
        fluxo = await abrirCamera(video.current!);
        if (!ativo) return fecharCamera(fluxo);
        parar = await lerCodigos(
          video.current!,
          (texto) => {
            const agora = Date.now();
            if (texto === ultimo.texto && agora - ultimo.em < 2000) return;
            ultimo = { texto, em: agora };
            aoLerRef.current(texto);
          },
          { formatos: FORMATOS_ETIQUETA },
        );
        if (ativo) setEstado('lendo');
        else parar();
      } catch (erro) {
        if (ativo) setEstado({ erro: mensagemErroCamera(erro) });
      }
    })();
    return () => {
      ativo = false;
      parar?.();
      fecharCamera(fluxo);
    };
  }, [tentativa]);

  return (
    <div className="relative h-40 overflow-hidden rounded-l bg-side text-white">
      <video
        ref={video}
        muted
        playsInline
        aria-hidden
        className="absolute inset-0 size-full object-cover"
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3">
        {typeof estado === 'object' ? (
          <div role="alert" className="text-center text-[0.86rem]">
            <p>{estado.erro}</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-2"
              onClick={() => {
                setEstado('abrindo');
                setTentativa((t) => t + 1);
              }}
            >
              Tentar de novo
            </Button>
          </div>
        ) : (
          <>
            <div className="relative h-24 w-3/5 max-w-60 rounded-[12px] border-[3px] border-white">
              <span aria-hidden className="absolute inset-x-0 top-1/2 h-0.5 bg-red" />
            </div>
            <p role="status" className="text-[0.8rem]">
              {estado === 'abrindo' ? (
                <span className="inline-flex items-center gap-2">
                  <LoaderCircle aria-hidden className="size-4 animate-spin" /> Abrindo a câmera…
                </span>
              ) : (
                dica
              )}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
