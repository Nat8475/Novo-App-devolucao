import { CircleAlert, CircleCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Preferencias } from '@/shared/preferencias';
import { cn } from '@/client/lib/utils';

type AvisoTela = { id: number; texto: string; tom: 'ok' | 'erro' };

const ouvintes = new Set<(aviso: AvisoTela) => void>();
let proximoId = 1;

/**
 * Aviso rápido na tela ("Atalho salvo"), na posição e pelo tempo que a pessoa escolheu em Meu
 * perfil (requisitos §16.2, "Avisos na tela"). Pode ser chamado de qualquer tela.
 */
export function avisarNaTela(texto: string, tom: AvisoTela['tom'] = 'ok') {
  const aviso = { id: proximoId++, texto, tom };
  for (const ouvinte of ouvintes) ouvinte(aviso);
}

const POSICOES: Record<Preferencias['avisosPosicao'], string> = {
  'baixo-direita': 'bottom-4 right-4 items-end',
  'baixo-centro': 'bottom-4 left-1/2 -translate-x-1/2 items-center',
  'topo-direita': 'top-4 right-4 items-end',
  'topo-centro': 'top-4 left-1/2 -translate-x-1/2 items-center',
};

/** Onde os avisos aparecem (fica no shell). */
export function AvisosTela({
  posicao,
  segundos,
}: {
  posicao: Preferencias['avisosPosicao'];
  segundos: number;
}) {
  const [avisos, setAvisos] = useState<AvisoTela[]>([]);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    function aoAvisar(aviso: AvisoTela) {
      setAvisos((lista) => [...lista.slice(-2), aviso]);
      const timer = setTimeout(() => {
        timers.delete(timer);
        setAvisos((lista) => lista.filter((a) => a.id !== aviso.id));
      }, segundos * 1000);
      timers.add(timer);
    }
    ouvintes.add(aoAvisar);
    return () => {
      ouvintes.delete(aoAvisar);
      for (const t of timers) clearTimeout(t);
    };
  }, [segundos]);

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="avisos-tela"
      data-posicao={posicao}
      className={cn('pointer-events-none fixed z-60 flex flex-col gap-2', POSICOES[posicao])}
    >
      {avisos.map((a) => {
        const Icone = a.tom === 'erro' ? CircleAlert : CircleCheck;
        return (
          <p
            key={a.id}
            className="pointer-events-auto flex max-w-[min(26rem,calc(100vw-2rem))] items-center gap-2 rounded-m border-(length:--border_w) border-line bg-surface px-3.5 py-2.5 text-[0.9rem] text-ink shadow-[0_12px_32px_-10px_rgba(var(--shadow),0.35)] animate-in fade-in-0"
          >
            <Icone
              aria-hidden
              className={cn('size-4.5 shrink-0', a.tom === 'erro' ? 'text-err' : 'text-ok')}
            />
            {a.texto}
          </p>
        );
      })}
    </div>
  );
}
