# Auditoría de datos (2027-01-02)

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

- **254 fichas completas** de 30 marcas en el comparador.
- **399 modelos** se mantienen en el listado DGT; los 139 modelos sin ficha
  completa siguen apareciendo en la tabla oficial sin etiqueta `ficha`.
- **197 imágenes** usadas (todas referenciadas y sin archivos huérfanos).
  - Se retiraron 32 imágenes repetidas, genéricas o sin uso.
  - Se corrigieron fotos cruzadas entre marcas (Ecoxtrem/Hiley/Kamikaze/
    Masscity/iScooter, ICe/NIU, Joyor/Urban Glide, Ninebot, ZWHEEL, etc.).
  - Se sustituyeron imágenes incorrectas (logo de Xiaomi en la 5 Max, banner
    de INMOTION Climber) por fotos del producto.
- **208 fichas** tienen ofertas reales de tiendas (mejor precio calculado y
  enlaces por tienda).
- **46 fichas** no tienen oferta observada en la última pasada de scraping;
  mantienen precio orientativo y enlace directo a ficha de producto (oficial o tienda).
- **25 fichas** mantienen precio estimado; el resto usa precio observado o PVP oficial.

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

## Actualización 2027-01-01: Cecotec y ZWHEEL

### Cecotec

- **28 fichas** que cubren **28 de las 35 filas DGT** de Cecotec.
- Se han añadido 26 fichas nuevas (A1000, A1003, A1014, A1015, A1016, A1017,
  A1018, A1019, A1048, A1052, A1053, A1054, A1056, A1062, A1099, A1100,
  A1102, A1127, A1128, A1129, A1130, A1131, A1137, A1138, A1169, A1181) y
  actualizado A1002 y A1101.
- Fuentes: las 44 fichas vigentes de `cecotec.es` y sus manuales oficiales en
  PDF (tabla de especificaciones y tiempos de carga). En los casos de
  contradicción entre la tabla de la web y la descripción/manual se priorizó
  la descripción/manual (p. ej. D20 250/500 W, D30 650 W máx., X45 750 W máx.,
  GS65 1000 W máx. / 750 W nominales, pesos M.O.M. y tiempos de carga).
- Ofertas: precio vigente de `cecotec.es` en las 28 fichas (se mantiene aunque
  el modelo figure como agotado en la tienda oficial).
- **Pendiente Cecotec (7):** A1001, A1023 (Z - Versiones City y Mountain),
  A1049 (7108 / Bongo Serie X45 Sport Connected), A1050 (Z POWER), A1055
  (Y45 no Connected), A1063 (7113) y A1064 (7114), modelos descatalogados sin
  ficha oficial vigente ni especificaciones verificables completas.

### ZWHEEL

- **26 fichas** que cubren **26 de 26 filas DGT** de ZWHEEL.
- Se han añadido 19 fichas nuevas y actualizado las 7 existentes con datos y
  fotografías oficiales: ZRino 600 (A1020, A1030, A1031, A1070, A1231), ZRino
  Duo (A1021, A1029), ZFox (A1026, A1027), ZLion X (A1028), ZLion X Max
  (A1051), ZFox Max (A1068, A1072), ZLion Pro (A1084), S1/S2/S4 (A1119, A1120,
  A1121), ZCougar (A1038, A1039), ZCougar Duo (A1040), ZCougar GT (A1240),
  ZWolf (A1199, A1200), ZWolf Duo (A1201) y ZLion Nitro (A1225, A1226).
- Equivalencias verificadas: ZLion Nitro = ZLion Duo+ (certificado A1226 en
  ficha de MediaMarkt), ZCougar GT = ZCougar GT1 Lite (A1240), y S1/S2/S4 =
  Mascooter by ZWheel. Especificaciones de las gamas actuales tomadas de
  `es.zwheel.com`, manual oficial del GT1 Lite y distribuidor Zamelux; para
  los modelos DGT anteriores se usaron fichas de tiendas oficiales/distribuidores
  verificadas.
- 16 imágenes nuevas de producto (16/26 fichas comparten foto de familia);
  se retiraron las 5 fotos antiguas `f091/f095/f096/f098/f099.webp`.
