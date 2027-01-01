# Auditoría de datos (2027-01-01)

Con la web de la DGT caída no se ha podido refrescar `DGT_LIST` (399 modelos,
actualización 08/11/2026). Se ha auditado y depurado el comparador `ENRICHED`.

## Criterio de tarjeta completa

Solo se muestra una tarjeta si tiene **todos** estos campos:

- Marca, modelo y certificado VMP.
- Precio numérico y enlace de compra `http(s)`.
- Potencia nominal y máxima, batería (Wh, Ah, V), autonomía, velocidad legal y
  real, peso, carga máxima, rueda, frenos, suspensión, protección IP y tiempo
  de carga.
- Imagen local `.webp` existente y verificada visualmente para el modelo o su
  familia directa.

## Resultado

- **164 fichas completas** de 28 marcas en el comparador.
- **399 modelos** se mantienen en el listado DGT; los 177 modelos sin ficha
  completa siguen apareciendo en la tabla oficial sin etiqueta `ficha`.
- **106 imágenes** usadas (todas referenciadas y sin archivos huérfanos).
  - Se retiraron 32 imágenes repetidas, genéricas o sin uso.
  - Se corrigieron fotos cruzadas entre marcas (Ecoxtrem/Hiley/Kamikaze/
    Masscity/iScooter, ICe/NIU, Joyor/Urban Glide, Ninebot, ZWHEEL, etc.).
  - Se sustituyeron imágenes incorrectas (logo de Xiaomi en la 5 Max, banner
    de INMOTION Climber) por fotos del producto.
- **61 fichas** tienen ofertas reales de tiendas (mejor precio calculado y
  enlaces por tienda).
- **89 fichas** no tienen oferta observada en la última pasada de scraping;
  mantienen precio orientativo y enlace oficial/búsqueda directa.

## Datos corregidos/extraídos de fuentes oficiales o verificables

- Xiaomi (12 fichas): `specs_xiaomi.json` de mi.com; se corrigieron valores
  previos (p. ej. 4 Lite 2nd Gen: 500 W máx., 8 h carga, 221 Wh).
- Cecotec (5 fichas): `specs_cecotec.json` de cecotec.es (peso, rueda, carga,
  frenos, suspensión, IP y batería). El parser antiguo tenía un `return`
  prematuro y no rellenaba batería, peso, ruedas ni tiempo de carga.
- Completados desde fuentes oficiales/tiendas: ZWHEEL IPX4, KUKIRIN G2/G2 Pro
  potencia máxima, JOYOR S-PRO IP54 / T-Pro y T6D potencia máxima, iScooter
  i9MAX potencia máxima, SmartGyro Z-One/Z-Pro IPX4, INMOTION Climber velocidad
  limitada 25 km/h, Ecoxtrem M41 Tank IPX4, Dualtron/MiniMotors Togo Plus
  potencia máxima, Urban Glide 100 Pro II IPX5, Cecotec tiempos de carga, etc.

## Ofertas

`scraper/merge.py` se ha endurecido:

- La marca debe aparecer completa (con alias oficiales Ninebot/Segway y
  Dualtron/Minimotors). Ya no vale una palabra suelta como “Urban”.
- Las variantes (`pro`, `plus`, `lite`, `ultra`, `max`, `mini`, `lr`, `q`…)
  deben coincidir; no se emparejan versiones distintas.
- Se rechazan tokens de otro modelo de la misma marca (p. ej. una oferta de
  `M41 Tank Xanzer` ya no se asigna a `M41 Tank`).
- Se descartan ofertas de productos reacondicionados/usados.
- Las ofertas que dejan de aparecer en `ofertas.json` se limpian para no
  mantener precios caducados.

## Actualización 2027-01-01: Xiaomi y Segway

### Xiaomi

- **19 fichas** en el comparador que cubren **23 de las 24 filas DGT** de Xiaomi.
- Nuevas fichas verificadas:
  - Xiaomi Electric Scooter 4 Go (B1008, B1013)
  - Xiaomi Electric Scooter 4 Lite (B1009, B1032)
  - Xiaomi Electric Scooter 4 Pro Plus (B1022)
  - Xiaomi Electric Scooter 4 Pro Max (B1025)
  - Xiaomi Electric Scooter 5 Pro DE (B1081)
  - Xiaomi Electric Scooter 6 Ultra (B1132, B1170)
  - Xiaomi Electric Scooter 6 Essential (B1157)
- Certificados fusionados en fichas existentes:
  - 4 Lite (2nd Gen): B1036 + B1069 + B1089 (DDHBC09LQ)
  - 6 Pro: B1131 + B1160 (DDHBC15XB)
- Fuentes: fichas oficiales de mi.com (ES/Global) y listados verificados de IMEI/CE
  (DDHBC01XB = 6 Ultra, DDHBC35LQ = 6 Essential, DDHBC15XB = 6 Pro).
- Ofertas: Xiaomi Store y PowerPlanet (4 Pro Plus, 4 Pro Max, 5 Pro DE,
  6 Ultra, 6 Essential).
- **Pendiente Xiaomi:** Xiaomi Electric Scooter 6 Plus (C1026), sin ficha
  técnica pública todavía.

### Segway

- **7 fichas** nuevas que cubren **8 de las 12 filas DGT** de Segway:
  - ZT3 Pro E (B1078, B1169)
  - GT3 E (B1085)
  - MAX G3 E (B1093)
  - MAX G3 Pro E (B1162)
  - Ninebot F3 Pro E (B1098)
  - Ninebot E3 E (B1108)
  - Ninebot E3 Pro E (B1109)
- Fuentes: tienda oficial Segway España y es-es.segway.com (especificaciones y
  fotografías de producto).
- **Pendiente Segway:** S100 (B1143, canal B2B sin precio público), 051903E
  (B1164), 051904E (B1165, E3 Go Plus sin especificaciones públicas) y
  051802E (B1166, ZT3 Pro II/ZT3 sin datos públicos todavía).
- Nota: la marca **Ninebot** es una fila distinta en la DGT y mantiene 5
  modelos pendientes (F2 E, F2 Plus E y F2 Pro E con sus versiones revisadas).

## Pendiente

- Cuando la DGT vuelva a publicar la tabla: `python3 scraper/dgt_update.py --apply`.
- Para renovar precios/ofertas: `python3 scraper/scrape.py && python3 scraper/merge.py`
  y volver a ejecutar `node scripts/validate.mjs`; las fichas que queden
  incompletas deben retirarse del comparador (el validador falla si queda
  alguna).
