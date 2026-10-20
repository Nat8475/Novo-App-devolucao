import { useCallback, useEffect, useRef, useState } from 'react';

/** Atrasos do menu oculto (requisitos §16.1): abrir na lateral, abrir no topo e fechar. */
export const ATRASO_ABRIR_LATERAL = 150;
export const ATRASO_ABRIR_TOPO = 250;
export const ATRASO_FECHAR = 300;

/**
 * Estado do menu oculto (rodada 2, `3-estrutura.html`): abre ao encostar o mouse na borda, por
 * cima do conteúdo, e fecha ao tirar; o alfinete 📌 o deixa aberto (até soltar o alfinete) e o
 * `Ctrl+B` abre e fecha.
 */
export function useMenuOculto() {
  const [aberto, setAberto] = useState(false);
  const [fixado, setFixado] = useState(false);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);

  const cancelar = useCallback(() => clearTimeout(espera.current), []);
  useEffect(() => cancelar, [cancelar]);

  const abrirDepois = useCallback(
    (atraso: number) => {
      cancelar();
      espera.current = setTimeout(() => setAberto(true), atraso);
    },
    [cancelar],
  );

  const fecharDepois = useCallback(() => {
    cancelar();
    const tentar = () => {
      // Uma lista do menu aberta (Mais, conta, favoritos) fica fora dele: espera fechar.
      if (document.querySelector('[data-radix-popper-content-wrapper]')) {
        espera.current = setTimeout(tentar, ATRASO_FECHAR);
      } else setAberto(false);
    };
    espera.current = setTimeout(tentar, ATRASO_FECHAR);
  }, [cancelar]);

  const alternar = useCallback(() => {
    cancelar();
    setAberto((a) => !a);
    setFixado(false);
  }, [cancelar]);

  const fechar = useCallback(() => {
    cancelar();
    setAberto(false);
    setFixado(false);
  }, [cancelar]);

  const alternarFixado = useCallback(() => {
    setFixado((f) => !f);
    setAberto(true);
  }, []);

  return {
    aberto: aberto || fixado,
    fixado,
    abrirDepois,
    /** O mouse saiu do menu: fecha depois do atraso, se não estiver fixado. */
    fecharDepois: fixado ? cancelar : fecharDepois,
    /** O mouse voltou ao menu antes de fechar. */
    manter: cancelar,
    alternar,
    fechar,
    alternarFixado,
  };
}

export type MenuOculto = ReturnType<typeof useMenuOculto>;
