// Aplica a última aparência deste navegador (tema, densidade, fonte, animações e cor de destaque)
// antes de a página aparecer, para não piscar (requisitos §16.1). Fica fora do HTML porque a CSP
// não deixa script dentro dele. Mesmo formato de src/client/lib/aparencia.ts.
(function () {
  var a;
  try {
    a = JSON.parse(localStorage.getItem('rms-aparencia') || 'null');
  } catch {
    return;
  }
  if (!a || typeof a !== 'object') return;
  var html = document.documentElement;
  var tema = a.altoContraste
    ? 'alto-contraste'
    : a.tema === 'automatico'
      ? window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches
        ? 'escuro'
        : 'claro'
      : a.tema;
  if (tema === 'claro' || tema === 'escuro' || tema === 'alto-contraste') html.dataset.tema = tema;
  if (a.densidade) html.dataset.densidade = a.densidade;
  if (a.fonte) html.dataset.fonte = a.fonte;
  if (a.animacoes) html.dataset.animacoes = a.animacoes;
  var cores = a.cores && tema !== 'alto-contraste' ? a.cores[tema] : null;
  if (cores) {
    for (var nome in cores) {
      if (/^--[a-z0-9]+$/.test(nome) && /^#[0-9a-f]{6}$/i.test(cores[nome])) {
        html.style.setProperty(nome, cores[nome]);
      }
    }
  }
})();