- Ofertas verificadas con stock: Monorim Spain, Imoveblue, Patinete Store,
  Zwheel Shop, Scooterp y Mascooter. En Zwheel Shop se usa el precio con IVA
  visible (la metaetiqueta de producto sin IVA no se usa).
- Nota GT1 Lite: ficha oficial y distribuidor indican 52 V / 25 Ah (1300 Wh) e
  IPX5 (manual), frente a una tabla del manual que conserva 48 V / 960 Wh;
  se documenta la discrepancia y se prioriza la ficha comercial vigente.
- **Pendiente ZWHEEL:** ninguno.

## Actualización 2027-01-01: Ninebot, SmartGyro y NIU

### Ninebot

- **11 fichas** que cubren **11 de 11 filas DGT** de Ninebot.
- 5 fichas nuevas de la serie F2: F2 E (B1002), F2 Plus E (B1003), F2 Pro E
  (B1004), F2 E II (B1103) y F2 Pro E II (B1104), con datos de las fichas
  oficiales de Segway España y ofertas verificadas con stock (E-Planet,
  Imoveblue y Taller del Patinete).
- Se diferencian las versiones II: F2 E II amplía autonomía a 55 km y añade
  suspensión delantera de doble muelle; F2 Pro E II llega a 65 km, 450/900 W,
  460 Wh y 17,8 kg.

### SmartGyro

- **30 fichas** que cubren **30 de 30 filas DGT** de SmartGyro.
- Nueva ficha SmartGyro Street (DGT SX300, A1151): 500 W, 48 V 13,5 Ah
  (648 Wh), 50 km, 20 kg, ruedas de 12", triple frenada con regenerativa,
  suspensión delantera y trasera helicoidal e IPX4, con oferta en MyUrbanScoot.

### NIU

- **10 fichas** que cubren **12 de 12 filas DGT** de NIU (se añaden 8 fichas).
- Nuevas fichas: KQi Air (B1042), KQi Air X (B1043), KQi 100P (B1082),
  KQi 100F (B1083), KQi 200P (B1110), KQi 200F (B1111) y KQi 300P/300X con
  certificados agrupados (B1053 + B1129 y B1054 + B1128).
- Fuentes: tienda oficial NIU España (`shopeu.niu.com`) y Taller del Patinete.
  Ofertas con stock en tienda oficial y Taller del Patinete; KQi Air queda con
  precio orientativo y búsqueda en Amazon, y KQi 200F con PVP oficial (agotado
  en la tienda NIU en el momento de la auditoría).

## Actualización 2027-01-01: MiniMotors

- **17 fichas** que cubren **17 de 17 filas DGT** de MiniMotors.
- Nueva ficha Dualtron Togo 36V 12Ah (A1132): 420/600 W, 36 V 12 Ah, 30 km,
  9", doble tambor con regenerativa, doble muelle e IPX5, con oferta en
  Dualtron España (599 €).
- Mini Special separado correctamente en motor único y doble motor Long Body:
  - Single: versiones 13 Ah (A1145), 17,5 Ah (A1146) y 21 Ah (A1147), 450 W
    nominales / 1450 W de pico, 52 V, 9", 23 kg.
  - Dual Long Body: versiones 12 Ah (A1148), 15,6 Ah (A1149) y 21 Ah (A1150),
    2 × 450 W (900 W nominales) / 2900 W de pico, 52 V, 9", 27 kg.
- Fuentes: catálogo y manuales oficiales de Dualtron/Minimotors, Dualtron
  España y tiendas verificadas (Tecnología del Valle y Volta Movement, con
  variantes y stock confirmados).
- Se añadieron 3 imágenes nuevas (Togo y Mini Special single/dual).

## Actualización 2027-01-01: Olsson

- **6 fichas** que cubren **6 de 6 filas DGT** de Olsson, con datos y precios
  nuevos (no se usan las variantes Seminuevo) de la tienda oficial:
  - Fresh (A1047, versiones Wild Red/Neon/Pulse/Azur/Nature), Fresh Slim
    (A1117), Fresh Advanced (A1069), Mamba Lite (A1071), Mamba X-Trem Dual
    (A1180) y Quantum (A1184).
