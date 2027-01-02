#!/usr/bin/env python3
"""Vigila el listado oficial de certificados VMP de la DGT.

Comprueba periodicamente si la pagina de la DGT vuelve a estar operativa,
detecta si la tabla oficial ha cambiado respecto a ``DGT_LIST`` en ``data.js``
y guarda una copia (HTML + JSON + diff) cuando hay cambios.

Uso:
  python3 scraper/dgt_watch.py                 # vigila en bucle (900 s)
  python3 scraper/dgt_watch.py --interval 300  # bucle cada 5 min
  python3 scraper/dgt_watch.py --once          # una sola comprobacion
  python3 scraper/dgt_watch.py --once --apply  # actualiza DGT_LIST si cambio
  python3 scraper/dgt_watch.py --status        # muestra el ultimo estado

El vigilante no falla cuando la DGT esta caida o en mantenimiento: lo deja
registrado en el fichero de estado y sigue esperando. Si se ejecuta con
``--apply`` y detecta altas/bajas, actualiza ``DGT_LIST`` en data.js; las
copias descargadas se guardan en ``scraper/dgt_snapshots/``.
"""
import argparse
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent
sys.path.insert(0, str(BASE))
import dgt_update  # noqa: E402

DEFAULT_OUT = BASE / "dgt_snapshots"
DEFAULT_STATE = BASE / "dgt_watch_state.json"
MIN_ROWS = 50
UA = dgt_update.UA


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def fetch_page(url: str, timeout: int = 30):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept-Language": "es-ES,es;q=0.9",
        "Cache-Control": "no-cache",
    })
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read()
        charset = resp.headers.get_content_charset() or "utf-8"
        return resp.status, resp.geturl(), raw.decode(charset, "replace")


def page_title(page: str) -> str:
    m = re.search(r"<title[^>]*>(.*?)</title>", page, re.S | re.I)
    if not m:
        return ""
    return re.sub(r"\s+", " ", m.group(1)).strip()[:160]


def norm_rows(rows):
    """Normaliza filas para comparar y calcular el hash estable."""
    out, seen = [], set()
    for r in rows:
        if not isinstance(r, (list, tuple)) or len(r) < 3:
            continue
        key = (str(r[0]).strip().upper(), str(r[1]).strip(), dgt_update.ncert(str(r[2])))
        if key in seen:
            continue
        seen.add(key)
        out.append(list(key))
    out.sort(key=lambda x: (x[0].lower(), x[1].lower(), x[2]))
    return out


