// Italiano dal Vivo offline shell. Lesson data and audio live in IndexedDB, not here.
const V = "idv-shell-v1";
const FONTS = "idv-fonts";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== V && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);

  if (u.origin === location.origin) {
    if (r.mode === "navigate") {
      // Offline first: answer from cache at once, refresh the cached page in the background.
      e.respondWith(caches.open(V).then(async c => {
        const hit = await c.match("index.html");
        const net = fetch(r).then(res => { if (res.ok) c.put("index.html", res.clone()); return res; }).catch(() => null);
        if (hit) { e.waitUntil(net); return hit; }
        return (await net) || new Response("Offline and not cached yet. Open the app once while online.", { status: 503 });
      }));
      return;
    }
    e.respondWith(caches.match(r, { ignoreSearch: true }).then(h => h || fetch(r).then(res => {
      if (res.ok && SHELL.some(p => u.pathname.endsWith("/" + p))) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
      return res;
    })));
    return;
  }

  if (u.host === "fonts.googleapis.com" || u.host === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(c => c.match(r).then(h => h || fetch(r).then(res => { c.put(r, res.clone()); return res; }))));
  }
});
