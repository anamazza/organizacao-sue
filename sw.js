/* Organização SUE — service worker gerado por tools/build_sw.py. Versão 4e71eaed5d */
var CACHE = "org-sue-4e71eaed5d";
var ARQUIVOS = [
 "index.html",
 "styles.css",
 "app.js",
 "manifest.json",
 "data/dados.js",
 "icons/apple-touch-icon.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable-512.png",
 "assets/capa.webp",
 "assets/favicon.png",
 "assets/linha-batimentos.png",
 "assets/logo-branco.png",
 "assets/logo.png"
];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // pré-cache tolerante: um arquivo ausente não impede a instalação
    return Promise.all(ARQUIVOS.map(function (a) { return c.add(a).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    if (r) return r;
    return fetch(e.request).then(function (resp) {
      if (resp && resp.ok) { var cp = resp.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); }
      return resp;
    }).catch(function () { return e.request.mode === "navigate" ? caches.match("index.html") : undefined; });
  }));
});