- Se añadieron 6 imágenes de producto de la propia web oficial.
- Nota: la ficha oficial de Mamba X-Trem Dual muestra por error el certificado
  A1071 (el de Mamba Lite); en la DGT la fila MAMBA X-TREM DUAL figura como
  A1180, que es el certificado usado en la tarjeta.

## Actualización 2027-01-01: Adasmart

- **3 fichas nuevas** de Adasmart con datos oficiales de `adasmart.es` y fichas
  reducidas VMP:
  - Adasmart X (B1067): 800 W nominales / 1200 W pico, 48 V 15,6 Ah, 10",
    30,3 kg, IP54, 599 €.
  - Adasmart XE (B1077): 800 W nominales / 1200 W pico, 48 V 23,4 Ah, 10",
    31,35 kg, IP54, 699 €.
  - Adasmart Tank (B1087): 2 × 500 W (2400 W pico), 48 V 23,4 Ah, 10",
    38 kg, IP54, 1099 €.
- **Pendiente Adasmart (2):** Adasmart V (B1152) y Adasmart VE (B1153), por
  ambigüedad entre las versiones comerciales de 15,6 Ah y 22,5 Ah y los
  certificados de la DGT.

## Actualización 2027-01-01: Ecoxtrem e ICE

### Ecoxtrem

- **10 fichas** que cubren **10 de 10 filas DGT** de Ecoxtrem. Se añaden 5
  fichas nuevas y se corrige la potencia nominal de Bison (500 W según ficha
  reducida VMP; 800 W es la potencia máxima comercial).
- Nuevas fichas:
  - Bison (A1085): 500/800 W, 48 V 13 Ah, 10", 23 kg, IPX4, 699 € tienda
    oficial (precio rebajado desde 749 €).
  - LINEAR (A1157): 350/700 W, 36 V 7,8 Ah, 10", 18,1 kg, IPX5, 349 € tienda
    oficial.
  - M41 ARMORED (A1224): 2 × 500 W (1000 W nominales / 3200 W pico), 60 V
    20 Ah, 11", 36 kg, IP54, 1200 € tienda oficial.
  - DEIMOS (A1229): 500/1000 W, 48 V 15 Ah, 10", 24 kg, IP54, 580 € tienda
    oficial.
  - DEIMOS DUAL (A1228): 2 × 500 W (1000 W nominales / 2000 W pico), 48 V
    20 Ah, 10", 25 kg, 150 kg de carga, IP54, 649 € Taller del Patinete.
- Fuentes: páginas oficiales de `ecoxtrem.com`, fichas reducidas VMP
  descargables de `ecoxtrem.com/content/vmp` y ofertas de Taller del Patinete.
  Se documentan las diferencias entre ficha reducida y ficha comercial
  (autonomía/versiones de batería).
- **Pendiente Ecoxtrem:** ninguno.

### ICE

- **3 fichas** que cubren **3 de 5 filas DGT** de ICe:
  - Q3 EVOLUTION (A1065): 2 × 500 W (1000 W nominales / 2400 W pico), 48 V
    15,6 Ah, 8,5", 26,5 kg, IPX4, 949 € tienda oficial.
  - Q3 EVOLUTION ONE (A1066): 800 W nominales / 1000 W pico, 52 V 13 Ah,
    8,5", 25 kg, IPX4, 849 € tienda oficial.
  - M5 (A1013, nueva): 2 × 500 W (1000 W), 48 V 15,8 Ah, 10", 22 kg, IP54,
    7 h de carga, 749 € en Imoveblue con stock (PVP oficial 1049 € agotado).
- **Pendiente ICE (2):** Q5 EVOLUTION Versión 1.0 (A1067) y Q5 EVOLUTION versión
  MAX (A1203). Hay conflicto entre tiendas sobre el certificado de las
  versiones 2026 (A1067 en Imoveblue/E-planet/Battery Things frente a A1203 en
  Patinete Store) y la versión MAX antigua aparece como no homologada en algún
  comercio; no se asigna certificado sin confirmación oficial.

### Segway (revisión)

