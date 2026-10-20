/**
 * Abre o painel de ajuda ou o tour de qualquer lugar (botão da barra, atalhos, outras telas)
 * sem depender de onde o componente `Ajuda` está montado no shell.
 */
const ABRIR_AJUDA = 'rms:abrir-ajuda';
const INICIAR_TOUR = 'rms:iniciar-tour';

export const abrirAjuda = () => window.dispatchEvent(new Event(ABRIR_AJUDA));
export const iniciarTour = () => window.dispatchEvent(new Event(INICIAR_TOUR));

/** Lista de atalhos (a mesma da tecla `?`), aberta pelo painel de ajuda. */
export const ABRIR_ATALHOS = 'rms:abrir-atalhos';
export const abrirAtalhos = () => window.dispatchEvent(new Event(ABRIR_ATALHOS));

export function ouvirAjuda(aoAbrir: () => void, aoIniciarTour: () => void) {
  window.addEventListener(ABRIR_AJUDA, aoAbrir);
  window.addEventListener(INICIAR_TOUR, aoIniciarTour);
  return () => {
    window.removeEventListener(ABRIR_AJUDA, aoAbrir);
    window.removeEventListener(INICIAR_TOUR, aoIniciarTour);
  };
}

/**
 * Navegador controlado por automação (Playwright): o tour e as dicas não abrem sozinhos, para
 * não ficarem na frente dos testes de tela. Continuam disponíveis pelo botão de ajuda.
 */
export const navegadorAutomatizado = () =>
  typeof navigator !== 'undefined' && navigator.webdriver === true;
