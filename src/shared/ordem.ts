/** Cópia da lista com o item da posição `de` levado para a posição `para`. Fora dos limites, não muda. */
export function moverItem<T>(lista: readonly T[], de: number, para: number): T[] {
  const nova = [...lista];
  if (de === para || de < 0 || para < 0 || de >= nova.length || para >= nova.length) return nova;
  nova.splice(para, 0, ...nova.splice(de, 1));
  return nova;
}
