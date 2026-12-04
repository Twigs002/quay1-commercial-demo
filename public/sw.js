/* Minimal service worker so the app is installable and the shell loads offline.
   Network-first for navigations, cache-first for static assets. Deliberately
   small: a demo PWA, not an offline data sync (that comes with the live stack). */
const CACHE = "q1-commercial-v1";
const SHELL = ["/today", "/map", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(req).then((r) => r || caches.match("/today"))));
    return;
  }
  event.respondWith(caches.match(req).then((r) => r || fetch(req)));
});
