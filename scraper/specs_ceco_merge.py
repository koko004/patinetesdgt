#!/usr/bin/env python3
"""Fusiona specs_cecotec.json en data.js (datos oficiales de cecotec.es).

Sobrescribe los campos extraidos del texto oficial y completa peso, bateria,
ruedas, tiempo de carga, etc. Uso: python3 specs_ceco_merge.py --dry-run | --apply
"""
import json, re, sys
from pathlib import Path

BASE = Path(__file__).parent
ROOT = BASE.parent

MAP = {
    "bongo-d20e": ["cecotec-d20e-connected-a1169"],
    "bongo-serie-a": ["cecotec-7303-a1000"],
    "bongo-s-max-infinity": ["cecotec-7304-a1002"],
    "bongo-s-max-unlimited": ["cecotec-7305-a1003"],
    "bongo-d40-xl": ["cecotec-bongo-d40-xl-connected-a1101"],
}

IMAGES = {
    "bongo-d20e": "img/cecotec-bongo-d20e.webp",
    "bongo-serie-a": "img/cecotec-bongo-serie-a.webp",
    "bongo-s-max-infinity": "img/cecotec-bongo-s-max-infinity.webp",
    "bongo-s-max-unlimited": "img/cecotec-bongo-s-max-unlimited.webp",
    "bongo-d40-xl": "img/cecotec-bongo-d40-xl.webp",
}
STD_VOLTS = [24, 36, 48, 52, 60, 72]


def num(s):
    s = re.sub(r"\s+", "", s)
    if "." in s and "," in s:
        s = s.replace(".", "")
    elif re.fullmatch(r"\d{1,3}(?:\.\d{3})+", s):
        s = s.replace(".", "")
    return float(s.replace(",", "."))


def snap_volt(wh, ah):
    if not wh or not ah:
        return None
    ratio = wh / ah
    return min(STD_VOLTS, key=lambda v: abs(v - ratio))


