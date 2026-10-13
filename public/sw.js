// Service worker do aplicativo instalado (requisitos §14 e §18: instalar como aplicativo no
// celular e no coletor). Guarda as telas para abrir rápido; os dados (/api) vêm sempre do servidor.
// O funcionamento sem internet da conferência entra com a conferência (Fase 2).

const CACHE = 'rms-telas-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Arquivos com o hash no nome (/assets/…) não mudam: do cache, se já tiver.
  if (url.pathname.startsWith('/assets/')) {
    evento.respondWith(
      caches.match(request).then(
        (guardado) =>
          guardado ??
          fetch(request).then((resposta) => {
            if (resposta.ok) {
              const copia = resposta.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copia));
            }
            return resposta;
          }),
      ),
    );
    return;
  }

  // Telas: sempre a versão nova do servidor; sem internet, a última guardada.
  if (request.mode === 'navigate') {
    evento.respondWith(
      fetch(request)
        .then((resposta) => {
          if (resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE).then((cache) => cache.put('/', copia));
          }
          return resposta;
        })
        .catch(() => caches.match('/').then((guardado) => guardado ?? Response.error())),
    );
  }
});
