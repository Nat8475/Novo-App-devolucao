import { useSyncExternalStore } from 'react';

function useMidia(consulta: string): boolean {
  return useSyncExternalStore(
    (aoMudar) => {
      const midia = window.matchMedia(consulta);
      midia.addEventListener('change', aoMudar);
      return () => midia.removeEventListener('change', aoMudar);
    },
    () => window.matchMedia(consulta).matches,
    () => false,
  );
}

/**
 * Tela estreita: coletor em pé e celular (abaixo de 768 px, o mesmo ponto em que o menu vira ☰;
 * design.md §14, rodada 8).
 */
export function useTelaEstreita(): boolean {
  return useMidia('(max-width: 767.98px)');
}

/** Tela de toque (tablet, coletor, celular): alvos maiores e câmera (design.md §14). */
export function useToque(): boolean {
  return useMidia('(pointer: coarse)');
}
