import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src + '\n;globalThis.__data={ENRICHED,DGT_LIST};', ctx);
const { ENRICHED, DGT_LIST } = ctx.__data;

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const required = ['marca','modelo','cert','precio','potNom','potMax','batWh','batAh','volt',
  'autonomia','velMax','velReal','peso','carga','rueda','frenos','susp','ipx','cargaH','buy','img'];
const nonEmpty = v => !(v === null || v === undefined || v === '' || v === '—');

check(Array.isArray(ENRICHED) && ENRICHED.length > 0, 'ENRICHED vacio');
check(Array.isArray(DGT_LIST) && DGT_LIST.length > 0, 'DGT_LIST vacio');

const ids = new Set();
const models = new Set();
const certs = new Map();
const imgBrands = new Map();
const aliasBrands = new Set(['DUALTRON', 'MINIMOTORS']);
const sharedCerts = new Set(['ODYSSR|B1144']);

for (const e of ENRICHED) {
  check(e.id && !ids.has(e.id), `id duplicado o vacio: ${e.id}`);
  ids.add(e.id);
  const bm = `${e.marca}|${e.modelo}`;
  check(!models.has(bm), `marca+modelo duplicado: ${bm}`);
  models.add(bm);
  for (const k of required) check(nonEmpty(e[k]), `campo incompleto en ${e.id}: ${k}`);
  check(typeof e.precio === 'number' && e.precio > 0, `precio invalido en ${e.id}`);
  check(/^https?:\/\//.test(e.buy || ''), `buy no http(s) en ${e.id}`);
  for (const c of String(e.cert || '').split(',').map(s => s.trim()).filter(Boolean)) {
    if (certs.has(c)) {
      const prev = certs.get(c);
      const allowed = prev.marca === e.marca && sharedCerts.has(`${e.marca}|${c}`);
      check(allowed, `certificado duplicado entre fichas: ${c} (${prev.id} y ${e.id})`);
    } else {
      certs.set(c, { id: e.id, marca: e.marca });
    }
  }
  if (e.img) {
    check(fs.existsSync(path.join(root, e.img)), `imagen inexistente: ${e.img}`);
    check(/^img\/[A-Za-z0-9._-]+\.webp$/.test(e.img), `ruta/formato de imagen inesperado: ${e.img}`);
    if (!imgBrands.has(e.img)) imgBrands.set(e.img, new Set());
    imgBrands.get(e.img).add(e.marca);
  }
  for (const u of [e.buy, ...(e.ofertas || []).map(o => o.u)].filter(Boolean)) {
    check(/^https?:\/\//.test(u), `URL no http(s) en ${e.id}: ${u}`);
  }
  if (e.ofertas && e.ofertas.length) {
    const min = Math.min(...e.ofertas.map(o => o.p));
    check(e.precio === min, `precio no coincide con mejor oferta en ${e.id}`);
    check(e.tienda === e.ofertas.find(o => o.p === min).t, `tienda no coincide con mejor oferta en ${e.id}`);
    check(e.buy === e.ofertas.find(o => o.p === min).u, `buy no coincide con mejor oferta en ${e.id}`);
  }
}
for (const r of DGT_LIST) {
  check(Array.isArray(r) && r.length === 3 && r.every(Boolean), `fila DGT invalida: ${JSON.stringify(r)}`);
}
for (const [img, brands] of imgBrands) {
  const list = [...brands];
  if (list.length > 1) {
    check(list.every(b => aliasBrands.has(b)), `imagen compartida entre marcas distintas: ${img} (${list.join(', ')})`);
  }
}

const imgDir = path.join(root, 'img');
const files = fs.readdirSync(imgDir, { withFileTypes: true }).filter(d => d.isFile()).map(d => d.name);
const used = new Set(ENRICHED.map(e => e.img).filter(Boolean).map(p => path.basename(p)));
const unused = files.filter(f => !used.has(f));
check(unused.length === 0, `imagenes sin usar: ${unused.slice(0, 5).join(', ')}`);

const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const brandSlug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const brandSlugs = new Set([...ENRICHED.map(e => brandSlug(e.marca)), ...DGT_LIST.map(r => brandSlug(r[0]))]);
const brandsDir = path.join(imgDir, 'brands');
let logoCount = 0;
if (fs.existsSync(brandsDir)) {
  const logoFiles = fs.readdirSync(brandsDir).filter(f => !f.startsWith('.'));
  logoCount = logoFiles.length;
  for (const f of logoFiles) {
    const slug = f.replace(/\.webp$/i, '');
    check(/\.webp$/.test(f), `logo de marca no webp: ${f}`);
    check(brandSlugs.has(slug), `logo de marca desconocido: ${f}`);
    check(fs.statSync(path.join(brandsDir, f)).size > 0, `logo de marca vacio: ${f}`);
  }
}

if (errors.length) {
  console.error(`VALIDACION FALLIDA (${errors.length}):`);
  for (const err of errors.slice(0, 30)) console.error(' - ' + err);
  process.exit(1);
}
console.log(`OK: ${ENRICHED.length} fichas completas, ${DGT_LIST.length} modelos DGT, ${used.size} imagenes, ${logoCount} logos de marca`);
