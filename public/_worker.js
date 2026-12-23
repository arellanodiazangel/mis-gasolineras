const MITECO_URL =
  "https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/";
const CACHE_KEY = "miteco-latest.json";
const TTL_MS = 30 * 60 * 1000;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/precios") {
      return env.ASSETS.fetch(request);
    }

    const edgeCache = caches.default;
    const cacheRequest = new Request("https://cache.local/api/precios", {
      method: "GET",
    });

    const cached = await edgeCache.match(cacheRequest);
    if (cached) {
      const fetchedAt = Number(cached.headers.get("x-fetched-at") || 0);
      if (Date.now() - fetchedAt < TTL_MS) {
        return cached;
      }
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(MITECO_URL, {
          headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(10000),
        });

        if (res.ok) {
          const body = await res.text();
          const response = new Response(body, {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "public, max-age=1800",
              "X-Data-Source": "miteco-live",
              "x-fetched-at": String(Date.now()),
            },
          });

          ctx.waitUntil(edgeCache.put(cacheRequest, response.clone()));
          if (env.PRECIOS_BUCKET) {
            ctx.waitUntil(
              env.PRECIOS_BUCKET.put(CACHE_KEY, body, {
                httpMetadata: {
                  contentType: "application/json; charset=utf-8",
                },
                customMetadata: { fetchedAt: String(Date.now()) },
              }),
            );
          }
          return response;
        }
      } catch (_) {}
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }

    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set("X-Data-Source", "edge-stale");
      headers.set("X-Data-Stale", "1");
      return new Response(cached.body, { status: 200, headers });
    }

    if (env.PRECIOS_BUCKET) {
      const obj = await env.PRECIOS_BUCKET.get(CACHE_KEY);
      if (obj) {
        const body = await obj.text();
        const fetchedAt = obj.customMetadata?.fetchedAt || "0";
        return new Response(body, {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=300",
            "X-Data-Source": "r2-mirror",
            "X-Data-Stale": "1",
            "x-fetched-at": fetchedAt,
          },
        });
      }
    }

    if (env.MIRROR_URL) {
      try {
        const mirrorRes = await fetch(env.MIRROR_URL, {
          signal: AbortSignal.timeout(10000),
        });
        if (mirrorRes.ok) {
          const body = await mirrorRes.text();
          const response = new Response(body, {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "public, max-age=300",
              "X-Data-Source": "http-mirror",
              "X-Data-Stale": "1",
            },
          });
          ctx.waitUntil(edgeCache.put(cacheRequest, response.clone()));
          return response;
        }
      } catch (_) {}
    }

    return new Response(
      JSON.stringify({ error: "MITECO 503 sin caché previa ni espejo" }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    );
  },
};
