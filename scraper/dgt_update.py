#!/usr/bin/env python3
"""Sincroniza DGT_LIST con el listado oficial de la DGT.

Descarga la pagina de VMP, parsea las tablas Marca/Modelo/Certificado y
reescribe DGT_LIST en data.js. Informa de altas y bajas.

Uso:
  python3 dgt_update.py             # solo compara e informa
  python3 dgt_update.py --apply     # actualiza DGT_LIST
  python3 dgt_update.py --apply --prune
                                    # ademas borra fichas cuyo certificado
                                    # ya no aparece en el listado oficial
"""
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

BASE = Path(__file__).parent
ROOT = BASE.parent
URL = "https://www.dgt.es/nuestros-servicios/tu-vehiculo/vehiculos-de-movilidad-personal-vmp/"
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36")


def fetch() -> str:
    req = urllib.request.Request(URL, headers={"User-Agent": UA})
    return urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")


def clean(s: str) -> str:
    s = re.sub(r"<[^>]+>", " ", s)
    s = html.unescape(s)
    s = re.sub(r"\s+", " ", s).strip()
    # certificados: "B1072,B1113" -> "B1072, B1113"
    if re.fullmatch(r"[A-Z]\d{4}(?:\s*,\s*[A-Z]\d{4})*", s):
        s = re.sub(r"\s*,\s*", ", ", s)
    return s


def parse(page: str):
    rows = []
    for table in re.findall(r"<table[^>]*>(.*?)</table>", page, re.S):
        for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S):
            cells = [clean(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)]
            if len(cells) != 3 or not all(cells):
                continue
            if cells[0].lower() == "marca":
                continue
            rows.append(cells)
    # dedupe conservando orden
    seen, out = set(), []
    for r in rows:
        k = tuple(r)
        if k not in seen:
            seen.add(k)
            out.append(r)
    return out


def ncert(s: str) -> str:
    """Normaliza un certificado o lista: 'b1072,B1113' -> 'B1072, B1113'."""
    parts = [p.strip().upper() for p in s.split(",") if p.strip()]
    return ", ".join(parts)


def load_fichas(src: str):
    m = re.search(r"ENRICHED\s*=\s*\[(.*?)\];", src, re.S)
    body = re.sub(r'([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', m.group(1))
    body = re.sub(r",\s*$", "", body.strip())
    return json.loads("[" + body + "]"), m


def main():
    apply = "--apply" in sys.argv
    prune = "--prune" in sys.argv
    live = parse(fetch())
    print(f"DGT oficial: {len(live)} modelos, {len({r[0] for r in live})} marcas")
    if len(live) < 50:
        print("ERROR: la respuesta de la DGT no parece contener el listado de VMP "
              f"(solo {len(live)} filas). Se aborta sin modificar data.js.")
        sys.exit(2)

    src = (ROOT / "data.js").read_text(encoding="utf-8")
    md = re.search(r"DGT_LIST\s*=\s*(\[.*?\]);", src, re.S)
    old = json.loads(md.group(1))
    print(f"DGT_LIST actual: {len(old)} modelos")

    ok = lambda r: (r[0].upper(), r[1], ncert(r[2]))
    oldk = {ok(r) for r in old}
    livek = {ok(r) for r in live}
    altas = sorted(livek - oldk)
    bajas = sorted(oldk - livek)
    print(f"\n== ALTAS ({len(altas)}) ==")
    for r in altas:
        print("  +", " | ".join(r))
    print(f"\n== BAJAS ({len(bajas)}) ==")
    for r in bajas:
        print("  -", " | ".join(r))

    if not altas and not bajas:
        print("\nListado ya actualizado.")

    fichas, fm = load_fichas(src)
    livecerts = set()
    for r in live:
        for c in str(r[2]).split(","):
            if c.strip():
                livecerts.add(ncert(c))
    huerfanas = []
    renorm = 0
    for f in fichas:
        # una ficha puede tener varios certificados separados por comas
        parts = [c.strip() for c in str(f["cert"]).split(",") if c.strip()]
        vigentes = [ncert(c) for c in parts if ncert(c) in livecerts]
        if not vigentes:
            huerfanas.append(f)
        else:
            canon = ", ".join(vigentes)
            if canon != f["cert"]:
                f["cert"] = canon
                renorm += 1
    if renorm:
        print(f"\n{renorm} fichas con certificado reformateado")
    if huerfanas:
        print(f"\n== FICHAS SIN CERTIFICADO VIGENTE ({len(huerfanas)}) ==")
        for f in huerfanas:
            print(f"  {f['cert']} {f['marca']} {f['modelo'][:60]}"
                  f" | precio={f.get('precio')} | ofertas={len(f.get('ofertas') or [])}")

    if not apply:
        print("\n(dry-run) usa --apply para escribir DGT_LIST")
        return

    if altas or bajas:
        block = "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in live) + "\n]"
        src = src[:md.start(1)] + block + src[md.end(1):]
        print("\nDGT_LIST actualizado")

    out = fichas
    if prune and huerfanas:
        gone = {f["id"] for f in huerfanas}
        out = [f for f in fichas if f["id"] not in gone]
        backup = BASE / "fichas_retiradas.json"
        prev = json.loads(backup.read_text(encoding="utf-8")) if backup.exists() else []
        merged = {f["id"]: f for f in prev}
        merged.update({f["id"]: f for f in huerfanas})
        backup.write_text(json.dumps(list(merged.values()), ensure_ascii=False, indent=1),
                          encoding="utf-8")
        print(f"fichas: {len(fichas)} -> {len(out)} (borradas {len(fichas) - len(out)})")
        print("  copia en scraper/fichas_retiradas.json")

    if altas or bajas or renorm or (prune and huerfanas):
        block = ",\n".join(json.dumps(f, ensure_ascii=False) for f in out)
        src = src[:fm.start(1)] + "\n" + block + "\n" + src[fm.end(1):]
        print("fichas escritas")

    (ROOT / "data.js").write_text(src, encoding="utf-8")
    print("data.js escrito")


if __name__ == "__main__":
    main()
