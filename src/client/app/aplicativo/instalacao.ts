import { useSyncExternalStore } from 'react';

/**
 * Instalar como aplicativo (requisitos §14 e §18; rodada 4, "Aplicativo instalado"): registra o
 * service worker e guarda o pedido de instalação do navegador (Chrome e Edge; no Safari do
 * iPhone a instalação é pelo menu Compartilhar › Adicionar à Tela de Início).
 */

type PedidoInstalacao = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let pedido: PedidoInstalacao | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((ouvir) => ouvir());

/** Chamado uma vez, antes das telas: o navegador pode pedir a instalação logo ao abrir. */
export function prepararAplicativo() {
  window.addEventListener('beforeinstallprompt', (evento) => {
    // Em vez da barra do navegador, o aviso do sistema (rodada 4).
    evento.preventDefault();
    pedido = evento as PedidoInstalacao;
    avisar();
  });
  window.addEventListener('appinstalled', () => {
    pedido = null;
    avisar();
  });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Sem service worker o sistema funciona igual; só não dá para instalar.
      });
    });
  }
}

/** Aberto como aplicativo instalado (tela cheia, sem a barra do navegador). */
export function abertoComoAplicativo(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

const CHAVE_ADIADO = 'rms:instalar-adiado-em';
const ADIAR_POR = 30 * 86_400_000;

function adiadoRecentemente(agora = Date.now()) {
  try {
    const em = Number(localStorage.getItem(CHAVE_ADIADO));
    return Boolean(em) && agora - em < ADIAR_POR;
  } catch {
    return false;
  }
}

/** O pedido de instalação disponível agora (`null` se o navegador não ofereceu ou foi adiado). */
export function usePedidoInstalacao() {
  const atual = useSyncExternalStore(
    (ouvir) => {
      ouvintes.add(ouvir);
      return () => ouvintes.delete(ouvir);
    },
    () => pedido,
    () => null,
  );
  return {
    disponivel: Boolean(atual) && !adiadoRecentemente(),
    async instalar() {
      if (!pedido) return;
      const usado = pedido;
      pedido = null;
      avisar();
      await usado.prompt();
    },
    /** "Agora não": volta a oferecer em 30 dias. */
    adiar() {
      try {
        localStorage.setItem(CHAVE_ADIADO, String(Date.now()));
      } catch {
        // Sem armazenamento: só some até recarregar.
      }
      pedido = null;
      avisar();
    },
  };
}
