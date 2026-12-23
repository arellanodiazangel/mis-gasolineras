# Precios Gasolina (Cloudflare Pages + R2)

1. Crea el bucket R2 `gasolina-mirror` en Cloudflare.
2. Conecta el repositorio a Cloudflare Pages con **Build output directory**: `public`.
3. Añade el binding R2 `PRECIOS_BUCKET` -> `gasolina-mirror`.
4. Configura los secrets en GitHub Actions: `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`.
5. Ejecuta el workflow `Sync MITECO JSON mirror` una vez para sembrar el JSON inicial.
