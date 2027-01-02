# SEO de PatinetesDGT

## Dominio canónico y Search Console

- Dominio canónico: `https://www.patinetesdgt.com/`.
- `vercel.json` incluye redirecciones 301 a `www.patinetesdgt.com` desde
  `patinetesdgt.com`, `patinetesdgt.es` y `www.patinetesdgt.es`. El apex
  `patinetesdgt.com` ya redirige con 308 de Vercel a `www.patinetesdgt.com`.
- **Cloudflare:** la zona `.es` está proxificada por Cloudflare delante del
  origen y actualmente devuelve 200 (no aplica la redirección de Vercel). Crear
  una Redirect Rule 301 en Cloudflare para `patinetesdgt.es` y
  `www.patinetesdgt.es` hacia `https://www.patinetesdgt.com/${path}` (o cambiar
  el DNS a Vercel si se quiere que gestione el dominio). Mientras tanto, todas
  las páginas `.es` ya llevan canonical a `.com`.
- `robots.txt` y `sitemap.xml` solo contienen el dominio canónico.
- En Google Search Console: mantener las dos propiedades historicas como
  «Dominio»/«Prefijo», pero dejar solo `https://www.patinetesdgt.com/` como
  propiedad principal y enviar `https://www.patinetesdgt.com/sitemap.xml`.
  En la propiedad `.es` revisar que las URLs empiecen a redirigir y no reenviar
  su sitemap antiguo. Repetir el alta del sitemap en Bing Webmaster Tools.
- Datos de partida (GSC 02/01/2027): `.com` tenia 9 clics y 2.074 impresiones;
  `.es` tenia 5 clics y 272 impresiones. La consolidacion en `.com` concentra
  las senales de ambos dominios.

## Estructura de URLs

Las URLs son marca primero, sin prefijos `/marcas/` ni `/modelos/`:

- Página de marca: `/<marca>/` (por ejemplo `/dualtron/`).
- Ficha de modelo: `/<marca>/<modelo>/` (por ejemplo
  `/dualtron/sonic-alien-b1136/`), quitando el nombre de la marca del id del
  modelo cuando ya lo incluye.
- Catálogo: `/catalogo/` (directorio de marcas y modelos con anclas
  `/catalogo/#marcas` y `/catalogo/#modelos`).
- Las URLs antiguas `/modelos/<id>/` y `/marcas/<marca>/` tienen redirect 301
  desde `vercel.json` a la nueva URL equivalente; `/modelos/` y `/marcas/`
  redirigen a `/catalogo/`.

## Paginas generadas

`node scripts/build_pages.mjs` genera y actualiza:

- `<marca>/<modelo>/index.html`: 254 fichas con Product/Offer,
  BreadcrumbList y FAQPage.
- `<marca>/index.html`: 77 marcas con listado DGT y fichas enlazadas.
- `/catalogo/` y `/guias/`: hubs de enlazado interno.
- `/guias/patinetes-homologados-dgt-2027/`,
  `/guias/como-saber-si-mi-patinete-esta-homologado/` y
  `/guias/mejores-patinetes-dgt/`.
- `/sobre-nosotros/`: metodologia y fuentes (E-E-A-T).
- `sitemap.xml` (338 URLs canonicas), `robots.txt`, los redirects de
  `vercel.json` y `scripts/generated_manifest.json` (listado de directorios
  generados).

El comparador de la portada enlaza ahora a cada ficha de modelo, página de marca
y ficha completa desde el modal; el listado DGT enlaza las filas con ficha.
El workflow `dgt-watch.yml` regenera estas páginas cuando cambia `data.js`.

## Rutina tras actualizar precios

1. `node scripts/build_pages.mjs`
2. `node scripts/validate.mjs`
3. Revisar que no haya enlaces internos rotos.
4. Commit y push a `main` (Vercel despliega automaticamente).
5. En GSC, usar «Inspeccion de URL» si se quiere forzar el rastreo de una ficha
   nueva o modificada; no es necesario hacerlo para todo el sitemap.
