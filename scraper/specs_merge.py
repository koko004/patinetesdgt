#!/usr/bin/env python3
"""Fusiona specs_xiaomi.json en data.js (datos oficiales de mi.com).

Sobrescribe los campos extraidos del texto oficial (no solo los nulos) para
corregir valores antiguos o aproximados. Tambien completa volt/velReal.

Uso: python3 specs_merge.py --dry-run | --apply
"""
import json, re, sys
from pathlib import Path

BASE = Path(__file__).parent
ROOT = BASE.parent

# modelo mi.com -> ids de ficha (sin duplicar generaciones)
MAP = {
    "scooter-4": ["xiaomi-xiaomi-electric-scooter-4-eu-b1010-b1031"],
    "scooter-4-ultra": ["xiaomi-xiaomi-electric-scooter-4-ultra-eu-b1011-b1033"],
    "scooter-4-lite-2nd": ["xiaomi-4-lite-2"],
    "scooter-4-pro-2nd": ["xiaomi-4-pro-2"],
    "scooter-5": ["xiaomi-xiaomi-electric-scooter-5-es-b1079"],
    "scooter-5-max": ["xiaomi-xiaomi-electric-scooter-5-max-es-b1080"],
    "scooter-5-plus": ["xiaomi-xiaomi-electric-scooter-5-plus-es-b1117"],
    "scooter-6-lite": ["xiaomi-xiaomi-electric-scooter-6-lite-gl-b1134"],
    "scooter-6": ["xiaomi-xiaomi-electric-scooter-6-gl-b1133"],
    "scooter-6-pro": ["xiaomi-xiaomi-electric-scooter-6-pro-b1131"],
    "scooter-6-max": ["xiaomi-xiaomi-electric-scooter-6-max-gl-c1014"],
    "scooter-elite": ["xiaomi-xiaomi-electric-scooter-elite-es-b1092"],
}

# ficheros webp ya optimizados en img/
IMAGES = {
    "scooter-4": "img/xiaomi-scooter-4.webp",
    "scooter-4-ultra": "img/xiaomi-scooter-4-ultra.webp",
    "scooter-5": "img/xiaomi-scooter-5.webp",
    "scooter-5-max": "img/xiaomi-scooter-5-max.webp",
    "scooter-5-plus": "img/xiaomi-scooter-5-plus.webp",
    "scooter-6-lite": "img/xiaomi-scooter-6-lite.webp",
    "scooter-6": "img/xiaomi-scooter-6.webp",
    "scooter-6-pro": "img/xiaomi-scooter-6-pro.webp",
    "scooter-6-max": "img/xiaomi-scooter-6-max.webp",
    "scooter-elite": "img/xiaomi-scooter-elite.webp",
}

