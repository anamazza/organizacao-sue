# -*- coding: utf-8 -*-
"""Gera sw.js com a lista de arquivos a guardar no celular e uma versão baseada no conteúdo.
Uso: python tools/build_sw.py   (rodar sempre que algum arquivo do app mudar)
"""
import os, hashlib, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INCLUIR = ["index.html", "styles.css", "app.js", "manifest.json", "data/dados.js", "Programacao-1-Simposio-UE.pdf"]
PASTAS = ["icons", "assets"]
EXT = {".js", ".json", ".png", ".webp", ".svg", ".css", ".html"}

arquivos = list(INCLUIR)
for p in PASTAS:
    d = os.path.join(ROOT, p)
    if not os.path.isdir(d):
        continue
    for f in sorted(os.listdir(d)):
        if os.path.splitext(f)[1] in EXT and os.path.isfile(os.path.join(d, f)):
            arquivos.append(p + "/" + f)

h = hashlib.sha1()
for a in arquivos:
    with open(os.path.join(ROOT, a), "rb") as f:
        h.update(a.encode())
        h.update(f.read())
versao = h.hexdigest()[:10]

sw = """/* Organização SUE — service worker gerado por tools/build_sw.py. Versão %s */
var CACHE = "org-sue-%s";
var ARQUIVOS = %s;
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
""" % (versao, versao, json.dumps(arquivos, ensure_ascii=False, indent=1))

with open(os.path.join(ROOT, "sw.js"), "w", encoding="utf-8") as f:
    f.write(sw)
print("sw.js gerado:", len(arquivos), "arquivos, versão", versao)
