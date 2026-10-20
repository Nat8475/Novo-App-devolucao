import { formatarData } from '@/shared/formatacao';

/** Dia e mês (ex.: 18/09), para entrada e eventos da nota. */
export const dataCurta = (ms: number) =>
  new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

/** Data completa no formato do Painel Admin (ex.: 18/09/2026), para a emissão. */
export const dataLonga = (ms: number) => formatarData(ms);
