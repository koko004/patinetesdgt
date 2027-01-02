# Scraper de ofertas (precios + enlaces exactos por tienda)

Automatiza lo que antes se hacia a mano con agentes: recorre las tiendas,
extrae `nombre + precio + URL de ficha` de cada patinete y fusiona el
mejor precio en `data.js`.

## Requisitos

```bash
pip install -r requirements.txt
# Usa Chrome del sistema en /opt/google/chrome/chrome por defecto.
# Se puede cambiar con la variable de entorno CHROME_PATH=/ruta/a/chrome
```

## Uso

```bash
cd scraper
python3 scrape.py                  # todas las tiendas de shops.json (~10-20 min)
python3 scrape.py --shop ecoxtrem  # solo una tienda
python3 scrape.py --max-pages 8    # paginas por tienda (defecto 6)

python3 merge.py --dry-run         # ver emparejamientos sin tocar nada
python3 merge.py                   # aplica: ofertas + mejor precio en data.js
```

## Que hace `merge.py`

Por cada ficha de `data.js` busca sus ofertas por marca + similitud de
nombre y escribe:

```js
ofertas:[{t:"imoveblue",u:"https://.../ficha-exacta",p:599}, ...],
precio: 599,            // = mejor precio encontrado (precioEst:false)
tienda: "imoveblue",   // tienda del mejor precio
buy: "https://.../ficha-exacta"
```

La web muestra el **mejor precio** en la tarjeta y la **lista de tiendas
con su precio y enlace** en la ficha y en el comparador.

Si una tienda falla durante el scrape, su fichero `ofertas_<slot>.json`
antiguo se omite en esa pasada para no reutilizar precios obsoletos. En el
merge, las fichas que tenían ofertas de pasadas anteriores y ya no aparecen
en `ofertas.json` se limpian (precio/enlace pasan a "A consultar") para no
mantener precios caducados.

Revisa siempre `merge_report.txt`: lineas `??` = emparejamiento dudoso
(no se aplica), `SIN` = sin ficha coincidente.

## Listado oficial DGT

`dgt_update.py` descarga el listado de VMP de la DGT, compara con
`DGT_LIST` y reescribe el listado en `data.js`:

```bash
python3 dgt_update.py                       # solo informa altas/bajas
python3 dgt_update.py --apply               # actualiza DGT_LIST
python3 dgt_update.py --apply --prune       # ademas retira fichas sin certificado vigente
```

Las fichas retiradas se guardan en `scraper/fichas_retiradas.json` por si
la DGT vuelve a incluir el modelo. Tras aplicar, ejecutar `merge.py` y
actualizar la fecha visible en `index.html` y `sitemap.xml`.

Si la descarga de la DGT devuelve una página sin la tabla de VMP (por
ejemplo un aviso o cambio de web) el script detecta que hay menos de 50
filas y aborta sin modificar `data.js`. Una ficha puede tener varios
certificados separados por comas; se conservan los que sigan vigentes.

## Vigilancia automatica de la DGT (`dgt_watch.py`)

La web de la DGT puede estar caida o en mantenimiento y devolver un portal sin
la tabla de certificados. `dgt_watch.py` comprueba la URL periodicamente,
registra el estado y solo cuando detecta una tabla valida (>50 filas) y cambios
respecto a `DGT_LIST` guarda una copia y actualiza `data.js`:

```bash
python3 dgt_watch.py --once            # una comprobacion (para cron/CI)
python3 dgt_watch.py --once --apply    # aplica cambios en DGT_LIST
python3 dgt_watch.py --interval 900    # vigilancia continua cada 15 min
python3 dgt_watch.py --status          # ver ultimo estado guardado
```

- Estado: `scraper/dgt_watch_state.json` (ignorado por git).
- Copias cuando cambia el listado: `scraper/dgt_snapshots/` con HTML original,
  JSON normalizado (`rows`, `sha256`, número de modelos/marcas) y `.diff.txt`
  con altas y bajas.
- Si la DGT devuelve un portal de mantenimiento, un error HTTP/timeout o una
  tabla incompleta, no modifica nada y queda registrado como `inactive`.
- El workflow `.github/workflows/dgt-watch.yml` lanza la comprobacion cada 6
  horas con `--once --apply`; si el listado cambia, hace commit y push de
  `data.js` y del snapshot para que Vercel redespliegue.
- Para cron local:

```cron
17 */6 * * * cd /ruta/a/patinetesdgt/scraper && python3 dgt_watch.py --once --apply >> dgt_watch.log 2>&1
```

## Actualizacion periodica de precios

```bash
# cron mensual (ej. dia 1 a las 04:00); ajusta la ruta a tu checkout
0 4 1 * * cd /ruta/a/patinetesdgt/scraper && python3 scrape.py && python3 merge.py >> cron.log 2>&1
```

Tras el merge: `node ../scripts/build_pages.mjs` (regenera fichas, marcas, guias y sitemap), `node ../scripts/validate.mjs` (debe pasar), `git add -A && git commit -m "Precios actualizados" && git push`
y Vercel redespliega solo. El comparador solo debe contener fichas
completas; si el validador falla por una ficha incompleta, retírala de
`ENRICHED` (seguirá en `DGT_LIST`) y borra las imágenes que queden sin uso.

## Anti-bots

`scrape.py` usa Chrome real headless + User-Agent de Chrome Windows
comun (misma tecnica que supero tallerdelpatinete.es). Si una tienda
empieza a bloquear, subir `time.sleep(3)` o reducir `--max-pages`.
