import { cssDosStatus } from '@/shared/status-config';
import { useConfigStatus } from './usar-status';

/**
 * Troca os tokens de cor dos status (`--pend`, `--pend-bg`…) pelas cores escolhidas no Painel
 * Admin, nos três temas. Sem cor escolhida, não desenha nada (valem os tokens de `tokens.css`).
 */
export function CoresDosStatus() {
  const config = useConfigStatus();
  const css = config ? cssDosStatus(config) : '';
  return css ? <style data-cores-status="">{css}</style> : null;
}
