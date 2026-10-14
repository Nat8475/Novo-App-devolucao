import {
  descreverRegra,
  destaqueDaNota,
  type CorDestaque,
  type RegraDestaque,
} from '@/shared/destaques';
import type { NotaDaLista } from './usar-notas';

/** Tokens de cada cor dos destaques globais: seguem o tema (claro, escuro e alto contraste). */
export const CLASSES_DESTAQUE: Record<CorDestaque, { fundo: string; texto: string }> = {
  vermelho: { fundo: 'bg-err-bg', texto: 'text-err' },
  amarelo: { fundo: 'bg-warn-bg', texto: 'text-warn' },
  azul: { fundo: 'bg-info-bg', texto: 'text-info' },
  verde: { fundo: 'bg-ok-bg', texto: 'text-ok' },
};

export type DestaqueDaNota = { fundo: string; texto: string; descricao: string };

/** Cor da nota na lista pela primeira regra que bater (destaques globais do Painel Admin). */
export function destaqueDaLinha(
  regras: readonly RegraDestaque[] | undefined,
  nota: Pick<NotaDaLista, 'status' | 'tipo' | 'dias'> & { agendadaHoje?: boolean },
): DestaqueDaNota | null {
  const regra = regras && destaqueDaNota(regras, nota);
  if (!regra) return null;
  return { ...CLASSES_DESTAQUE[regra.cor], descricao: `Destaque: ${descreverRegra(regra)}` };
}
