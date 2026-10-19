import { ArrowLeft, LoaderCircle } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { chaveDoCodigo } from '@/shared/nfe/chave-acesso';
import { Button } from '@/client/components/ui/button';
import {
  abrirCamera,
  FORMATOS_DANFE,
  fecharCamera,
  lerCodigos,
  mensagemErroCamera,
} from './ler-codigo';

/**
 * Leitura do código de barras do DANFE pela câmera (rodada 7, "Buscar pela câmera"; rodada 8,
 * "toque na câmera"): tela cheia com a mira. A cada chave válida chama `aoLer` e pausa enquanto
 * houver `resultado` na folha de baixo (ex.: "NFD encontrada · Abrir a nota").
 */
export function LeitorCamera({
  aberto,
  aoFechar,
  aoLer,
  resultado,
}: {
  aberto: boolean;
  aoFechar: () => void;
  aoLer: (chave: string) => void;
  /** Folha de baixo depois da leitura; enquanto existir, a câmera não lê outra chave. */
  resultado?: ReactNode;
}) {
  return (
    <Dialog.Root open={aberto} onOpenChange={(abrir) => !abrir && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby="leitor-camera-dica"
          className="fixed inset-0 z-50 flex flex-col bg-side text-white"
        >
          <Visor aoFechar={aoFechar} aoLer={aoLer} resultado={resultado} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type Estado = { tipo: 'abrindo' } | { tipo: 'lendo' } | { tipo: 'erro'; mensagem: string };

function Visor({
  aoFechar,
  aoLer,
  resultado,
}: {
  aoFechar: () => void;
  aoLer: (chave: string) => void;
  resultado?: ReactNode;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<Estado>({ tipo: 'abrindo' });
  const [tentativa, setTentativa] = useState(0);
  // A leitura acontece fora do React: os valores atuais ficam em refs.
  const pausado = useRef(false);
  const aoLerRef = useRef(aoLer);
  useEffect(() => {
    pausado.current = Boolean(resultado);
    aoLerRef.current = aoLer;
  });

  useEffect(() => {
    let fluxo: MediaStream | null = null;
    let parar: (() => void) | null = null;
    let ativo = true;
    void (async () => {
      try {
        fluxo = await abrirCamera(video.current!);
        if (!ativo) return fecharCamera(fluxo);
        parar = await lerCodigos(
          video.current!,
          (texto) => {
            const chave = chaveDoCodigo(texto);
            if (!chave || pausado.current) return;
            pausado.current = true;
            navigator.vibrate?.(80);
            aoLerRef.current(chave);
          },
          { formatos: FORMATOS_DANFE, insistir: true },
        );
        if (ativo) setEstado({ tipo: 'lendo' });
        else parar();
      } catch (erro) {
        if (ativo) setEstado({ tipo: 'erro', mensagem: mensagemErroCamera(erro) });
      }
    })();
    return () => {
      ativo = false;
      parar?.();
      fecharCamera(fluxo);
    };
  }, [tentativa]);

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b-3 border-red bg-side px-1.5 py-1.5">
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar a câmera"
          className="grid size-11 place-items-center rounded-m hover:bg-sidehover"
        >
          <ArrowLeft aria-hidden className="size-5.5" />
        </button>
        <Dialog.Title className="font-display text-[1.25rem] font-bold tracking-[0.03em] uppercase">
          Ler código
        </Dialog.Title>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video
          ref={video}
          muted
          playsInline
          aria-hidden
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 grid place-items-center p-6">
          {estado.tipo === 'erro' ? (
            <div role="alert" className="max-w-80 text-center">
              <p className="text-[0.95rem] leading-relaxed">{estado.mensagem}</p>
              <Button
                variant="secondary"
                className="mt-4"
                onClick={() => {
                  setEstado({ tipo: 'abrindo' });
                  setTentativa((t) => t + 1);
                }}
              >
                Tentar de novo
              </Button>
            </div>
          ) : (
            <div className="flex w-full max-w-90 flex-col items-center gap-4">
              <div className="relative h-32 w-full rounded-[14px] border-[3px] border-white shadow-[0_0_0_100vmax_rgba(var(--shadow),0.5)]">
                <span aria-hidden className="absolute inset-x-3 top-1/2 h-0.5 bg-red" />
              </div>
              <p id="leitor-camera-dica" role="status" className="text-center text-[0.9rem]">
                {estado.tipo === 'abrindo' ? (
                  <span className="inline-flex items-center gap-2">
                    <LoaderCircle aria-hidden className="size-4 animate-spin" /> Abrindo a câmera…
                  </span>
                ) : (
                  'Aponte para o código de barras do DANFE'
                )}
              </p>
            </div>
          )}
        </div>
      </div>

      {resultado && (
        <div className="shrink-0 rounded-t-[18px] bg-surface px-4 pt-2.5 pb-5 text-ink">
          <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line" />
          {resultado}
        </div>
      )}
    </>
  );
}
