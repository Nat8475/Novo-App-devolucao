import { GripVertical } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { useToque } from '@/client/lib/usar-tela';
import { cn } from '@/client/lib/utils';

/** Antes de qual item (0 a n) o arrastado cai: metade de cima do item = antes dele. */
function vaga(e: DragEvent<HTMLElement>, i: number) {
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientY < r.top + r.height / 2 ? i : i + 1;
}

/**
 * Ordenar arrastando (API nativa do HTML5) uma lista que já tem as setas de subir e descer.
 * Arrastar é a mais: no toque o HTML5 não arrasta, então lá ficam só as setas (que também
 * servem ao teclado e ao leitor de tela). `item(i, aoMover, classe)` dá as props de cada `<li>`,
 * com a linha de onde vai cair; `aoMover(de, para)` é a mesma gravação que as setas usam.
 */
export function useListaOrdenavel() {
  const toque = useToque();
  const [de, setDe] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const parar = () => {
    setDe(null);
    setAlvo(null);
  };

  function item(i: number, aoMover: (de: number, para: number) => void, classe?: string) {
    if (toque) return { className: classe };
    return {
      draggable: true,
      onDragStart: (e: DragEvent<HTMLElement>) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(i));
        setDe(i);
      },
      onDragEnd: parar,
      onDragOver: (e: DragEvent<HTMLElement>) => {
        // Só aceita o que saiu desta lista.
        if (de === null) return;
        e.preventDefault();
        setAlvo(vaga(e, i));
      },
      onDrop: (e: DragEvent<HTMLElement>) => {
        if (de === null) return;
        e.preventDefault();
        const v = vaga(e, i);
        const para = v > de ? v - 1 : v;
        if (para !== de) aoMover(de, para);
        parar();
      },
      className: cn(
        classe,
        de === i && 'opacity-50',
        alvo === i && de !== null && 'shadow-[inset_0_3px_0_var(--primary)]',
        alvo === i + 1 && de !== null && 'shadow-[inset_0_-3px_0_var(--primary)]',
      ),
    };
  }

  return { item };
}

/** Alça de arrastar (`grip`, como nos protótipos). Some no toque, onde só as setas ordenam. */
export function AlcaArrastar({ rotulo }: { rotulo: string }) {
  const toque = useToque();
  if (toque) return null;
  return (
    <span
      role="img"
      aria-label={`Arrastar ${rotulo} para mudar a ordem`}
      title="Arraste para mudar a ordem"
      className="shrink-0 cursor-grab text-ink3"
    >
      <GripVertical aria-hidden className="size-4" />
    </span>
  );
}
