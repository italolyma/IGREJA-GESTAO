// Service worker do app: deixa instalar no celular e abre rápido. A página sempre tenta a versão
// mais nova da rede primeiro (assim as atualizações chegam sozinhas) e só usa o cache sem internet.
const CACHE = "iasd-v1";
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", "./manifest.webmanifest", "./icons/icon-192.png"]).catch(() => {}))); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || u.pathname.startsWith("/app/")) return; // banco, funções e arquivos do programa do PC: direto na rede
  e.respondWith(fetch(r).then(res => { if (res.ok && (r.mode === "navigate" || /\.(png|webmanifest)$/.test(u.pathname))) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r.mode === "navigate" ? "./" : r, cp)); } return res; })
    .catch(() => caches.match(r.mode === "navigate" ? "./" : r)));
});
