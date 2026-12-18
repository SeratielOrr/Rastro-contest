"""ENDUTIH 2024 (INEGI, datos abiertos): uso de internet, horas y redes sociales por tamaño de lugar.

Se descarga a una carpeta de caché fuera del repo (unos 70 MB en csv). En git quedan solo tablas ponderadas.
Lugares: cdmx (CVE_ENT 09); ciudad_grande (TLOC 1, 100,000+ hab.); ciudad_chica (TLOC 2 y 3); rural (TLOC 4).
Uso: python datos/mexico/scripts/endutih2024.py   (caché: MX_CACHE o %TEMP%/mx-datos)
"""
import hashlib, os, sys, tempfile, urllib.request, zipfile
from pathlib import Path
import numpy as np
import pandas as pd

URL = "https://www.inegi.org.mx/contenidos/programas/endutih/2024/datosabiertos/conjunto_de_datos_endutih_2024_csv.zip"
RAIZ = Path(__file__).resolve().parents[1]
SAL = RAIZ / "tablas"
CACHE = Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos"))
TODOS = ["cdmx", "ciudad_grande", "ciudad_chica", "rural", "nacional"]
REDES = {"P7_16_1": "facebook", "P7_16_2": "x", "P7_16_3": "instagram", "P7_16_4": "linkedin", "P7_16_5": "snapchat", "P7_16_6": "whatsapp",
         "P7_16_7": "youtube", "P7_16_8": "pinterest", "P7_16_9": "messenger", "P7_16_10": "tiktok"}


def bajar():
    CACHE.mkdir(parents=True, exist_ok=True)
    z = CACHE / "endutih24.zip"
    if not z.exists():
        req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req) as r, open(z, "wb") as f:
            f.write(r.read())
    d = CACHE / "endutih24"
    if not (d / "conjunto_de_datos").exists():
        zipfile.ZipFile(z).extractall(d)
    return z, d / "conjunto_de_datos"


def lugar(df):
    return np.where(df.CVE_ENT.astype(str).str.zfill(2) == "09", "cdmx",
                    df.TLOC.astype(str).map({"1": "ciudad_grande", "2": "ciudad_chica", "3": "ciudad_chica", "4": "rural"}))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    z, d = bajar()
    us = pd.read_csv(d / "tr_endutih_usuarios_anual_2024.csv", dtype=str, encoding="latin-1" if False else "utf-8", encoding_errors="replace")
    us["w"] = pd.to_numeric(us.FAC_PER)
    us["edad"] = pd.to_numeric(us.EDAD)
    us["lugar"] = lugar(us)
    us = us[us.edad.between(6, 97)]
    us["internet"] = us.P7_1 == "1"
    us["horas"] = pd.to_numeric(us.P7_4, errors="coerce")
    us["diario"] = us.P7_3 == "1"
    us["redes"] = us.P7_15 == "1"
    tramos = [(6, 17, "6-17"), (18, 24, "18-24"), (25, 34, "25-34"), (35, 44, "35-44"), (45, 54, "45-54"), (55, 64, "55-64"), (65, 97, "65+"), (18, 97, "18+")]
    filas = []
    for lg in TODOS:
        for a, b, t in tramos:
            for sx in ("ambos", "1", "2"):
                m = us.edad.between(a, b) & ((lg == "nacional") | (us.lugar == lg)) & ((sx == "ambos") | (us.SEXO == sx))
                e = us[m]; w = e.w
                if len(e) == 0:
                    continue
                u = e[e.internet]; wu = u.w
                hh = u[u.horas.between(1, 24)]
                r = {"lugar": lg, "edad": t, "sexo": {"ambos": "ambos", "1": "hombre", "2": "mujer"}[sx], "n_muestra": len(e),
                     "pct_usa_internet": 100 * wu.sum() / w.sum(),
                     "pct_usa_diario": 100 * e.w[e.diario].sum() / w.sum(),
                     "horas_dia_usuarios": (hh.horas * hh.w).sum() / hh.w.sum() if len(hh) else np.nan,
                     "pct_redes_sociales": 100 * e.w[e.redes].sum() / w.sum()}
                for c, nombre in REDES.items():
                    r[f"pct_{nombre}"] = 100 * e.w[e[c] == "1"].sum() / w.sum()
                filas.append(r)
    t = pd.DataFrame(filas).round(1)
    t.to_csv(SAL / "endutih2024_internet_redes_por_lugar_edad.csv", index=False, encoding="utf-8")
    # Por estrato socioeconómico de la vivienda (1 bajo ... 4 alto), adultos: prueba del supuesto «menos dinero → más redes»
    filas = []
    for lg in TODOS:
        for est in ("1", "2", "3", "4"):
            for a, b, tr in ((18, 29, "18-29"), (30, 59, "30-59"), (60, 97, "60+"), (18, 97, "18+")):
                e = us[us.edad.between(a, b) & (us.ESTRATO == est) & ((lg == "nacional") | (us.lugar == lg))]
                if len(e) == 0:
                    continue
                u = e[e.internet & e.horas.between(1, 24)]
                filas.append({"lugar": lg, "estrato": {"1": "1_bajo", "2": "2_medio_bajo", "3": "3_medio_alto", "4": "4_alto"}[est], "edad": tr, "n_muestra": len(e),
                              "pct_usa_internet": 100 * e.w[e.internet].sum() / e.w.sum(), "pct_redes_sociales": 100 * e.w[e.redes].sum() / e.w.sum(),
                              "horas_dia_usuarios": (u.horas * u.w).sum() / u.w.sum() if len(u) else np.nan,
                              "horas_dia_por_persona": (u.horas * u.w).sum() / e.w.sum()})
    pd.DataFrame(filas).round(2).to_csv(SAL / "endutih2024_internet_por_estrato.csv", index=False, encoding="utf-8")
    # comprobación contra el comunicado 57/25: 83.1 % de las personas de 6+ usó internet (incluye a quienes no eligió el cuestionario de usuario: se usa el de residentes)
    rs = pd.read_csv(d / "tr_endutih_residentes_anual_2024.csv", dtype=str, encoding="utf-8", encoding_errors="replace")
    rs["w"] = pd.to_numeric(rs.FAC_HOGAR); rs["edad"] = pd.to_numeric(rs.EDAD)
    rs = rs[rs.edad.between(6, 97)]
    pct_res = 100 * rs.w[rs.P3_9_2 == "1"].sum() / rs.w.sum()
    pct_us = 100 * us.w[us.internet].sum() / us.w.sum()
    sha = hashlib.sha256(z.read_bytes()).hexdigest()
    (SAL / "endutih2024_origen.txt").write_text(f"url={URL}\nsha256_zip={sha}\ncomprobacion: usuarios de internet 6+ (cuestionario de usuario elegido) {pct_us:.1f} %, (residentes) {pct_res:.1f} %; comunicado 57/25: 83.1 %\n", encoding="utf-8")
    print(t[(t.sexo == "ambos") & (t.edad.isin(["18+", "18-24", "65+"]))].to_string())
    print(pct_us, pct_res)


if __name__ == "__main__":
    main()
