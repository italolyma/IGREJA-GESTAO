// Service worker do app: deixa instalar no celular, abre rápido e funciona sem internet.
// A página e as bibliotecas sempre tentam a versão mais nova da rede primeiro (assim as atualizações
// chegam sozinhas) e só usam a cópia guardada quando a internet cai.
const CACHE = "iasd-v2";
const LIBS = /^https:\/\/(cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net)\//; // React, htm, supabase-js, jszip
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", "./manifest.webmanifest", "./icons/icon-192.png"]).catch(() => {}))); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url);
  const lib = LIBS.test(r.url);
  if (!lib && (u.origin !== location.origin || u.pathname.startsWith("/app/"))) return; // banco, funções e arquivos do programa do PC: direto na rede
  const chave = r.mode === "navigate" ? "./" : r;
  e.respondWith(fetch(r).then(res => {
    if (res.ok || (lib && res.type === "opaque")) if (r.mode === "navigate" || lib || /\.(png|webmanifest)$/.test(u.pathname)) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(chave, cp)); }
    return res;
  }).catch(() => caches.match(chave).then(x => x || Response.error())));
});