def parse(text):
    lines = [l.strip() for l in text.splitlines() if l.strip()]

    def after(label):
        for i, l in enumerate(lines[:-1]):
            if l == label:
                return lines[i + 1].strip()
        return None

    def nxt(label, cast=float):
        v = after(label)
        if v is None:
            return None
        m = re.search(r"\d+(?:[.,]\d+)?", v)
        if not m:
            return None
        return cast(num(m.group(0)))

    f = {}
    v = nxt("Potencia nominal (w)", int)
    if v is not None and 100 <= v <= 3000:
        f["potNom"] = v
    v = nxt("Potencia máxima (w)", int)
    if v is not None and 100 <= v <= 12000:
        f["potMax"] = v
    v = nxt("Autonomía máxima (km)", float)
    if v is not None and 5 <= v <= 200:
        f["autonomia"] = v
    v = nxt("Peso máximo de usuario (kg)", int)
    if v is not None and 50 <= v <= 250:
        f["carga"] = v
    v = nxt('Medida de la rueda delantera (")', float) or nxt('Medida de la rueda trasera (")', float)
    if v is None:
        m = re.search(r'Ruedas?(?:[^.\n]{0,50}?)de\s+([\d.,]+)\s*[”"]', text, re.I)
        if m:
            v = num(m.group(1))
    if v is not None and 5 <= v <= 20:
        f["rueda"] = v
    v = after("Tipo de freno")
    if v and len(v) > 2 and not re.search(r"€|añadir|cesta", v, re.I):
        f["frenos"] = v[:120]
    v = after("Tipo de suspensión")
    if v:
        f["susp"] = "Sin suspensión" if v.strip().lower() in ("no", "sin suspensión") else v[:120]
    v = after("Protección contra agua (IPX)")
    if v:
        m = re.search(r"(\d+)", v)
        if m:
            f["ipx"] = "IPX" + m.group(1)

    # velocidad maxima del texto comercial
    m = re.search(r"velocidad m[áa]xima de\s+(\d+)\s*km/h", text, re.I)
    f["velReal"] = int(m.group(1)) if m else 25

    # peso del producto: valores en kg menores de 60 (el resto es carga maxima)
    kgs = []
    for m in re.finditer(r"([\d.,]+)\s*kg\b", text, re.I):
        try:
            v = num(m.group(1))
        except ValueError:
            continue
        if 5 <= v <= 60:
            kgs.append(v)
    if kgs:
        # el peso del producto suele repetirse; si hay discrepancia usa el mas frecuente
        counts = {}
        for v in kgs:
            counts[v] = counts.get(v, 0) + 1
        f["peso"] = max(counts, key=lambda x: counts[x])

    # tiempo de carga
    m = re.search(r"Tiempo de carga[^.\n]{0,40}?([\d.,]+)(?:\s*(?:o|-|a)\s*([\d.,]+))?\s*horas?", text, re.I)
    if m:
        a = num(m.group(1))
        b = num(m.group(2)) if m.group(2) else None
        f["cargaH"] = round((a + b) / 2, 1) if b else a

    # bateria
    for m in re.finditer(r"Bater[íi]a de\s+(\d+)\s*V\b", text, re.I):
        f["volt"] = int(m.group(1)); break
    if "volt" not in f:
        for m in re.finditer(r"\b(\d{2})\s*V\b", text):
            vv = int(m.group(1))
            if 24 <= vv <= 72:
                f["volt"] = vv; break
    for m in re.finditer(r"([\d.,]+)\s*mAh\b", text, re.I):
        f["batAh"] = round(num(m.group(1)) / 1000, 2); break
    if "batAh" not in f:
        for m in re.finditer(r"([\d.,]+)\s*AH\b", text, re.I):
            f["batAh"] = num(m.group(1)); break
    for m in re.finditer(r"([\d.,]+)\s*Wh\b", text, re.I):
        f["batWh"] = num(m.group(1)); break
    if "batWh" not in f:
        for m in re.finditer(r"([\d.,]+)\s*WH\b", text, re.I):
            f["batWh"] = num(m.group(1)); break
        if "batWh" not in f:
            for m in re.finditer(r"([\d.,]+)\s*WH\b", text, re.I):
                f["batWh"] = num(m.group(1)); break
    # patron "Batería de 270 WH (36V 7,5AH)"
    m = re.search(r"(\d+)\s*WH\s*\(\s*(\d+)\s*V\s*([\d.,]+)\s*AH", text, re.I)
    if m:
        f["batWh"] = num(m.group(1)); f["volt"] = int(m.group(2)); f["batAh"] = num(m.group(3))
    if "batWh" in f and "batAh" in f and not f.get("volt"):
        f["volt"] = snap_volt(f["batWh"], f["batAh"])
    if "volt" in f and "batAh" in f and "batWh" not in f:
        f["batWh"] = round(f["volt"] * f["batAh"], 1)
    if "batWh" in f and "volt" in f and "batAh" not in f:
        f["batAh"] = round(f["batWh"] / f["volt"], 2)
    return f


def main():
    apply = "--apply" in sys.argv
    specs = json.loads((BASE / "specs_cecotec.json").read_text(encoding="utf-8"))
    src = (ROOT / "data.js").read_text(encoding="utf-8")
    m = re.search(r"ENRICHED\s*=\s*\[(.*?)\];", src, re.S)
    body_q = re.sub(r'([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', m.group(1))
    body_q = re.sub(r",\s*$", "", body_q.strip())
    fichas = json.loads("[" + body_q + "]")
    by_id = {f["id"]: f for f in fichas}
    changed, filled, skipped = 0, 0, 0
    for key, ids in MAP.items():
        if key not in specs:
            continue
        parsed = parse(specs[key]["text"])
        print(f"  {key}: " + ", ".join(f"{k}={v}" for k, v in parsed.items()))
        for fid in ids:
            fo = by_id.get(fid)
            if not fo:
                skipped += 1
                print(f"  !! sin ficha {fid}")
                continue
            for k, v in parsed.items():
                if fo.get(k) != v:
                    fo[k] = v; filled += 1
            img = IMAGES.get(key)
            if img and (ROOT / img).exists() and fo.get("img") != img:
                fo["img"] = img; filled += 1
            changed += 1
    print(f"tocadas {changed}, cambios {filled}, sin ficha {skipped}")
    if apply:
        block = ",\n".join(json.dumps(x, ensure_ascii=False) for x in fichas)
        span = m.span(1)
        (ROOT / "data.js").write_text(src[:span[0]] + "\n" + block + "\n" + src[span[1]:], encoding="utf-8")
        print("data.js actualizado")


if __name__ == "__main__":
    main()
