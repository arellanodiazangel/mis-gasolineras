const CACHE_NAME = "gasolina-v3";
const CACHE_ALLOWLIST = [CACHE_NAME];
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
];

function isCacheableResponse(res) {
  return Boolean(res) && res.ok && res.type !== "error";
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(STATIC_ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => !CACHE_ALLOWLIST.includes(k))
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.pathname === "/api/precios") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const res = await fetch(request);
          if (isCacheableResponse(res))
            event.waitUntil(cache.put(request, res.clone()));
          return res;
        } catch (err) {
          const cached = await cache.match(request);
          if (cached) return cached;
          throw err;
        }
      })(),
    );
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        const net = fetch(request)
          .then((res) => {
            if (isCacheableResponse(res)) cache.put(request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })(),
    );
  }
});
