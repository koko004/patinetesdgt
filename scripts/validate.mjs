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

check(Array.isArray(ENRICHED) && ENRICHED.length > 0, 'ENRICHED vacio');
check(Array.isArray(DGT_LIST) && DGT_LIST.length > 0, 'DGT_LIST vacio');

const ids = new Set();
const models = new Set();
const certs = new Map();
for (const e of ENRICHED) {
  check(e.id && !ids.has(e.id), `id duplicado o vacio: ${e.id}`);
  ids.add(e.id);
  const bm = `${e.marca}|${e.modelo}`;
  check(!models.has(bm), `marca+modelo duplicado: ${bm}`);
  models.add(bm);
  for (const c of String(e.cert || '').split(',').map(s => s.trim()).filter(Boolean)) {
    check(!certs.has(c), `certificado duplicado entre fichas: ${c} (${certs.get(c)} y ${e.id})`);
    certs.set(c, e.id);
  }
  if (e.img) {
    check(fs.existsSync(path.join(root, e.img)), `imagen inexistente: ${e.img}`);
    check(/^img\/[A-Za-z0-9._-]+$/.test(e.img), `ruta de imagen inesperada: ${e.img}`);
  }
  for (const u of [e.buy, ...(e.ofertas || []).map(o => o.u)].filter(Boolean)) {
    check(/^https?:\/\//.test(u), `URL no http(s) en ${e.id}: ${u}`);
  }
  if (e.ofertas && e.ofertas.length) {
    const min = Math.min(...e.ofertas.map(o => o.p));
    check(e.precio === min, `precio no coincide con mejor oferta en ${e.id}`);
  }
}
for (const r of DGT_LIST) {
  check(Array.isArray(r) && r.length === 3 && r.every(Boolean), `fila DGT invalida: ${JSON.stringify(r)}`);
}

const files = fs.readdirSync(path.join(root, 'img'));
const used = new Set(ENRICHED.map(e => e.img).filter(Boolean).map(p => path.basename(p)));
const unused = files.filter(f => !used.has(f));
check(unused.length === 0, `imagenes sin usar: ${unused.slice(0, 5).join(', ')}`);

if (errors.length) {
  console.error(`VALIDACION FALLIDA (${errors.length}):`);
  for (const err of errors.slice(0, 30)) console.error(' - ' + err);
  process.exit(1);
}
console.log(`OK: ${ENRICHED.length} fichas, ${DGT_LIST.length} modelos DGT, ${used.size} imagenes usadas`);
