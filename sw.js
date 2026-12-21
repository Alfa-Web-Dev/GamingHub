/* GamingHub service worker.
   - App shell: cache-first (works offline once visited)
   - data/games.json: network-first (new games appear quickly), cached fallback
   - Game files: cached the first time they are played
   Bump VERSION whenever you change shell files so users get the update. */
const VERSION = "gh-v29";
const SHELL = ["./", "index.html", "css/app.css", "css/art.css", "data/art.json", "js/app.js", "js/ads.config.js", "manifest.webmanifest",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "data/games.json",
  "pages/privacy.html", "pages/terms.html", "pages/dmca.html"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // never touch ad / 3rd-party requests
  if (url.pathname.endsWith("/data/games.json")) {
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); return r; }).catch(() => caches.match(req)));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok && (url.pathname.includes("/games/") || url.pathname.includes("/vendor/") || url.pathname.includes("/thumbs/"))) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); }
    return r;
  })));
});
