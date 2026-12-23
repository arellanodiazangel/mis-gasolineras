// (Dentro de _worker.js, sustituye el bloque de R2 por este:)
    // 4. Respaldo estático actualizado por GitHub Actions (sin R2)
    try {
      const mirrorUrl = new URL("/precios.json", request.url);
      const mirrorRes = await env.ASSETS.fetch(new Request(mirrorUrl));
      if (mirrorRes.ok) {
        const body = await mirrorRes.text();
        return new Response(body, {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=300",
            "X-Data-Source": "static-mirror",
            "X-Data-Stale": "1",
          },
        });
      }
    } catch (_) {}
