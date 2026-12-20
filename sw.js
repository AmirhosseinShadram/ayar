const cacheName = 'ayar-pages-2';
const shell = ['/ayar/demo.js','/ayar/ledger.js','/ayar/', '/ayar/style.css', '/ayar/app.js', '/ayar/ui.js', '/ayar/chart.js', '/ayar/panels.js', '/ayar/dialogs.js',
  '/ayar/manifest.webmanifest', '/ayar/mark.svg', '/ayar/icon-192.png', '/ayar/icon-512.png', '/ayar/vazirmatn.woff2',
  '/ayar/bullion.webp', '/ayar/ingot.svg', '/ayar/ingots.svg', '/ayar/coin.svg', '/ayar/ring.svg'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ayar-pages-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !shell.includes(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(() => caches.match(url.pathname)));
});

