#!/usr/bin/env node
/**
 * Genera las páginas estáticas SEO de PatinetesDGT a partir de data.js:
 *   /<marca>/<modelo>/      fichas de modelos
 *   /<marca>/               páginas de marca (con fichas + listado DGT)
 *   /catalogo/              índice de marcas y modelos
 *   /guias/... y /sobre-nosotros/
 *   sitemap.xml, robots.txt y redirects 301 en vercel.json
 *
 * Uso: node scripts/build_pages.mjs
 * Tras cambiar data.js o los precios, vuelve a ejecutarlo antes de hacer commit.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.patinetesdgt.com';
const UPDATED = process.env.SITE_UPDATED || new Date().toISOString().slice(0, 10);

function loadData() {
  const src = fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(src + '\n;globalThis.__OUT = { ENRICHED, DGT_LIST };', ctx);
  return ctx.__OUT;
}
const { ENRICHED, DGT_LIST } = loadData();

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ESC_MAP[c]);
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const slugify = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const numFmt = n => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(n);
const priceTxt = (n, est = false) => (n === null || n === undefined || n === '') ? 'A consultar'
  : `${est ? '≈ ' : ''}${numFmt(Number(n))} €`;
const fmt = (v, u) => (v === null || v === undefined || v === '') ? '—' : (u ? `${v} ${u}` : String(v));
const jsonLd = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const brandPath = name => `/${slugify(name)}/`;
const brandUrl = name => `${SITE}${brandPath(name)}`;
function modelSlug(e) {
  const b = slugify(e.marca);
  return e.id.startsWith(b + '-') ? e.id.slice(b.length + 1) : e.id;
}
const modelPath = e => `${brandPath(e.marca)}${modelSlug(e)}/`;
const modelUrl = e => `${SITE}${modelPath(e)}`;
const enrichedById = new Map(ENRICHED.map(e => [e.id, e]));
function modelPathById(id) {
  const e = enrichedById.get(id);
  if (!e) throw new Error(`Modelo no encontrado: ${id}`);
  return modelPath(e);
}
const absImg = img => `${SITE}/${String(img || '').replace(/^\/+/, '')}`;

const BRAND_DISPLAY = {
  SMARTGYRO: 'SmartGyro', XIAOMI: 'Xiaomi', SEGWAY: 'Segway', DUALTRON: 'Dualtron',
  MINIMOTORS: 'Minimotors', ZWHEEL: 'ZWheel', KAABO: 'Kaabo', THETATAU: 'ThetaTau',
  ROVORON: 'Rovoron', ODYSSR: 'Odyssr', TEVERUN: 'Teverun', AUSOM: 'Ausom',
  MASSCITY: 'Masscity', JOYOR: 'Joyor', VMAX: 'VMAX', YOUIN: 'Youin', VANKUS: 'Vankus',
  NIU: 'NIU', INMOTION: 'INMOTION', KUKIRIN: 'Kukirin', ADASMART: 'Adasmart',
  'PURE ELECTRIC': 'Pure Electric', TROMBER: 'Tromber', ECOXTREM: 'Ecoxtrem', TROTTER: 'Trotter'
};
function prettyBrand(name) {
  const k = String(name || '').toUpperCase();
  if (BRAND_DISPLAY[k]) return BRAND_DISPLAY[k];
  if (k === k.toUpperCase() && /[A-Z]/.test(k)) {
    return k.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  }
  return String(name);
}
// Agrupación de marcas (DGT + fichas), sin duplicar mayúsculas/minúsculas
const brandMap = new Map();
function ensureBrand(name) {
  const key = slugify(name);
  if (!brandMap.has(key)) {
    brandMap.set(key, {
      key, display: prettyBrand(name), names: new Set([name]),
      models: [], dgt: []
    });
  }
  const b = brandMap.get(key);
  b.names.add(name);
  return b;
}
for (const e of ENRICHED) {
  const b = ensureBrand(e.marca);
  b.models.push(e);
  // si la ficha usa un nombre de marca con mejor formato, úsalo
  if (prettyBrand(e.marca) !== e.marca || !b.display) b.display = prettyBrand(e.marca);
}
for (const r of DGT_LIST) {
  const b = ensureBrand(r[0]);
  b.dgt.push(r);
}
// Preferir el nombre de la ficha enriquecida para mostrar cuando exista
for (const e of ENRICHED) {
  const b = brandMap.get(slugify(e.marca));
  if (b) b.display = prettyBrand(e.marca);
}
const brands = [...brandMap.values()].sort((a, b) => a.display.localeCompare(b.display, 'es'));

// Mapas de certificado/modelo -> id para enlazar desde el listado DGT y páginas de marca
const certToId = new Map();
const bmToId = new Map();
for (const e of ENRICHED) {
  bmToId.set(norm(e.marca) + '|' + norm(e.modelo), e.id);
  for (const c of String(e.cert || '').split(',')) {
    const k = norm(c).trim();
    if (k && !certToId.has(k)) certToId.set(k, e.id);
  }
}
function idForDgtRow(r) {
  for (const c of String(r[2] || '').split(',')) {
    const id = certToId.get(norm(c).trim());
    if (id) return id;
  }
  return bmToId.get(norm(r[0]) + '|' + norm(r[1])) || null;
}

function imgPath(img) { return '/' + String(img || '').replace(/^\/+/, ''); }
function timeTag() { return `<time datetime="${UPDATED}">${UPDATED.split('-').reverse().join('/')}</time>`; }

function pageShell({ title, description, canonical, body, extraHead = '', extraBody = '', jsonLdBlocks = [], ogType = 'website', ogImage = `${SITE}/patinetesdgt-logo.png`, noindex = false }) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="${esc(ogType)}">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="PatinetesDGT">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/pages.css">
<link rel="icon" type="image/png" href="/patinetesdgt-logo.png">
<link rel="apple-touch-icon" href="/patinetesdgt-logo.png">
${extraHead}
${jsonLdBlocks.map(jsonLd).join('\n')}
</head>
<body>
<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="logo" href="/" aria-label="PatinetesDGT - comparador de patinetes homologados DGT"><img src="/patinetesdgt-logo.png" alt="PatinetesDGT - comparador de patinetes homologados DGT"></a>
    <nav>
      <a href="/#comparador">Comparador</a>
      <a href="/catalogo/#modelos">Modelos</a>
      <a href="/catalogo/#marcas">Marcas</a>
      <a href="/guias/">Guías</a>
      <a href="/#listado">Listado DGT</a>
      <a href="/#normativa">Normativa</a>
    </nav>
    <div class="badge-dgt">Actualizado ${timeTag()}</div>
  </div>
</header>
${body}
<footer>
  <div class="wrap foot">
    <div><img class="foot-logo" src="/patinetesdgt-logo.png" alt="PatinetesDGT"> <b>PatinetesDGT</b> · comparador independiente de patinetes eléctricos homologados por la DGT en España. Datos DGT 08/11/2026 y precios revisados el ${timeTag()}.</div>
    <div class="links">
      <a href="/catalogo/#modelos">Modelos</a>
      <a href="/catalogo/#marcas">Marcas</a>
      <a href="/guias/">Guías</a>
      <a href="/sobre-nosotros/">Sobre nosotros</a>
      <a href="/legal.html#aviso">Aviso legal</a>
      <a href="/legal.html#privacidad">Privacidad</a>
    </div>
  </div>
</footer>
${extraBody}
</body>
</html>
`;
}

function breadcrumbs(items) {
  const json = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem', position: i + 1, name: it.name,
      item: it.url
    }))
  };
  const html = `<nav class="breadcrumbs" aria-label="Migas de pan">${items.map((it, i) => i === items.length - 1
    ? `<span>${esc(it.name)}</span>`
    : `<a href="${esc(it.url.replace(SITE, ''))}">${esc(it.name)}</a>`).join(' <span class="sep">›</span> ')}</nav>`;
  return { html, json };
}

function offersBlock(e) {
  const offers = (e.ofertas || []).slice().sort((a, b) => a.p - b.p);
  if (!offers.length) {
    const buy = e.buy ? `<a class="btn-sm buy" target="_blank" rel="noopener" href="${esc(e.buy)}">🔎 Ver tienda</a>` : '';
    return `<div class="buybox">${buy || '<span class="btn-sm disabled">Sin oferta directa</span>'}<span class="muted">Precio orientativo${e.precioEst ? ' (estimado)' : ''}; consulta disponibilidad en la tienda.</span></div>`;
  }
  return `<div class="offers-table-wrap"><table class="offers-table"><thead><tr><th>Tienda</th><th>Precio</th><th></th></tr></thead><tbody>${offers.map((o, i) => `<tr${i === 0 ? ' class="best-offer"' : ''}><td>${esc(prettyStore(o.t))}${i === 0 ? ' <span class="pill">mejor precio</span>' : ''}</td><td><b>${esc(priceTxt(o.p))}</b></td><td><a class="btn-sm buy small-buy" target="_blank" rel="noopener" href="${esc(o.u)}">Ver oferta ↗</a></td></tr>`).join('')}</tbody></table></div><p class="small muted">Precios orientativos revisados el ${timeTag()}. Verifica siempre precio y stock antes de comprar.</p>`;
}
function prettyStore(t) {
  const map = { imoveblue: 'Imoveblue', patinetestore: 'Patinete Store', myurbanscoot: 'MyUrbanScoot', tallerdelpatinete: 'Taller del Patinete', smartgyro: 'SmartGyro', ecoxtrem: 'Ecoxtrem', electyum: 'Electyum', mediamarkt: 'MediaMarkt', sabway: 'Sabway', dualtron: 'Dualtron España', monorim: 'Monorim Spain', eptv: 'EPTV', kaaboeurope: 'Kaabo Europe', thegaragekode: 'The Garage Kode', rovoronstore: 'Rovoron Store', ridenroll: 'Ride & Roll', scooterp: 'Scooterp', mascooter: 'Mascooter', volturban: 'Volt Urban', voltamovement: 'Volta Movement', tecnologiadelvalle: 'Tecnología del Valle', 'e-planet': 'E-Planet Mobility', 'zwheel-shop': 'ZWheel Shop', xiaomi: 'Xiaomi', segway: 'Segway', powerplanetonline: 'PowerPlanet Online', solorueda: 'Solorueda' };
  return map[t] || String(t || '').replace(/^./, c => c.toUpperCase());
}

function specRows(e) {
  return [
    ['Marca', e.marca],
    ['Modelo', e.modelo],
    ['Certificado VMP', e.cert],
    ['Precio', `${priceTxt(e.precio, e.precioEst)}${e.precioEst ? ' (estimado)' : ''}`],
    ['Potencia nominal / máxima', `${fmt(e.potNom, 'W')} / ${fmt(e.potMax, 'W')}`],
    ['Batería', [e.batWh != null ? `${e.batWh} Wh` : null, e.batAh != null ? `${e.batAh} Ah` : null, e.volt != null ? `${e.volt} V` : null].filter(Boolean).join(' · ') || '—'],
    ['Autonomía máxima', fmt(e.autonomia, 'km')],
    ['Velocidad legal / comercial', `${fmt(e.velMax, 'km/h')} / ${fmt(e.velReal, 'km/h')}`],
    ['Peso', fmt(e.peso, 'kg')],
    ['Carga máxima', fmt(e.carga, 'kg')],
    ['Ruedas', e.rueda == null ? '—' : `${e.rueda}"`],
    ['Frenos', fmt(e.frenos)],
    ['Suspensión', fmt(e.susp)],
    ['Protección', fmt(e.ipx)],
    ['Tiempo de carga', fmt(e.cargaH, 'h')],
    ['Mejor tienda', e.tienda ? prettyStore(e.tienda) : '—']
  ];
}

function relatedModels(e, limit = 6) {
  const same = ENRICHED.filter(x => x.marca === e.marca && x.id !== e.id);
  same.sort((a, b) => {
    const da = Math.abs((a.precio || 0) - (e.precio || 0));
    const db = Math.abs((b.precio || 0) - (e.precio || 0));
    return da - db;
  });
  return same.slice(0, limit);
}

function modelCard(e, heading = 'h3') {
  const brand = prettyBrand(e.marca);
  return `<article class="card model-card">
  <div class="photo"><a href="${modelPath(e)}" aria-label="${esc(brand)} ${esc(e.modelo)}"><img loading="lazy" decoding="async" src="${imgPath(e.img)}" alt="${esc(brand)} ${esc(e.modelo)}"></a></div>
  <div class="card-top"><a class="brand" href="${brandPath(e.marca)}">${esc(brand)}</a><${heading}><a href="${modelPath(e)}">${esc(e.modelo)}</a></${heading}><span class="cert">Cert. VMP ${esc(e.cert)}</span></div>
  <div class="specs">
    <div class="spec"><b>${esc(priceTxt(e.precio, e.precioEst))}</b><span>${e.precioEst ? 'Precio estimado' : 'Mejor precio'}</span></div>
    <div class="spec"><b>${esc(fmt(e.autonomia, 'km'))}</b><span>Autonomía</span></div>
    <div class="spec"><b>${esc(fmt(e.potMax ?? e.potNom, 'W'))}</b><span>Potencia máx.</span></div>
    <div class="spec"><b>${esc(fmt(e.batWh, 'Wh'))}</b><span>Batería</span></div>
  </div>
  <div class="card-actions"><a class="btn-sm buy" href="${modelPath(e)}">Ver ficha y precios</a></div>
</article>`;
}

function modelPage(e) {
  const brand = prettyBrand(e.marca);
  const name = `${brand} ${e.modelo}`;
  const canonical = modelUrl(e);
  const priceTxtShort = priceTxt(e.precio, e.precioEst);
  const desc = `${name} homologado por la DGT con certificado VMP ${e.cert}. Precio ${priceTxtShort}, autonomía ${fmt(e.autonomia, 'km')}, potencia ${fmt(e.potNom, 'W')}/${fmt(e.potMax, 'W')} y ficha técnica completa.`;
  const crumb = breadcrumbs([
    { name: 'Inicio', url: `${SITE}/` },
    { name: brand, url: brandUrl(e.marca) },
    { name: e.modelo, url: canonical }
  ]);
  const rows = specRows(e).map(([k, v]) => `<div class="kv"><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('');
  const offers = (e.ofertas || []).slice().sort((a, b) => a.p - b.p);
  const priceHeading = e.precioEst ? 'Precio orientativo' : 'Mejor precio verificado';
  const priceBlock = `<div class="price-box">
    <span class="price-kicker">${esc(priceHeading)}</span>
    <div class="big-price">${esc(priceTxtShort)}</div>
    ${e.tienda ? `<div class="muted">Tienda: <b>${esc(prettyStore(e.tienda))}</b></div>` : ''}
    ${e.buy ? `<a class="btn-sm buy" target="_blank" rel="noopener" href="${esc(e.buy)}">🛒 Ver oferta</a>` : ''}
    ${e.precioEst ? '<p class="small muted">Precio estimado: confirma precio y disponibilidad en la tienda.</p>' : ''}
  </div>`;
  const faqs = [
    { q: `¿El ${name} está homologado por la DGT?`, a: `Sí. El ${name} figura en el listado de vehículos de movilidad personal certificados con el certificado VMP ${e.cert}.` },
    { q: `¿Cuánto cuesta el ${name}?`, a: e.precioEst ? `Su precio orientativo es ${priceTxtShort}. Consulta las tiendas enlazadas para ver el precio y el stock actuales.` : `Su mejor precio verificado es ${priceTxtShort}${e.tienda ? ` en ${prettyStore(e.tienda)}` : ''}. Puede variar según la tienda y el stock.` },
    { q: `¿Cuál es la autonomía y la potencia del ${name}?`, a: `Tiene una autonomía máxima anunciada de ${fmt(e.autonomia, 'km')} y una potencia de ${fmt(e.potNom, 'W')} nominales / ${fmt(e.potMax, 'W')} máximos, con batería de ${fmt(e.batWh, 'Wh')}${e.volt ? ` (${e.volt} V)` : ''}.` },
    { q: `¿Qué velocidad máxima tiene el ${name}?`, a: `Como VMP homologado está limitado legalmente a ${fmt(e.velMax, 'km/h')}. La capacidad comercial del hardware se indica en ${fmt(e.velReal, 'km/h')} (uso privado fuera de vía pública según normativa).` }
  ];
  const faqHtml = `<section class="dgt-list page-section"><h2>Preguntas frecuentes sobre el ${esc(name)}</h2><div class="faq-list">${faqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div></section>`;
  const rel = relatedModels(e);
  const relatedHtml = rel.length ? `<section class="dgt-list page-section"><h2>Otros patinetes ${esc(brand)} homologados</h2><div class="grid model-grid">${rel.map(x => modelCard(x)).join('')}</div></section>` : '';

  const productLd = {
    '@context': 'https://schema.org', '@type': 'Product',
    name, description: desc, image: [absImg(e.img)], brand: { '@type': 'Brand', name: brand },
    category: 'Patinete eléctrico homologado DGT', mpn: e.cert, sku: e.id,
    additionalProperty: [
      ['Certificado VMP', e.cert], ['Autonomía máxima', fmt(e.autonomia, 'km')],
      ['Potencia nominal', fmt(e.potNom, 'W')], ['Potencia máxima', fmt(e.potMax, 'W')],
      ['Batería', `${fmt(e.batWh, 'Wh')} ${e.volt ? `· ${e.volt} V` : ''}`.trim()],
      ['Peso', fmt(e.peso, 'kg')], ['Velocidad limitada', '25 km/h']
    ].map(([name, value]) => ({ '@type': 'PropertyValue', name, value }))
  };
  if (!e.precioEst && e.precio && offers.length) {
    productLd.offers = offers.length > 1 ? {
      '@type': 'AggregateOffer', lowPrice: Number(e.precio), highPrice: Number(offers[offers.length - 1].p),
      priceCurrency: 'EUR', offerCount: offers.length, url: e.buy || canonical,
      availability: 'https://schema.org/InStock'
    } : {
      '@type': 'Offer', price: Number(e.precio), priceCurrency: 'EUR', url: e.buy || canonical,
      availability: 'https://schema.org/InStock', seller: { '@type': 'Organization', name: prettyStore(e.tienda) }
    };
  }
  const faqLd = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
  };
  const body = `<main class="wrap page-wrap">
${crumb.html}
<article class="product-page">
  <div class="product-hero">
    <div class="product-photo">
      <button type="button" class="product-photo-btn" id="product-photo-btn" aria-label="Ampliar foto de ${esc(name)}" title="Pulsa para ampliar la foto">
        <img src="${imgPath(e.img)}" alt="${esc(name)} homologado DGT" width="600" height="450" loading="eager" decoding="async">
        <span class="photo-zoom" aria-hidden="true">🔍 Ampliar foto</span>
      </button>
    </div>
    <div class="product-summary">
      <a class="brand" href="${brandPath(e.marca)}">${esc(brand)}</a>
      <h1>${esc(name)} <span class="h1-sub">homologado DGT</span></h1>
      <p class="cert-line"><span class="cert">Certificado VMP: ${esc(e.cert)}</span></p>
      <p class="lead">El <b>${esc(name)}</b> es un patinete eléctrico incluido en el listado oficial de VMP de la DGT. Aquí tienes su ficha técnica, autonomía, potencia, batería y las tiendas con mejor precio disponible.</p>
      ${priceBlock}
    </div>
  </div>
  <section class="dgt-list page-section">
    <h2>Ficha técnica del ${esc(name)}</h2>
    <div class="kvs">${rows}</div>
  </section>
  <section class="dgt-list page-section">
    <h2>Precio y dónde comprar el ${esc(name)}</h2>
    ${offersBlock(e)}
    <p><a class="btn-sm detail" href="/?q=${encodeURIComponent(e.modelo)}">Comparar con otros patinetes</a> <a class="btn-sm detail" href="${brandPath(e.marca)}">Ver todos los ${esc(brand)}</a></p>
  </section>
  ${faqHtml}
  ${relatedHtml}
</article>
</main>`;
  const lightbox = `<div class="modal-bg lightbox-layer" id="lightbox-bg" aria-hidden="true">
  <div class="lightbox" role="dialog" aria-modal="true" aria-label="Foto ampliada de ${esc(name)}">
    <button type="button" class="lightbox-close" data-close-lightbox aria-label="Cerrar foto ampliada" title="Cerrar">×</button>
    <img id="lightbox-img" alt="">
    <p class="lightbox-caption" id="lightbox-caption"></p>
  </div>
</div>
<script>
(() => {
  const trigger = document.getElementById('product-photo-btn');
  const bg = document.getElementById('lightbox-bg');
  const img = document.getElementById('lightbox-img');
  const caption = document.getElementById('lightbox-caption');
  const closeBtn = bg.querySelector('[data-close-lightbox]');
  if (!trigger || !bg || !img || !caption || !closeBtn) return;
  const photo = trigger.querySelector('img');
  const open = () => {
    img.src = photo.currentSrc || photo.src;
    img.alt = photo.alt || '';
    caption.textContent = photo.alt || '';
    bg.classList.add('open');
    bg.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  };
  const close = () => {
    if (!bg.classList.contains('open')) return;
    bg.classList.remove('open');
    bg.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    trigger.focus();
  };
  trigger.addEventListener('click', open);
  bg.addEventListener('click', event => {
    if (event.target === bg || event.target.closest('[data-close-lightbox]')) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && bg.classList.contains('open')) close();
  });
})();
</script>`;
  return pageShell({
    title: `${name} DGT: precio y ficha técnica | PatinetesDGT`,
    description: desc.slice(0, 160),
    canonical,
    body,
    extraBody: lightbox,
    ogType: 'product',
    ogImage: absImg(e.img),
    jsonLdBlocks: [productLd, crumb.json, faqLd]
  });
}

function brandInitials(name) {
  const words = String(name || '').replace(/[.,]/g, ' ').split(/[\s/\-]+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
function brandHue(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 360;
  return h;
}
function brandLogoHtml(b, size = '') {
  const logoFile = path.join(ROOT, 'img', 'brands', `${b.key}.webp`);
  const cls = `brand-logo${size ? ` brand-logo-${size}` : ''}`;
  if (fs.existsSync(logoFile)) {
    return `<span class="${cls}" aria-hidden="true"><img src="/img/brands/${b.key}.webp" alt="" width="48" height="48" loading="lazy" decoding="async"></span>`;
  }
  return `<span class="${cls} brand-logo-mono" style="--bh:${brandHue(b.key)}" aria-hidden="true">${esc(brandInitials(b.display))}</span>`;
}

function brandPage(b) {
  const name = b.display;
  const canonical = brandUrl(name);
  const dgtCount = b.dgt.length, modelCount = b.models.length;
  const prices = b.models.map(e => Number(e.precio)).filter(n => Number.isFinite(n));
  const priceRange = prices.length ? ` Precios orientativos desde ${priceTxt(Math.min(...prices))} hasta ${priceTxt(Math.max(...prices))}.` : '';
  const desc = `Listado de patinetes ${name} homologados por la DGT: ${dgtCount} modelos oficiales${modelCount ? `, ${modelCount} fichas con precio actualizado, autonomía y características` : ''}.${priceRange}`;
  const crumb = breadcrumbs([
    { name: 'Inicio', url: `${SITE}/` },
    { name, url: canonical }
  ]);
  const cards = b.models.slice().sort((a, c) => (a.precio || 9e9) - (c.precio || 9e9)).map(e => modelCard(e)).join('');
  const dgtRows = b.dgt.slice().sort((a, c) => a[1].localeCompare(c[1], 'es')).map(r => {
    const id = idForDgtRow(r);
    return `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td><code>${esc(r[2])}</code></td><td>${id ? `<a class="pill" href="${modelPathById(id)}">ficha</a>` : ''}</td></tr>`;
  }).join('');
  const descText = `En el listado oficial de la DGT hay ${dgtCount} ${dgtCount === 1 ? 'modelo' : 'modelos'} de ${name} con certificado VMP.${modelCount ? ` De ellos, ${modelCount} ${modelCount === 1 ? 'tiene ficha completa' : 'tienen ficha completa'} con especificaciones y referencia de precio en este comparador.` : ''}${priceRange} Recuerda comprobar siempre el número de certificado de la placa del patinete antes de comprar.`;
  const listLd = modelCount ? {
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: `Patinetes ${name} homologados por la DGT`, description: desc, url: canonical,
    mainEntity: {
      '@type': 'ItemList', numberOfItems: modelCount,
      itemListElement: b.models.slice(0, 50).map((e, i) => ({
        '@type': 'ListItem', position: i + 1, name: `${name} ${e.modelo}`, url: modelUrl(e)
      }))
    }
  } : null;
  const lds = [crumb.json]; if (listLd) lds.unshift(listLd);
  const body = `<main class="wrap page-wrap">
${crumb.html}
<header class="page-hero brand-hero">
  ${brandLogoHtml(b, 'lg')}
  <div>
    <p class="kicker">Marca homologada DGT</p>
    <h1>Patinetes ${esc(name)} homologados por la DGT</h1>
    <p class="lead">${esc(descText)}</p>
  </div>
</header>
${cards ? `<section class="dgt-list page-section"><h2>Patinetes ${esc(name)} con ficha técnica y precio</h2><div class="grid model-grid">${cards}</div></section>` : ''}
<section class="dgt-list page-section">
  <h2>Listado oficial DGT de ${esc(name)} (${dgtCount})</h2>
  <div class="table-wrap"><table><thead><tr><th>Marca</th><th>Modelo</th><th>Certificado VMP</th><th></th></tr></thead><tbody>${dgtRows}</tbody></table></div>
  <p class="small muted">Listado oficial DGT actualizado a 08/11/2026. Las fichas enlazadas amplían especificaciones y precios.</p>
</section>
<p><a class="btn-sm detail" href="/catalogo/#marcas">← Ver todas las marcas</a> <a class="btn-sm detail" href="/catalogo/#modelos">Todos los modelos</a></p>
</main>`;
  return pageShell({ title: `Patinetes ${name} homologados DGT: modelos, precios y certificados`, description: desc.slice(0, 160), canonical, body, jsonLdBlocks: lds });
}

function catalogPage() {
  const canonical = `${SITE}/catalogo/`;
  const crumb = breadcrumbs([{ name: 'Inicio', url: `${SITE}/` }, { name: 'Catálogo', url: canonical }]);
  const sortedModels = ENRICHED.slice().sort((a, b) => (prettyBrand(a.marca) + ' ' + a.modelo).localeCompare(prettyBrand(b.marca) + ' ' + b.modelo, 'es'));
  const brandCards = brands.map(b => `<article class="brand-card">
    <div class="brand-head">${brandLogoHtml(b)}<h2><a href="${brandPath(b.display)}">${esc(b.display)}</a></h2></div>
    <p><b>${b.dgt.length}</b> ${b.dgt.length === 1 ? 'modelo' : 'modelos'} en el listado DGT${b.models.length ? ` · <b>${b.models.length}</b> ${b.models.length === 1 ? 'ficha con precio' : 'fichas con precio'}` : ''}</p>
    <a class="btn-sm detail" href="${brandPath(b.display)}">Ver ${esc(b.display)}</a>
  </article>`).join('');
  const body = `<main class="wrap page-wrap">
${crumb.html}
<header class="page-hero"><p class="kicker">Catálogo DGT</p><h1>Catálogo de patinetes homologados por la DGT</h1><p class="lead">Explora por marca o modelo las ${brands.length} marcas presentes en el listado oficial de certificados VMP y las ${ENRICHED.length} fichas con precio, autonomía, potencia y tiendas.</p></header>
<section id="marcas" class="dgt-list page-section">
  <h2>Marcas de patinetes homologados por la DGT (${brands.length})</h2>
  <div class="brand-grid">${brandCards}</div>
</section>
<section id="modelos" class="dgt-list page-section">
  <h2>Todos los patinetes homologados con ficha completa (${ENRICHED.length})</h2>
  <div class="grid model-grid">${sortedModels.map(e => modelCard(e)).join('')}</div>
</section>
</main>`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: 'Catálogo de patinetes homologados DGT por marca y modelo',
    url: canonical,
    description: `Catálogo de ${brands.length} marcas y ${ENRICHED.length} modelos de patinetes eléctricos homologados por la DGT con ficha técnica y precio.`,
    hasPart: [
      {
        '@type': 'ItemList', name: 'Marcas de patinetes homologados DGT', numberOfItems: brands.length,
        itemListElement: brands.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.display, url: brandUrl(b.display) }))
      },
      {
        '@type': 'ItemList', name: 'Modelos de patinetes homologados DGT', numberOfItems: ENRICHED.length,
        itemListElement: sortedModels.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: `${prettyBrand(e.marca)} ${e.modelo}`, url: modelUrl(e) }))
      }
    ]
  };
  return pageShell({
    title: `Catálogo de patinetes homologados DGT por marca y modelo | PatinetesDGT`,
    description: `Explora por marca y modelo las ${brands.length} marcas y ${ENRICHED.length} fichas de patinetes eléctricos homologados DGT con precio, autonomía y potencia.`,
    canonical, body, jsonLdBlocks: [crumb.json, ld]
  });
}

function miniModelTable(list, title) {
  return `<section class="dgt-list page-section"><h2>${esc(title)}</h2><div class="table-wrap full"><table><thead><tr><th>Modelo</th><th>Precio</th><th>Autonomía</th><th>Potencia máx.</th></tr></thead><tbody>${list.map(e => `<tr><td><a href="${modelPath(e)}"><b>${esc(prettyBrand(e.marca))} ${esc(e.modelo)}</b></a></td><td>${esc(priceTxt(e.precio, e.precioEst))}</td><td>${esc(fmt(e.autonomia, 'km'))}</td><td>${esc(fmt(e.potMax, 'W'))}</td></tr>`).join('')}</tbody></table></div></section>`;
}

function guides() {
  const verified = ENRICHED.filter(e => !e.precioEst && typeof e.precio === 'number');
  const cheapest = verified.slice().sort((a, b) => a.precio - b.precio).slice(0, 8);
  const range = ENRICHED.filter(e => typeof e.autonomia === 'number').sort((a, b) => b.autonomia - a.autonomia).slice(0, 8);
  const power = ENRICHED.filter(e => typeof e.potMax === 'number').sort((a, b) => b.potMax - a.potMax).slice(0, 8);
  const brandRows = brands.filter(b => b.dgt.length).sort((a, b) => b.dgt.length - a.dgt.length).slice(0, 15);

  const g1 = {
    slug: 'patinetes-homologados-dgt-2027',
    title: 'Patinetes homologados DGT 2027: listado oficial y certificado VMP',
    description: 'Qué es un patinete homologado DGT, cómo comprobar el certificado VMP y listado actualizado por marca para 2027.',
    h1: 'Patinetes homologados DGT 2027: guía y listado oficial',
    intro: 'Desde el 22 de enero de 2027 solo podrán circular legalmente por vías públicas los patinetes eléctricos incluidos en el listado de Vehículos de Movilidad Personal (VMP) certificados por la DGT. Esta guía explica qué significa estar homologado, cómo se comprueba el certificado y qué marcas y modelos están dentro del listado oficial actualizado a 08/11/2026.',
    body: `<section class="dgt-list page-section"><h2>Qué es un patinete homologado DGT</h2><p>Un patinete eléctrico homologado por la DGT debe cumplir los requisitos de la normativa VMP: velocidad limitada de fábrica a 25 km/h, frenos, luces, reflectantes, timbre, número de bastidor y certificado de circulación con un código VMP del tipo <code>B1234</code> o <code>C1234</code>.</p><p>La DGT publica la relación de <b>marcas, modelos y certificados</b>. Que una marca venda patinetes eléctricos no significa que todos sus modelos estén certificados: hay que comprobar el modelo y la versión exactos, porque a veces una misma familia cambia de certificado según la batería o el motor.</p></section>
<section class="dgt-list page-section"><h2>Cómo comprobar el certificado VMP</h2><ol><li>Busca la placa o etiqueta del patinete; debe indicar el modelo o código de certificación.</li><li>Comprueba que ese modelo aparece en el listado oficial de la DGT y que el número de certificado coincide.</li><li>Si lo compras online, pide al vendedor una foto de la placa VMP antes de pagar.</li></ol><p>Puedes consultar nuestro <a href="/#listado">listado DGT completo</a>, buscar por marca en <a href="/catalogo/#marcas">el directorio de marcas</a> o ver las <a href="/catalogo/#modelos">fichas con precio y especificaciones</a>.</p></section>
<section class="dgt-list page-section"><h2>Marcas con más modelos homologados en España</h2><div class="table-wrap full"><table><thead><tr><th>Marca</th><th>Modelos en listado DGT</th><th>Fichas completas</th></tr></thead><tbody>${brandRows.map(b => `<tr><td><a href="${brandPath(b.display)}"><b>${esc(b.display)}</b></a></td><td>${b.dgt.length}</td><td>${b.models.length}</td></tr>`).join('')}</tbody></table></div><p class="small muted">Datos del listado oficial DGT 08/11/2026 y del comparador de PatinetesDGT.</p></section>
${miniModelTable(cheapest, 'Patinetes DGT con precio más bajo')}`,
    faqs: [
      ['¿Cuándo es obligatorio el certificado VMP?', 'Para circular por vías públicas, la DGT establece la obligatoriedad del certificado VMP desde el 22 de enero de 2027.'],
      ['¿Qué significa certificado B1234 o C1234?', 'Es el código de tipo de certificación que aparece en la placa del VMP y en el listado oficial de la DGT. Debe coincidir con el modelo y la versión exactos del patinete.'],
      ['¿Todos los modelos de una marca están homologados?', 'No. La certificación es por modelo y versión; comprueba siempre la placa o código del patinete en el listado oficial.']
    ]
  };
  const g2 = {
    slug: 'como-saber-si-mi-patinete-esta-homologado',
    title: 'Cómo saber si mi patinete está homologado por la DGT',
    description: 'Pasos para comprobar si tu patinete eléctrico tiene certificado VMP DGT, dónde ver el número de certificado y qué hacer si no aparece.',
    h1: 'Cómo saber si mi patinete está homologado por la DGT',
    intro: 'Para saber si un patinete eléctrico está homologado hay que localizar su certificado VMP y comprobar que el modelo o código exacto aparece en el listado oficial de la DGT. No basta con que la marca o el vendedor digan que es «homologado»: el número de certificado debe coincidir con la placa del vehículo.',
    body: `<section class="dgt-list page-section"><h2>1. Localiza la placa o etiqueta VMP del patinete</h2><p>Busca en el mástil, la base o la parte trasera del patinete la placa de marcaje. Ahí suelen aparecer la marca, el modelo o código de certificación y el número de certificado, normalmente con el formato <code>B1234</code> o <code>C1234</code>.</p></section>
<section class="dgt-list page-section"><h2>2. Busca ese modelo en el listado oficial DGT</h2><p>El listado de la DGT relaciona marca, modelo y número de certificado VMP. En PatinetesDGT puedes filtrar las <b>399 filas del listado oficial</b> desde el <a href="/#listado">buscador del listado DGT</a> y ver las <a href="/catalogo/#modelos">fichas ampliadas</a>.</p><p>Si el modelo aparece en la tabla con el mismo certificado que figura en tu placa, está incluido en la lista oficial. Si compras un patinete nuevo, comprueba también que el vendedor envía la versión española/europea certificada.</p></section>
<section class="dgt-list page-section"><h2>3. Qué hacer si no aparece o el certificado no coincide</h2><p>La certificación VMP es por modelo y versión, no por familia comercial. Los patinetes sin certificado vigente tienen un periodo transitorio hasta el 22 de enero de 2027; a partir de esa fecha no podrán circular por vías públicas y tienen restricciones para circular o matricularse según la normativa aplicable.</p><p>Si el vendedor no facilita el modelo exacto o la foto de la placa, es recomendable elegir otro patinete con certificado verificado en el listado oficial.</p></section>
<section class="dgt-list page-section"><h2>Modelos homologados con ficha verificada</h2><p>Consulta las <a href="/catalogo/#modelos">${ENRICHED.length} fichas completas</a> o explora por <a href="/catalogo/#marcas">marca</a>. Cada ficha muestra el certificado VMP, autonomía, potencia, batería y las tiendas con mejor precio.</p></section>`,
    faqs: [
      ['¿Dónde se ve el número de certificado VMP?', 'En la placa de marcaje del patinete y en la documentación del producto. Tiene el formato B1234 o C1234.'],
      ['¿Basta con que la marca esté en el listado DGT?', 'No. El certificado se asigna a cada modelo y versión; debe coincidir la placa del patinete.'],
      ['¿Puedo matricular un patinete sin certificado?', 'Los VMP sin certificado vigente tienen restricciones; a partir del 22 de enero de 2027 solo podrán circular los VMP certificados.']
    ]
  };
  const g3 = {
    slug: 'mejores-patinetes-dgt',
    title: 'Mejores patinetes eléctricos homologados DGT en 2027',
    description: 'Selección de patinetes homologados DGT por precio, autonomía y potencia con datos del comparador actualizado.',
    h1: 'Mejores patinetes eléctricos homologados DGT en 2027',
    intro: `No existe un único «mejor patinete» para todos los usos. En esta selección clasificamos los ${ENRICHED.length} modelos con ficha verificada del comparador según precio orientativo, autonomía y potencia máxima para que elijas según tu trayecto y presupuesto. Son datos orientativos: confirma siempre precio, stock y versión homologada en la tienda.`,
    body: `${miniModelTable(cheapest, 'Patinetes homologados DGT con mejores precios')}
${miniModelTable(range, 'Mayor autonomía máxima declarada')}
${miniModelTable(power, 'Patinetes homologados DGT más potentes')}
<section class="dgt-list page-section"><h2>Cómo elegir un patinete homologado</h2><ul><li><b>Uso urbano corto:</b> prioriza peso, tamaño plegado y precio. Con 25-40 km de autonomía suele ser suficiente.</li><li><b>Trayectos largos o cuestas:</b> fíjate en batería (Wh), potencia máxima y suspensión; contrasta la autonomía real con el peso del rider.</li><li><b>Legalidad:</b> comprueba que el modelo y versión aparecen en el listado DGT con su certificado VMP y que el vendedor lo acredita.</li></ul><p>Puedes filtrar por precio, autonomía, potencia y características en el <a href="/#comparador">comparador completo</a> o buscar por <a href="/catalogo/#marcas">marca</a>.</p></section>`,
    faqs: [
      ['¿Cuál es el patinete homologado más barato?', `En nuestra tabla actualizada el precio más bajo corresponde a ${cheapest[0] ? `${prettyBrand(cheapest[0].marca)} ${cheapest[0].modelo} (${priceTxt(cheapest[0].precio)})` : '—'}. Los precios cambian con frecuencia; consulta la ficha y la tienda enlazada.`],
      ['¿Qué patinete homologado tiene más autonomía?', `Según los datos recopilados, uno de los modelos con mayor autonomía declarada es ${range[0] ? `${prettyBrand(range[0].marca)} ${range[0].modelo} (${fmt(range[0].autonomia, 'km')})` : '—'}. La autonomía real depende de peso, cuestas, temperatura y modo de conducción.`],
      ['¿Los precios incluyen IVA?', 'Se muestran los precios orientativos publicados por las tiendas españolas; el precio final e impuestos aplicables deben confirmarse en la tienda antes de pagar.']
    ]
  };
  const guideList = [g1, g2, g3];
  const hubLd = {
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Guías de patinetes eléctricos homologados DGT',
    url: `${SITE}/guias/`,
    mainEntity: { '@type': 'ItemList', itemListElement: guideList.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: `${SITE}/guias/${g.slug}/` })) }
  };
  const hubCrumb = breadcrumbs([{ name: 'Inicio', url: `${SITE}/` }, { name: 'Guías', url: `${SITE}/guias/` }]);
  const hubBody = `<main class="wrap page-wrap">
${hubCrumb.html}
<header class="page-hero"><p class="kicker">Guías y normativa</p><h1>Guías de patinetes eléctricos homologados DGT</h1><p class="lead">Artículos prácticos para entender la normativa VMP, comprobar certificados y elegir patinete según precio, autonomía y potencia.</p></header>
<section class="dgt-list page-section"><div class="brand-grid">${guideList.map(g => `<article class="brand-card"><h2><a href="/guias/${g.slug}/">${esc(g.title)}</a></h2><p>${esc(g.description)}</p><a class="btn-sm detail" href="/guias/${g.slug}/">Leer guía</a></article>`).join('')}</div></section>
</main>`;
  const pages = [
    { path: `guias/index.html`, html: pageShell({ title: 'Guías de patinetes homologados DGT | PatinetesDGT', description: 'Guías sobre patinetes eléctricos homologados DGT: normativa 2027, cómo comprobar el certificado VMP y mejores modelos por precio y autonomía.', canonical: `${SITE}/guias/`, body: hubBody, jsonLdBlocks: [hubCrumb.json, hubLd] }) }
  ];
  for (const g of guideList) {
    const canonical = `${SITE}/guias/${g.slug}/`;
    const crumb = breadcrumbs([{ name: 'Inicio', url: `${SITE}/` }, { name: 'Guías', url: `${SITE}/guias/` }, { name: g.h1, url: canonical }]);
    const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: g.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
    const articleLd = { '@context': 'https://schema.org', '@type': 'Article', headline: g.h1, description: g.description, inLanguage: 'es-ES', datePublished: UPDATED, dateModified: UPDATED, mainEntityOfPage: canonical, author: { '@type': 'Organization', name: 'PatinetesDGT', url: SITE }, publisher: { '@type': 'Organization', name: 'PatinetesDGT', logo: { '@type': 'ImageObject', url: `${SITE}/patinetesdgt-logo.png` } } };
    const body = `<main class="wrap page-wrap">
${crumb.html}
<article class="guide-page">
<header class="page-hero"><p class="kicker">Actualizado ${timeTag()}</p><h1>${esc(g.h1)}</h1><p class="lead">${esc(g.intro)}</p></header>
${g.body}
<section class="dgt-list page-section"><h2>Preguntas frecuentes</h2><div class="faq-list">${g.faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>
<p><a class="btn-sm detail" href="/catalogo/#modelos">Ver todos los modelos</a> <a class="btn-sm detail" href="/#comparador">Abrir comparador</a></p>
</article>
</main>`;
    pages.push({ path: `guias/${g.slug}/index.html`, html: pageShell({ title: `${g.title} | PatinetesDGT`, description: g.description, canonical, body, jsonLdBlocks: [crumb.json, articleLd, faqLd] }) });
  }
  return pages;
}

function aboutPage() {
  const canonical = `${SITE}/sobre-nosotros/`;
  const crumb = breadcrumbs([{ name: 'Inicio', url: `${SITE}/` }, { name: 'Sobre nosotros', url: canonical }]);
  const body = `<main class="wrap page-wrap">
${crumb.html}
<header class="page-hero"><p class="kicker">Sobre PatinetesDGT</p><h1>Sobre nosotros y metodología de datos</h1><p class="lead">PatinetesDGT es un comparador independiente de patinetes eléctricos homologados por la DGT en España. No tenemos vinculación con la DGT ni con las marcas o tiendas que aparecen en el sitio.</p></header>
<section class="dgt-list page-section"><h2>Qué datos publicamos</h2><ul><li><b>Listado oficial DGT:</b> ${DGT_LIST.length} modelos de ${new Set(DGT_LIST.map(r => norm(r[0]))).size} marcas, con número de certificado VMP, actualizado a partir de la web de la DGT (última versión disponible 08/11/2026).</li><li><b>Fichas de modelos:</b> ${ENRICHED.length} fichas completas con potencia, batería, autonomía, velocidad, peso, frenos, suspensión, protección y precio orientativo.</li><li><b>Precios y tiendas:</b> revisamos páginas oficiales y distribuidores españoles; los precios son orientativos y pueden cambiar. Cuando un precio es estimado se indica en la ficha.</li></ul></section>
<section class="dgt-list page-section"><h2>Cómo verificamos</h2><p>Contrastamos especificaciones con fichas oficiales de fabricantes, certificados VMP y tiendas especializadas. Antes de publicar un enlace de compra comprobamos que apunta a una ficha de producto concreta y no a una búsqueda genérica. Si una tienda o un enlace deja de estar disponible, actualizamos la ficha o lo retiramos.</p><p>Este sitio puede contener enlaces a tiendas externas; las compras se realizan íntegramente en dichas tiendas y bajo sus condiciones. No gestionamos pagos, envíos ni garantías.</p></section>
<section class="dgt-list page-section"><h2>Fuentes principales</h2><ul><li><a href="https://www.dgt.es/nuestros-servicios/tu-vehiculo/vehiculos-de-movilidad-personal-vmp/" target="_blank" rel="noopener">DGT – Vehículos de Movilidad Personal (VMP)</a></li><li>Tiendas oficiales de fabricantes y distribuidores autorizados en España</li><li>Listado y fichas técnicas publicadas por los fabricantes</li></ul><p class="small muted">Última revisión de datos: ${timeTag()}. Si detectas un error, puedes contactar con nosotros a través de los canales habituales del proyecto.</p></section>
</main>`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'AboutPage', name: 'Sobre PatinetesDGT y metodología', url: canonical,
    mainEntity: { '@type': 'Organization', name: 'PatinetesDGT', url: SITE, logo: `${SITE}/patinetesdgt-logo.png`, description: 'Comparador independiente de patinetes eléctricos homologados por la DGT en España.' }
  };
  return { path: 'sobre-nosotros/index.html', html: pageShell({ title: 'Sobre nosotros y metodología de datos | PatinetesDGT', description: 'Conoce cómo elaboramos el comparador de patinetes homologados DGT, qué fuentes utilizamos y cómo verificamos fichas y precios.', canonical, body, jsonLdBlocks: [crumb.json, ld] }) };
}

function write(rel, content) {
  const full = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function cleanDir(name) {
  const dir = path.join(ROOT, name);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

// --- Generar directorios ---
const MANIFEST_PATH = path.join(ROOT, 'scripts', 'generated_manifest.json');
let previousDirs = [];
try {
  const prev = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  if (Array.isArray(prev.dirs)) previousDirs = prev.dirs;
} catch {}
const generatedDirs = ['catalogo', 'guias', 'sobre-nosotros', ...brands.map(b => b.key)];
for (const dir of new Set([...previousDirs, 'modelos', 'marcas'])) {
  if (!generatedDirs.includes(dir)) fs.rmSync(path.join(ROOT, dir), { recursive: true, force: true });
}
for (const dir of generatedDirs) cleanDir(dir);

for (const e of ENRICHED) write(`${modelPath(e).slice(1)}index.html`, modelPage(e));
write('catalogo/index.html', catalogPage());
for (const b of brands) write(`${b.key}/index.html`, brandPage(b));
for (const p of [...guides(), aboutPage()]) write(p.path, p.html);
write('scripts/generated_manifest.json', JSON.stringify({ dirs: [...generatedDirs].sort() }, null, 2) + '\n');

// --- Redirects 301 en Vercel desde la estructura antigua ---
function updateVercelConfig() {
  const vercelPath = path.join(ROOT, 'vercel.json');
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(vercelPath, 'utf8')); } catch {}
  const hostRedirects = [
    { source: '/:path*', has: [{ type: 'host', value: 'patinetesdgt.com' }], destination: 'https://www.patinetesdgt.com/:path*', statusCode: 301 },
    { source: '/:path*', has: [{ type: 'host', value: 'patinetesdgt.es' }], destination: 'https://www.patinetesdgt.com/:path*', statusCode: 301 },
    { source: '/:path*', has: [{ type: 'host', value: 'www.patinetesdgt.es' }], destination: 'https://www.patinetesdgt.com/:path*', statusCode: 301 }
  ];
  const legacyModelRedirects = ENRICHED.flatMap(e => {
    const oldPath = `/modelos/${e.id}`;
    const destination = modelPath(e);
    return [
      { source: `${oldPath}/`, destination, statusCode: 301 },
      { source: oldPath, destination, statusCode: 301 }
    ];
  });
  const legacyBrandRedirects = [
    { source: '/marcas/:brand/', destination: '/:brand/', statusCode: 301 },
    { source: '/marcas/:brand', destination: '/:brand/', statusCode: 301 },
    { source: '/marcas/', destination: '/catalogo/', statusCode: 301 },
    { source: '/marcas', destination: '/catalogo/', statusCode: 301 },
    { source: '/modelos/', destination: '/catalogo/', statusCode: 301 },
    { source: '/modelos', destination: '/catalogo/', statusCode: 301 }
  ];
  cfg.redirects = [...hostRedirects, ...legacyModelRedirects, ...legacyBrandRedirects];
  if (!cfg.headers) cfg.headers = [{ source: '/img/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }];
  write('vercel.json', JSON.stringify(cfg, null, 2) + '\n');
}
updateVercelConfig();

// --- Sitemap canónico (solo www.patinetesdgt.com) ---
const urls = [
  { loc: `${SITE}/`, priority: '1.0', full: true },
  { loc: `${SITE}/catalogo/`, priority: '0.8' },
  { loc: `${SITE}/guias/`, priority: '0.7' },
  ...brands.map(b => ({ loc: brandUrl(b.display), priority: b.models.length ? '0.7' : '0.6' })),
  ...ENRICHED.map(e => ({ loc: modelUrl(e), priority: '0.8' })),
  ...guides().filter(g => g.path !== 'guias/index.html').map(g => ({ loc: `${SITE}/${g.path.replace(/index\.html$/, '')}`, priority: '0.7' })),
  { loc: `${SITE}/sobre-nosotros/`, priority: '0.5' }
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>
    <loc>${esc(u.loc)}</loc>
    <lastmod>${UPDATED}</lastmod>
    <changefreq>${u.full ? 'daily' : 'weekly'}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
write('sitemap.xml', sitemap);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`OK: ${ENRICHED.length} fichas, ${brands.length} marcas, ${urls.length} URLs en sitemap (${UPDATED})`);