- Se mantiene en **8 de 12 filas DGT** cubiertas. No se añaden fichas nuevas:
  - 051903E (B1164) corresponde a Ninebot E3 Go (versión UE/US 051903U/N),
    con especificaciones públicas, pero todavía sin precio ni oferta en España.
  - 051904E (B1165) sería E3 Go Plus, sin especificaciones públicas.
  - 051802E (B1166) corresponde a la familia ZT3 Pro II/ZT3, sin precio ni
    datos públicos en España.
  - S100 (B1143) es canal B2B sin precio público.
- **Pendiente Segway:** S100 (B1143), 051903E (B1164), 051904E (B1165) y
  051802E (B1166).

## Actualización 2027-01-02: Teverun, Rovoron, Masscity, Joyor y Odyssr

- **Teverun completa 4 de 4 filas DGT** con la nueva ficha Fighter Mini Q
  (B1100): 2 × 500 W (1000 W; 2500 W de pico según Teverun), 52 V 13 Ah
  (676 Wh), 8,5", 25,3 kg, 50 km/h deslimitada, IPX5, 6 h de carga, 790 € en
  Volt Urban. Fuente oficial `teverun.com/es/product/fighter-q`.
- **Rovoron completa 5 de 5 filas DGT** con la ficha S7 84V (B1146):
  2 × 2500 W (5000 W; 7600 W pico), 84 V 37,1 Ah (3116,4 Wh), 11", 49,5 kg,
  120 kg de carga, 140 km, 100 km/h deslimitada, frenos hidráulicos NUTT de
  4 pistones, suspensión regulable, IPX5, 9 h de carga, 2349 € en Ride & Roll
  (también 2399 € en tienda oficial Rovoron).
- **Masscity completa 3 de 3 filas DGT**:
  - Blade M10 PRO (A1086): 2 × 500 W (1000 W; 2400 W pico), 48 V 15,6 Ah
    (748,8 Wh), 9", 27 kg, 120 kg de carga, 50 km, discos mecánicos,
    suspensión de muelles, 7 h de carga, 779,40 € en Turbohobby (liquidación
    con stock; también 999 € en Imoveblue).
  - Blade M10 (A1088): 500 W (1200 W pico), 48 V 10,4 Ah (499,2 Wh), 9",
    23 kg, 120 kg de carga, discos mecánicos + E-ABS, suspensión de muelles,
    950 € en Voltion con stock.
  - **Salvedad Masscity:** el fabricante y el manual oficial no publican
    índice IP; ambas fichas usan `No especificada` en lugar de inventar una
    certificación. Tampoco se publica la autonomía del M10: se usa 35 km
    (estimación por capacidad de batería respecto al M10 PRO) y 5 h de carga
    estimadas para 10,4 Ah con cargador de 2 A. Los modelos 2025 de algunos
    comercios citan ruedas de 10", mientras el manual/Turbohobby/Voltion
    indican 9×3"; se usan las medidas del manual y del certificado.
- **Joyor completa 6 de 6 filas DGT** con C10 (A1153): 500 W (800 W máximo),
  48 V 10,4 Ah (499,2 Wh), 10", 19,5 kg, 120 kg de carga, 40 km, doble disco,
  suspensión delantera hidráulica, IPX4, 6 h de carga, 549 € en la tienda
  oficial Joyor y en Imoveblue. Se documenta la discrepancia de peso (19,5 kg
  en la ficha UE oficial frente a 19 kg en tiendas) y de tiempo de carga
  (5-7 h en PcComponentes frente a 12-14 h en la ficha global antigua).
- **Odyssr completa 1 de 1 fila DGT con dos fichas que comparten el certificado
  B1144** (se permite expresamente esa homologación compartida en el validador):
  - **Rodeo Mono** (`RODEO - Versión 52V (Mono)`): 1 motor trasero de 800 W
    (1200 W pico), 52 V 18 Ah (936 Wh), 10", 28 kg, 60 km, 45 km/h
    deslimitada, discos mecánicos + freno eléctrico, suspensión de muelles
    delantera y trasera, IPX5, 9 h de carga, 790 € en Imoveblue y 890 € en
    Volt Urban.
  - **Rodeo Dual** (`RODEO - Versión 52V (Dual)`): 2 × 800 W (1600 W
    nominales; 2400 W pico), 52 V 18 Ah (936 Wh), 10", 30 kg, 60 km, 55 km/h
    deslimitada, discos hidráulicos delantero y trasero, suspensión de muelles
    delantera y trasera, IPX5, 9 h de carga, 990 € en Imoveblue y 999 € en
    Ride & Roll.
  - Ambas versiones figuran con el mismo B1144 en la DGT y en la ficha de
    Imoveblue; la DGT las agrupa como una sola fila. Según la ficha enlazada y
    el resto de fuentes, la batería es 52 V 18 Ah en las dos (algún título de
    tienda como Sabway indica 20 Ah, pero su propia tabla técnica dice 18 Ah).
    Se documenta la diferencia de potencia máxima (2400 W en la mayoría de
    fichas; 2900 W en Imoveblue).
