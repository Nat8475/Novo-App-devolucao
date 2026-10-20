import { ArrowRight, FileText, ScanBarcode, Truck } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/client/components/ui/button';
import { cn } from '@/client/lib/utils';
import { alvoVisivel, type PassoTour } from './passos-tour';

const LARGURA_CARTAO = 340;
const MARGEM = 16;

/** Boas-vindas do tour (rodada 7, tela 1). */
export function BoasVindas({
  nome,
  aoComecar,
  aoPular,
}: {
  nome: string;
  aoComecar: () => void;
  aoPular: () => void;
}) {
  const primeiroNome = nome.trim().split(/\s+/)[0];
  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && aoPular()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[rgba(var(--shadow),0.55)]" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(30rem,calc(100vw-2rem))] -translate-1/2 rounded-l bg-surface p-6 shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line">
          <Dialog.Title className="t-h2 text-title">
            {primeiroNome ? `Boas-vindas, ${primeiroNome}` : 'Boas-vindas'}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-[0.92rem] text-ink2">
            Em 1 minuto mostramos onde fica cada coisa. Você pode pular e rever quando quiser no
            botão de ajuda.
          </Dialog.Description>
          <ul className="mt-5 flex flex-col gap-3">
            {[
              {
                Icone: ScanBarcode,
                t: 'Lançamento',
                d: 'Leia o código do DANFE; o resto vem da SEFAZ.',
              },
              {
                Icone: FileText,
                t: 'Notas',
                d: 'Tudo o que está no depósito, com filtros e visões.',
              },
              { Icone: Truck, t: 'Transferências', d: 'Programe a saída e acompanhe a entrega.' },
            ].map(({ Icone, t, d }) => (
              <li key={t} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-m bg-sel text-primary">
                  <Icone aria-hidden className="size-4.5" />
                </span>
                <span className="text-[0.88rem] text-ink2">
                  <b className="block text-ink">{t}</b>
                  {d}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" onClick={aoPular}>
              Pular o tour
            </Button>
            <Button onClick={aoComecar} autoFocus>
              Começar
              <ArrowRight aria-hidden />
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * Passo a passo do tour (rodada 7, tela 2): escurece a tela, destaca uma parte por vez e
 * explica num cartão ao lado. Esc ou "Pular" encerram.
 */
export function PassosTour({
  passos,
  aoConcluir,
}: {
  passos: PassoTour[];
  aoConcluir: () => void;
}) {
  const [indice, setIndice] = useState(0);
  const [retangulo, setRetangulo] = useState<DOMRect | null>(null);
  const proximoRef = useRef<HTMLButtonElement>(null);
  const passo = passos[indice];
  const ultimo = indice === passos.length - 1;

  useLayoutEffect(() => {
    const medir = () => setRetangulo(alvoVisivel(passo.alvo)?.getBoundingClientRect() ?? null);
    alvoVisivel(passo.alvo)?.scrollIntoView({ block: 'nearest' });
    medir();
    proximoRef.current?.focus();
    window.addEventListener('resize', medir);
    window.addEventListener('scroll', medir, true);
    return () => {
      window.removeEventListener('resize', medir);
      window.removeEventListener('scroll', medir, true);
    };
  }, [passo]);

  useEffect(() => {
    const teclas = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoConcluir();
    };
    window.addEventListener('keydown', teclas);
    return () => window.removeEventListener('keydown', teclas);
  }, [aoConcluir]);

  // Cartão abaixo do destaque; sem espaço, acima. Sempre dentro da tela.
  const posicao = (() => {
    if (!retangulo) return { left: MARGEM, top: MARGEM };
    const largura = Math.min(LARGURA_CARTAO, window.innerWidth - 2 * MARGEM);
    const left = Math.max(MARGEM, Math.min(retangulo.left, window.innerWidth - largura - MARGEM));
    const abaixo = retangulo.bottom + 12;
    if (abaixo + 220 < window.innerHeight) return { left, top: abaixo };
    if (retangulo.top > 240) return { left, bottom: window.innerHeight - retangulo.top + 12 };
    // Alvo alto (ex.: o menu lateral inteiro): ao lado.
    return {
      left: Math.min(retangulo.right + 12, window.innerWidth - largura - MARGEM),
      top: MARGEM * 5,
    };
  })();

  return (
    <div className="fixed inset-0 z-50">
      {retangulo && (
        <div
          aria-hidden
          className="pointer-events-none fixed rounded-m shadow-[0_0_0_9999px_rgba(var(--shadow),0.55)] outline-2 outline-primary"
          style={{
            left: retangulo.left - 4,
            top: retangulo.top - 4,
            width: retangulo.width + 8,
            height: retangulo.height + 8,
          }}
        />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-titulo"
        aria-describedby="tour-texto"
        className="fixed w-[min(21.25rem,calc(100vw-2rem))] rounded-l bg-surface p-4.5 shadow-[0_24px_60px_-20px_rgba(var(--shadow),0.5)] [[data-tema=alto-contraste]_&]:border-2 [[data-tema=alto-contraste]_&]:border-line"
        style={posicao}
      >
        <p className="t-label text-ink3">
          Passo {indice + 1} de {passos.length}
        </p>
        <h2 id="tour-titulo" className="t-h3 mt-1 text-title">
          {passo.titulo}
        </h2>
        <p id="tour-texto" className="mt-1.5 text-[0.88rem] text-ink2">
          {passo.texto}
        </p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div aria-hidden className="flex gap-1">
            {passos.map((p, i) => (
              <i
                key={p.id}
                className={cn('size-1.5 rounded-full bg-line', i === indice && 'w-4 bg-primary')}
              />
            ))}
          </div>
          <div className="flex gap-1.5">
            {indice === 0 ? (
              <Button variant="ghost" size="sm" onClick={aoConcluir}>
                Pular
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setIndice(indice - 1)}>
                Voltar
              </Button>
            )}
            <Button
              ref={proximoRef}
              size="sm"
              onClick={() => (ultimo ? aoConcluir() : setIndice(indice + 1))}
            >
              {ultimo ? 'Concluir' : 'Próximo'}
              {!ultimo && <ArrowRight aria-hidden />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