# si el texto solo da Wh (sin Ah), tension nominal conocida del modelo
VOLT_IF_NO_AH = {"scooter-4-lite-2nd": 36}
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

    def after(pat):
        rgx = re.compile(pat, re.I)
        for i, l in enumerate(lines[:-1]):
            if rgx.search(l):
                return lines[i + 1].strip()
        return None

    def first_num(s):
        m = re.search(r"\d+(?:[.,]\d+)?", s or "")
        return num(m.group(0)) if m else None

    f = {}
    v = after(r"^Potencia nominal(?: del motor)?$")
    if v:
        n = first_num(v)
        if n and 100 <= n <= 5000:
            f["potNom"] = int(n)
    v = after(r"^Potencia m[áa]x\.?(?: del motor)?$")
    if v:
        n = first_num(v)
        if n and 100 <= n <= 12000:
            f["potMax"] = int(n)
    v = after(r"^(?:Autonomía m[áa]x\.?|Autonomía del patinete|Autonomía general|Autonomía|Duración de la bater[íi]a)$")
    if v:
        n = first_num(v)
        if n and 5 <= n <= 200:
            f["autonomia"] = n
    v = after(r"^Peso del producto$")
    if v:
        n = first_num(v)
        if n and 5 <= n <= 80:
            f["peso"] = n
    v = after(r"^Carga m[áa]x\.?$")
    if v:
        n = first_num(v)
        if n and 50 <= n <= 200:
            f["carga"] = int(n)
    v = after(r"^Ruedas$") or after(r"^Neum[áa]ticos$")
    if v:
        m = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:\"|”|pulgadas)", v)
        if m:
            f["rueda"] = num(m.group(1))
    v = after(r"^(?:Frenado|Frenos)$")
    if v and len(v) > 2:
        f["frenos"] = v[:120]
    v = after(r"^(?:Absorción de impactos|Suspensión)$")
    f["susp"] = v[:120] if v and len(v) > 2 else "Sin suspensión"
    v = after(r"^(?:Clasificación IP|Grado de protecci[óo]n IP)$")
    if not v:
        m = re.search(r"\b(IPX?\d{1,2})\b", text)
        v = m.group(1) if m else None
    m = re.search(r"\b(IPX?\d{1,2})\b", v or "")
    if m:
        f["ipx"] = m.group(1)
    v = after(r"^Tiempo de carga$")
    if v:
        m = re.search(r"([\d.,]+)\s*(?:horas?|h)\b", v, re.I)
        if m:
            f["cargaH"] = num(m.group(1))

    # bateria: busca la linea con Wh y/o Ah/mAh
    for l in lines:
        if not re.search(r"(?:Wh|mAh|Ah)\b", l, re.I):
            continue
        if len(l) > 80:
            continue
        mwh = re.search(r"([\d.,\s]+?)\s*Wh\b", l, re.I)
        mah = re.search(r"([\d.,\s]+?)\s*mAh\b", l, re.I)
        mah_only = re.search(r"([\d.,\s]+?)\s*Ah\b", l, re.I)
        if mwh:
            f["batWh"] = num(mwh.group(1))
        if mah:
            f["batAh"] = round(num(mah.group(1)) / 1000, 2)
        elif mah_only and not mah:
            f["batAh"] = num(mah_only.group(1))
        if "batWh" in f or "batAh" in f:
            break

    if "batWh" in f and "batAh" in f and f["batAh"]:
        f["volt"] = snap_volt(f["batWh"], f["batAh"])
    if "batAh" not in f and "batWh" in f:
        volt_guess = VOLT_IF_NO_AH.get("", 36)
        f["batAh"] = round(f["batWh"] / volt_guess, 2)
        f["volt"] = volt_guess
    f["velReal"] = 25
    return f


def main():
    apply = "--apply" in sys.argv
    specs = json.loads((BASE / "specs_xiaomi.json").read_text(encoding="utf-8"))
    src = (ROOT / "data.js").read_text(encoding="utf-8")
    m = re.search(r"ENRICHED\s*=\s*\[(.*?)\];", src, re.S)
    body_q = re.sub(r'([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', m.group(1))
    body_q = re.sub(r",\s*$", "", body_q.strip())
    fichas = json.loads("[" + body_q + "]")
    by_id = {f["id"]: f for f in fichas}

    changed, filled, skipped = 0, 0, 0
    for key, ids in MAP.items():
        parsed = parse(specs[key]["text"])
        if "batWh" in parsed and "batAh" not in parsed:
            # volt conocido para derivar Ah
            if key in VOLT_IF_NO_AH and "batWh" in parsed:
                parsed["batAh"] = round(parsed["batWh"] / VOLT_IF_NO_AH[key], 2)
                parsed["volt"] = VOLT_IF_NO_AH[key]
        print(f"  {key}: " + ", ".join(f"{k}={v}" for k, v in parsed.items()))
        for fid in ids:
            f = by_id.get(fid)
            if not f:
                skipped += 1
                print(f"  !! sin ficha {fid}")
                continue
            for k, v in parsed.items():
                if f.get(k) != v:
                    f[k] = v
                    filled += 1
            img = IMAGES.get(key)
            if img and (ROOT / img).exists():
                if f.get("img") != img:
                    f["img"] = img
                    filled += 1
            changed += 1
    print(f"tocadas {changed}, cambios {filled}, sin ficha {skipped}")
    if apply:
        block = ",\n".join(json.dumps(f, ensure_ascii=False) for f in fichas)
        span = m.span(1)
        (ROOT / "data.js").write_text(src[:span[0]] + "\n" + block + "\n" + src[span[1]:], encoding="utf-8")
        print("data.js actualizado")


if __name__ == "__main__":
    main()
