# PatinetesDGT

Comparador independiente de patinetes eléctricos homologados por la DGT en España.
Web estática (HTML + CSS + JavaScript, sin build ni dependencias de frontend) con
datos en `data.js` y utilidades de scraping en `scraper/`.

## Estructura

- `index.html`, `styles.css`, `app.js`: comparador, listado DGT, normativa y FAQ,
  con visor ampliado de fotos (lightbox) accesible desde tarjetas y fichas.
- `data.js`: `ENRICHED` (fichas de modelos con specs/precios) y `DGT_LIST` (listado oficial DGT).
- `img/`: imágenes optimizadas en WebP de las fichas.
- `scraper/`: extracción de ofertas, fusión en `data.js` y sincronización del listado DGT.
  Ver `scraper/README.md`.
- `robots.txt`, `sitemap.xml`: SEO.

## Desarrollo local

No requiere instalación para la web: sirve la carpeta con cualquier servidor estático.

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
```

El despliegue se hace automáticamente en Vercel al hacer push a la rama `main`.

## Scraper

```bash
cd scraper
pip install -r requirements.txt
python3 scrape.py              # scrapea todas las tiendas de shops.json
python3 merge.py --dry-run     # revisa emparejamientos
python3 merge.py               # aplica ofertas y precios en data.js
python3 dgt_update.py          # compara listado DGT (sin escribir)
```

Requiere Chrome/Chromium (por defecto `/opt/google/chrome/chrome`; se puede
sobrescribir con `CHROME_PATH`). Ver detalles y flujo de actualización en
`scraper/README.md`.

## Datos y fechas

- Listado DGT: 08/11/2026 (399 modelos). El comparador muestra solo las 254
  fichas con datos completos y foto verificada (ver `DATA_AUDIT.md`).
- Precios orientativos de tiendas españolas; cada ficha indica si el precio es
  estimado o procede de una oferta observada.
- Validación de datos e imágenes:

```bash
node scripts/validate.mjs
```

## SEO y páginas estáticas

Las fichas de modelo, marcas, guías y el sitemap se generan a partir de `data.js`:

```bash
node scripts/build_pages.mjs
```

Esto crea las fichas de modelo en `/<marca>/<modelo>/index.html` (por ejemplo
`/dualtron/sonic-alien-b1136/`), las páginas de marca en `/<marca>/index.html`,
el catálogo en `/catalogo/`, `guias/`, `sobre-nosotros/`, `sitemap.xml`,
`robots.txt` y actualiza los redirects de `vercel.json` (incluidas las URLs
antiguas `/modelos/...` y `/marcas/...`) con URLs canónicas en
`https://www.patinetesdgt.com`. Ejecútalo después de actualizar precios o datos
antes de hacer commit. `vercel.json` incluye redirecciones 301 al dominio
canónico `www.patinetesdgt.com`. El dominio `.es` redirige con 301 a `.com`
mediante dos Reglas de redireccionamiento en Cloudflare (ver `SEO.md`).

## Vigilancia DGT

`scraper/dgt_watch.py` comprueba la web oficial de certificados VMP, registra
cuándo está caída y, cuando vuelve con una tabla válida, descarga snapshots y
actualiza `DGT_LIST` si hay altas/bajas. El workflow `.github/workflows/dgt-watch.yml`
lo ejecuta cada 6 horas. Más detalles en `scraper/README.md`.
