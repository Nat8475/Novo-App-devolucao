import { formatarNumeroNota } from '@/shared/formatacao';

/** Número da nota para a tela: com "NF" na rejeição (a nota é a de venda). */
export function rotuloNota(nota: { numero: number; documento: string }) {
  return `${nota.documento === 'nf-venda' ? 'NF ' : ''}${formatarNumeroNota(nota.numero)}`;
}