def rows_hash(rows_norm) -> str:
    blob = json.dumps(rows_norm, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()


def load_state(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {}


def save_state(path: Path, state: dict):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def replace_dgt_list(src: str, live_rows):
    md = re.search(r"DGT_LIST\s*=\s*(\[.*?\]);", src, re.S)
    if not md:
        raise RuntimeError("No se encontro DGT_LIST en data.js")
    block = "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in live_rows) + "\n]"
    return src[:md.start(1)] + block + src[md.end(1):]


def save_snapshot(out_dir: Path, live_rows, page: str, diff_text: str, h: str):
    """Guarda HTML/JSON/diff si no existe ya un snapshot con el mismo hash."""
    out_dir.mkdir(parents=True, exist_ok=True)
    prefix = h[:12]
    existing = sorted(out_dir.glob(f"dgt_*_{prefix}.json"))
    if existing:
        return existing[-1], False
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    stem = f"dgt_{stamp}_{prefix}"
    html_path = out_dir / f"{stem}.html"
    json_path = out_dir / f"{stem}.json"
    diff_path = out_dir / f"{stamp}_{prefix}.diff.txt"
    html_path.write_text(page, encoding="utf-8")
    payload = {
        "fetched_at": now_iso(),
        "source": dgt_update.URL,
        "count": len(live_rows),
        "brands": len({str(r[0]).strip().upper() for r in live_rows}),
        "sha256": h,
        "rows": live_rows,
    }
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    diff_path.write_text(diff_text + "\n", encoding="utf-8")
    return json_path, True


def log(msg: str, log_path: Path | None = None):
    line = f"[{now_iso()}] {msg}"
    print(line, flush=True)
    if log_path:
        try:
            log_path.parent.mkdir(parents=True, exist_ok=True)
            with log_path.open("a", encoding="utf-8") as fh:
                fh.write(line + "\n")
        except OSError:
            pass


def check_once(args, state: dict) -> dict:
    state = dict(state)
    state.setdefault("checks", 0)
    state["checks"] += 1
    state["last_check"] = now_iso()
    log_path = Path(args.log) if args.log else None

    try:
        code, final_url, page = fetch_page(dgt_update.URL, timeout=args.timeout)
        title = page_title(page)
        live = dgt_update.parse(page)
        if len(live) < MIN_ROWS:
            reason = f"HTTP {code}; sin tabla VMP ({len(live)} filas); {title or final_url}"
            state.update({
                "status": "inactive",
                "active": False,
                "reason": reason,
                "http_status": code,
                "final_url": final_url,
            })
            log(f"DGT INACTIVA: {reason}", log_path)
            if args.strict:
                state["exit_code"] = 2
            return state

        live_norm = norm_rows(live)
        h = rows_hash(live_norm)
        src_path = ROOT / "data.js"
        src = src_path.read_text(encoding="utf-8")
        current = json.loads(re.search(r"DGT_LIST\s*=\s*(\[.*?\]);", src, re.S).group(1))
        cur_norm = norm_rows(current)
        old_keys = {(r[0], r[1], r[2]) for r in cur_norm}
        new_keys = {(r[0], r[1], r[2]) for r in live_norm}
        altas = sorted(new_keys - old_keys)
        bajas = sorted(old_keys - new_keys)
        changed = bool(altas or bajas)
        diff_lines = [f"Descargado: {now_iso()} | modelos: {len(live)} | marcas: {len({r[0] for r in live_norm})}",
                      f"Hash: {h}", f"ALTAS: {len(altas)}", f"BAJAS: {len(bajas)}"]
        diff_lines += [f"+ {m} | {mo} | {c}" for m, mo, c in altas]
        diff_lines += [f"- {m} | {mo} | {c}" for m, mo, c in bajas]
        diff_text = "\n".join(diff_lines)

        snapshot_path = None
        snapshot_new = False
        if changed:
            snapshot_path, snapshot_new = save_snapshot(Path(args.out), live, page, diff_text, h)

        applied = False
        if changed and args.apply:
            new_src = replace_dgt_list(src, live)
            tmp = src_path.with_suffix(".js.tmp")
            tmp.write_text(new_src, encoding="utf-8")
            os.replace(tmp, src_path)
            applied = True
            state["last_apply"] = now_iso()

        state.update({
            "status": "active",
            "active": True,
            "reason": "",
            "http_status": code,
            "final_url": final_url,
            "count": len(live),
            "brands": len({r[0] for r in live_norm}),
            "sha256": h,
            "last_active": now_iso(),
            "added": len(altas),
            "removed": len(bajas),
            "changed_vs_data_js": changed,
            "applied": applied,
        })
        if changed:
            state["last_change"] = now_iso()
            state["last_diff"] = diff_text
            if snapshot_path:
                state["last_snapshot"] = str(snapshot_path)
                if snapshot_new:
                    state["snapshot_saved_at"] = now_iso()
            log(f"DGT ACTIVA con CAMBIOS: {len(live)} modelos, +{len(altas)} / -{len(bajas)}"
                f"{' (data.js actualizado)' if applied else ''}", log_path)
            for line in altas[:20]:
                log("  + " + " | ".join(line), log_path)
            if len(altas) > 20:
                log(f"  ... y {len(altas) - 20} altas mas", log_path)
            for line in bajas[:20]:
                log("  - " + " | ".join(line), log_path)
            if len(bajas) > 20:
                log(f"  ... y {len(bajas) - 20} bajas mas", log_path)
            if snapshot_path:
                log(f"Snapshot: {snapshot_path}", log_path)
            if not applied:
                log("Usa --apply para actualizar DGT_LIST en data.js", log_path)
        else:
            state["last_change"] = state.get("last_change")
            state["last_snapshot"] = state.get("last_snapshot")
            log(f"DGT ACTIVA sin cambios: {len(live)} modelos, {len({r[0] for r in live_norm})} marcas", log_path)
        state["exit_code"] = 0
        return state
    except Exception as exc:  # red caida, timeout, HTTP 5xx, cambios de HTML...
        reason = f"{type(exc).__name__}: {exc}"
        state.update({
            "status": "inactive",
            "active": False,
            "reason": reason,
            "exit_code": 2 if args.strict else 0,
        })
        log(f"DGT INACTIVA / ERROR: {reason}", log_path)
        return state


def main():
    ap = argparse.ArgumentParser(description="Vigila y descarga cambios del listado VMP de la DGT")
    ap.add_argument("--once", action="store_true", help="Hacer una sola comprobacion y salir")
    ap.add_argument("--interval", type=int, default=900, help="Segundos entre comprobaciones en bucle (900)")
    ap.add_argument("--apply", action="store_true", help="Actualizar DGT_LIST en data.js cuando haya cambios")
    ap.add_argument("--out", default=str(DEFAULT_OUT), help="Directorio de snapshots")
    ap.add_argument("--state", default=str(DEFAULT_STATE), help="Fichero JSON de estado")
    ap.add_argument("--log", default="", help="Fichero de log opcional (ademas de stdout)")
    ap.add_argument("--timeout", type=int, default=30, help="Timeout de descarga en segundos")
    ap.add_argument("--strict", action="store_true", help="Salir con codigo 2 si la DGT esta inactiva")
    ap.add_argument("--status", action="store_true", help="Mostrar el ultimo estado guardado y salir")
    args = ap.parse_args()

    state_path = Path(args.state)
    if args.status:
        state = load_state(state_path)
        if not state:
            print("Sin estado guardado todavia.")
        else:
            print(json.dumps(state, ensure_ascii=False, indent=2))
        return 0

    if args.once:
        state = check_once(args, load_state(state_path))
        save_state(state_path, state)
        return int(state.get("exit_code", 0))

    log(f"Vigilando {dgt_update.URL} cada {args.interval}s (Ctrl+C para salir)")
    try:
        while True:
            state = check_once(args, load_state(state_path))
            save_state(state_path, state)
            time.sleep(max(1, args.interval))
    except KeyboardInterrupt:
        log("Vigilancia detenida por el usuario.")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
