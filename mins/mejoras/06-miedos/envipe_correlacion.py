"""P1 · 06 · ENVIPE 2026: correlación entre hábitos por miedo (persona × persona), ponderada con FAC_ELE.
Mismas variables y mismo código de respuesta que datos/mexico/scripts/envipe_inseguridad.py (AP4_10_xx y AP4_10A_x: 1 = sí dejó, 2 = no).
Lee el microdato de la caché fuera del repo y escribe solo agregados aquí. Uso: python mins/mejoras/06-miedos/envipe_correlacion.py [carpeta]"""
import sys, os, hashlib, tempfile, json
from pathlib import Path
import numpy as np, pandas as pd
d = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos")) / "mins10" / "bd_envipe_2026_csv"
z = d.parent / "bd_envipe_2026_csv.zip"
sha = hashlib.sha256(z.read_bytes()).hexdigest() if z.exists() else None
HAB = {"AP4_10_01": "dejo_salir_noche", "AP4_10_06": "dejo_efectivo", "AP4_10_12": "dejo_tarjeta", "AP4_10_14": "dejo_centros_comerciales",
       "AP4_10A_1": "dejo_comprar_en_linea", "AP4_10A_2": "dejo_banca_electronica"}
v1 = pd.read_csv(d / "TPer_Vic1.csv", dtype=str, encoding="latin-1", low_memory=False); v1.columns = [c.upper() for c in v1.columns]
w = pd.to_numeric(v1.FAC_ELE, errors="coerce"); v1 = v1[w > 0].copy(); v1["w"] = pd.to_numeric(v1.FAC_ELE)
for c, n in HAB.items():
    x = pd.to_numeric(v1[c], errors="coerce"); v1[n] = np.where(x.isin([1, 2]), (x == 1).astype(float), np.nan)
ks = list(HAB.values())
def wcorr(a, b, w):
    ok = a.notna() & b.notna(); a, b, w = a[ok], b[ok], w[ok]
    ma, mb = np.average(a, weights=w), np.average(b, weights=w)
    c = np.average((a - ma) * (b - mb), weights=w); return float(c / np.sqrt(np.average((a - ma) ** 2, weights=w) * np.average((b - mb) ** 2, weights=w))), int(ok.sum())
out = {"fuente": "ENVIPE 2026 microdatos, TPer_Vic1.csv, FAC_ELE", "sha256_zip": sha, "prevalencia": {k: round(100 * float(np.average(v1[k].dropna(), weights=v1.w[v1[k].notna()])), 1) for k in ks}, "phi": {}}
for i, a in enumerate(ks):
    for b in ks[i + 1:]:
        r, n = wcorr(v1[a], v1[b], v1.w); out["phi"][a + "|" + b] = {"phi": round(r, 3), "n": n}
Path(__file__).with_name("envipe2026_correlacion_habitos.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(json.dumps(out, ensure_ascii=False))