- **Sigue pendiente VANKUS (6 filas)**, que usa denominaciones Teverun para
  versiones antiguas (Blade Mini/Pro y Fighter Mini/+ /27Ah).
- **Pendiente tras este lote:** 139 filas DGT.


## Actualización 2027-01-02: enlaces de compra directos y visor de fotos

- **Enlaces de compra corregidos en 88 fichas**:
  - 64 fichas que apuntaban a búsquedas genéricas de Amazon (`amazon.es/s?k=...`)
    pasan a enlazar a la ficha concreta del producto en tienda oficial o
    distribuidor español verificado (Ausom, Ecoxtrem, iScooter, Joyor, NAVEE,
    Ninebot, NIU, SmartGyro, Kaabo, Urban Glide, VMAX, Youin, Pure Electric).
  - 22 fichas más que usaban páginas de búsqueda (`dualtron.es/?s=...` y una
    búsqueda de Imoveblue) pasan a producto directo (Dualtron, Minimotors,
    Teverun, Kaabo).
  - 2 enlaces muertos corregidos: SmartGyro Raptor EVO LR (Patinete Store 404
    → Imoveblue 890 €, manteniendo SmartGyro oficial 899,01 €) y Xiaomi
    Electric Scooter 4 Ultra (MediaMarkt 410 → Xiaomi oficial 549,99 €).
  - En Ninebot E2/E2 Pro/MAX G2/E2 Plus/E2 E II y NIU KQi Air se enlaza a la
    ficha certificada de Imoveblue (y NIU KQi1 Pro a la tienda oficial NIU),
    actualizando el precio observado cuando procede.
  - Auditoría HTTP sobre las 290 URLs únicas de `ENRICHED`: sin 404/410; las
    respuestas 429/403 restantes son límites antibots y se comprobaron en
    navegador cuando correspondía.
- **Visor de fotos (lightbox)**: al pulsar o activar con teclado (Enter/Espacio)
  la foto de una tarjeta o de la ficha detalle se abre ampliada sobre la página.
  Se cierra con el botón ×, clic en el fondo o Escape; si se abre desde la ficha
  detalle, la ficha permanece abierta al cerrar el visor y el foco vuelve a la
  imagen de origen. El botón de comparar conserva su comportamiento sin abrir
  el visor.


## Actualización 2027-01-02: revisión de precios de Teverun

- **Blade Mini Ultra (B1118)**: el precio de MyUrbanScoot había pasado de
  1149 € a **1299 €** (IVA incluido, en stock), pero la ficha conservaba el
  precio antiguo. Se actualiza a 1299 € y se añaden comparativas vigentes:
  Solorueda 1299 €, Sabway 1399,99 €, Dualtron 1490 € e Imoveblue 1499 €.
- **Fighter Mini (B1029)**: se corrige de 1590 € (estimado) a **1290 €** en
  Imoveblue, en stock y para la versión de 52 V 21 Ah (20,8 Ah comerciales).
- **Space (B1130)**: se confirma el precio de **990 €** en Imoveblue y se
  añaden Dualtron 999 € y EPTV 999 €.
- **Fighter Mini Q (B1100)**: se confirman los precios vigentes: Volt Urban
  790 €, Dualtron 799 € e Imoveblue 799 €.
- Las 4 fichas de Teverun quedan con precio observado y enlace de la mejor
  oferta coherente con el precio mostrado.


## Actualización 2027-01-02: revisión de precios de marcas principales

