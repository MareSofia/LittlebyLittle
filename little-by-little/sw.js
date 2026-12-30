// Permette di usare Little by Little anche senza internet.
const CACHE = "little-by-little-v30";
const FILES = ["./","./index.html","./style.css","./icons.js","./lang.js","./app.js","./manifest.webmanifest","./icon-192-v15.png","./icon-512-v15.png","./icon-maskable-v15.png","./apple-touch-icon-v15.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== "font-v1").map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// toccando un promemoria si torna nell'app
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:"window"}).then(list => list.length ? list[0].focus() : self.clients.openWindow("./")));
});
// Prima la versione online (così arrivano gli aggiornamenti), altrimenti la copia salvata
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  // il font: dopo la prima volta funziona anche senza internet
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(e.request.url)) {
    e.respondWith(caches.open("font-v1").then(async c => {
      const saved = await c.match(e.request);
      if (saved) return saved;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  if (!e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request, {cache:"no-cache"}).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, {ignoreSearch:true}))
  );
});
