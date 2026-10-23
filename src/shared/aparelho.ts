const NAVEGADORES: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

const SISTEMAS: [RegExp, string][] = [
  [/Android/, 'Android'],
  [/iPhone|iPad/, 'iPhone/iPad'],
  [/Windows/, 'Windows'],
  [/Mac OS X/, 'Mac'],
  [/CrOS/, 'Chromebook'],
  [/Linux/, 'Linux'],
];

/** "Chrome no Windows", a partir do navegador (User-Agent) guardado na sessão. */
export function descreverAparelho(userAgent: string | null): string {
  if (!userAgent) return 'Aparelho desconhecido';
  const navegador = NAVEGADORES.find(([r]) => r.test(userAgent))?.[1] ?? 'Navegador';
  const sistema = SISTEMAS.find(([r]) => r.test(userAgent))?.[1];
  return sistema ? `${navegador} no ${sistema}` : navegador;
}
