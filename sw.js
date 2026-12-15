/*
 * Service worker: a plataforma abre sem internet e pode ser instalada como aplicativo.
 * - Páginas e arquivos do site (index.html, verificar.html, js/, ícones): primeiro a rede (versão publicada mais recente,
 *   inclusive js/nuvem-config.js); sem internet, a cópia guardada.
 * - Bibliotecas (vendor/) e SDK do Firebase (versão fixa no gstatic): cópia guardada, senão a rede.
 * - Login e banco do Firebase passam direto: as alterações feitas sem internet ficam no cache do próprio Firestore.
 * Ao publicar uma versão nova, mude VERSAO: o navegador instala este arquivo de novo e limpa o cache antigo.
 */
const VERSAO = '2026.12.15.10';
const CACHE = 'pasep-' + VERSAO;
const ARQUIVOS = [
  './', './index.html', './manifest.webmanifest', './js/nuvem-config.js', './js/nuvem.js', './verificar.html', './js/verificar.js',
  './icones/icone.svg', './icones/icone-180.png', './icones/icone-192.png', './icones/icone-512.png',
  './vendor/schibsted-grotesk-latin-400-normal.woff2', './vendor/schibsted-grotesk-latin-500-normal.woff2',
  './vendor/schibsted-grotesk-latin-700-normal.woff2', './vendor/schibsted-grotesk-latin-800-normal.woff2',
  './vendor/pdf.min.js', './vendor/pdf.worker.min.js', './vendor/exceljs.min.js',
  './vendor/jspdf.umd.min.js', './vendor/jspdf.plugin.autotable.min.js', './vendor/pdf-lib.min.js',
  './vendor/qrcode.min.js', './vendor/jsQR.min.js',
];
const SDK = 'https://www.gstatic.com/firebasejs/12.19.0/';

self.addEventListener('install', (ev) => {
  ev.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ARQUIVOS.map((u) => cache.add(new Request(u, { cache: 'no-store' })).catch(() => { /* opcional */ })));
    await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map((f) => cache.add(SDK + f).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter((n) => n.startsWith('pasep-') && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function primeiroRede(req, chave) {
  const cache = await caches.open(CACHE);
  try {
    const resp = await fetch(req, { cache: 'no-cache' });
    if (resp.ok) cache.put(chave || req, resp.clone());
    return resp;
  } catch (e) {
    return (await cache.match(chave || req, { ignoreSearch: true })) || (await cache.match('./index.html')) || Response.error();
  }
}
async function primeiroCache(req) {
  const guardado = await caches.match(req, { ignoreSearch: true });
  if (guardado) return guardado;
  const resp = await fetch(req);
  if (resp.ok) { const c = await caches.open(CACHE); c.put(req, resp.clone()); }
  return resp;
}

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate') {
      // a plataforma (raiz ou index.html) é guardada como index.html; outras páginas (verificar.html) com o próprio nome
      const app = /\/(index\.html)?$/.test(url.pathname);
      ev.respondWith(primeiroRede(req, app ? './index.html' : undefined)); return;
    }
    if (url.pathname.includes('/vendor/')) { ev.respondWith(primeiroCache(req)); return; }
    ev.respondWith(primeiroRede(req));
    return;
  }
  if (url.href.startsWith(SDK)) ev.respondWith(primeiroCache(req));
});
