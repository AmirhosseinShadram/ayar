const cacheName = 'ayar-shell-19';
const shell = ['/', '/style.css', '/app.js', '/ui.js', '/chart.js', '/panels.js', '/dialogs.js', '/ledger.js',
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

self.addEventListener('push', event => {
  const request = event.data?.json();
  if (!request?.id) return;
  const side = request.side==='sell'?'فروش':'خرید';
  const person=request.customer?` ${request.customer}`:'';
  const outcome={approved:`🟢 معامله${person} تأیید شد`,rejected:`🔴 معامله${person} رد شد`}[request.status];
  event.waitUntil(self.registration.showNotification(outcome??`درخواست ${side}${person}`,{
    icon:'/icon-192.png',tag:`ayar-trade-request-${request.id}-${request.status}`,
    silent:false,requireInteraction:!outcome,data:{orderId:request.id},
  }));
});

self.addEventListener('notificationclick', event => {
  if (!event.notification.tag.startsWith('ayar-trade-request')) return;
  event.notification.close();
  const orderId=event.notification.data?.orderId;
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{
    const tab=clients.find(client=>new URL(client.url).origin===self.location.origin);
    if (tab) {
      await tab.focus();
      tab.postMessage(orderId?{type:'ayar-open-order',orderId}:'ayar-open-notifications');
    } else await self.clients.openWindow(orderId?`/?trade=${encodeURIComponent(orderId)}`:'/?notifications=1');
  }));
});
