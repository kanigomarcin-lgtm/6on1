// Przy każdej nowej wersji zmień numer. Kasujemy tylko własne pamięci, bo 6 on 1 działa pod tym samym adresem.
const PREFIKS = 'szperacz-', CACHE = PREFIKS + 'v3';
const PLIKI = ['offline.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'start.jpg', 'onest-latin.woff2', 'onest-latin-ext.woff2'];
const ADRESY = PLIKI.map(p => new URL(p, self.registration.scope).href);

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ADRESY))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PREFIKS) && n !== CACHE).map(n => caches.delete(n)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match(new URL('offline.html', self.registration.scope).href)));
  else if (ADRESY.includes(e.request.url)) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
