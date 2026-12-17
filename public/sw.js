const cacheName = 'ayar-shell-4';
const shell = ['/', '/style.css', '/app.js', '/ui.js', '/chart.js', '/panels.js', '/dialogs.js',
  '/manifest.webmanifest', '/mark.svg', '/icon-192.png', '/icon-512.png', '/vazirmatn.woff2',
  '/bullion.webp', '/ingot.svg', '/ingots.svg', '/coin.svg', '/ring.svg'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ayar-shell-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !shell.includes(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(() => caches.match(url.pathname)));
});