Se revisaron en vivo 141 URLs de tiendas/oficiales de Ecoxtrem, Kaabo/ThetaTau,
Minimotors/Dualtron, Odyssr, Rovoron, SmartGyro, Segway/Ninebot y ZWHEEL
(además de las 7 fichas de Segway en su tienda oficial). Resultado: **66 fichas
actualizadas**; las ofertas pasan de 168 a 208 fichas y los precios estimados
bajan de 47 a 25.

- **SmartGyro**: Rockway Pro Evo 599 € (oficial/Taller del Patinete), Rockway
  EVO 789 € (Patinete Store), Crossover Dual Max 2 649 €, Crossover Dual Max 2
  LR 859 €, Crossover Dual XT 849 €, Rockway GT 499 €, Rockway GT Dual 679 €,
  Raptor Dual Evo 999 € / LR 1199 €, K1 429 €, Z-One 279 €. Raptor 13/18/23 Ah
  actualizados a 1290/1490/1690 € con enlaces de variante de Imoveblue
  (precio de distribuidor con stock «Consultar»). K2, Crossover Dual Max
  antiguos y Ryder 17.5 siguen como estimación porque sus páginas oficiales ya
  no publican precio.
- **Rovoron**: R7 1049 €, R7 Pro 1399 €, R5 929 €, R5 Pro 1290 € (URL canónica
  actualizada); S7 2349 € se mantiene verificado.
- **Minimotors / Dualtron**: enlaces a variante exacta y precio actual en
  Aminia Special 899 €, Aminia Special Long Body 1399 €, Togo Plus 12Ah 639,99 €
  (15Ah 660 € en Imoveblue, consultar stock), Togo Limited 12Ah/15Ah 699/898 €,
  Forever 27Ah 1199 € / 18,2Ah 999,99 €, Forever Limited 1290 €, Victor 27Ah
  1899 € / 30Ah 1999 €, Victor Limited 1899 €, Luxury Plus 31,5Ah 1999,99 € y
  Sonic Alien 3799 €. Las URL de WooCommerce llevan los parámetros de variante
  para que el precio mostrado coincida con la ficha.
- **Kaabo / ThetaTau**: se sustituyen los enlaces oficiales sin precio por
  ofertas españolas verificadas: Urban 735 € (Sabway, B1149), Wolf Warrior X
  1899 € (Imoveblue, B1150), Mantis X 1339 € (Taller del Patinete, B1163) y
  Mantis King GT 2054,90 € (Monorim Spain, A1098).
- **Ecoxtrem**: M41 Tank Dual 20Ah 1049 € en tienda oficial; se retiran ofertas
  de Patinete Store sin stock/precio; resto verificados (M41 Tank 599 €, Boop
  599 €, M41 Tank Dual 16Ah 788 €, etc.).
- **Segway / Ninebot**: los 7 precios de la tienda oficial Segway siguen
  vigentes (749/1499/899/1099/649/399/449 €) y los 11 de Ninebot también; se
  añade oferta enlazada a las 5 fichas de Ninebot que solo tenían enlace de
  compra.
- **Odyssr y ZWHEEL**: precios verificados sin cambios; en ZWHEEL se actualizan
  dos URLs canónicas de Monorim (ZLion X 369 € y S4 449 €).
- Auditoría HTTP de las 317 URLs únicas actuales: sin 404/410 (los 429
  restantes son límites antibots ya comprobados en navegador).

## Vigilancia de la DGT

La web de certificados VMP sigue devolviendo el portal de mantenimiento sin
tabla (0 filas). Se añade `scraper/dgt_watch.py` para comprobar la página
periódicamente, guardar snapshots HTML/JSON/diff cuando vuelva y aplicar los
cambios a `DGT_LIST` con `--apply`; el workflow `dgt-watch.yml` lo ejecuta cada
6 horas y solo hace commit si hay cambios reales.

## Pendiente

- Cuando la DGT vuelva a publicar la tabla: `python3 scraper/dgt_update.py --apply`.
- Para renovar precios/ofertas: `python3 scraper/scrape.py && python3 scraper/merge.py`
  y volver a ejecutar `node scripts/validate.mjs`; las fichas que queden
  incompletas deben retirarse del comparador (el validador falla si queda
  alguna).
