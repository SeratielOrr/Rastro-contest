"""Mins 1.0 (item 242): oficios, posición, sector e ingresos por oficio con la ENOE 3T-2026 (microdatos, INEGI).

Escribe en datos/mexico/tablas/ (solo agregados ponderados con fac_tri, con n_muestra; nunca registros):
  sinco2019_catalogo.csv              claves y nombres SINCO 2019 (división, grupo principal, subgrupo, grupo unitario), del PDF del INEGI
  enoe2026t3_oficio_posicion.csv      ocupados por subgrupo SINCO (3 dígitos) × posición en la ocupación, con ingreso mensual p10..p99,
                                      parte sin pago, informal, horas, sector más común
  enoe2026t3_oficio_lugar.csv         ocupados por subgrupo × posición × lugar (cdmx, ciudad_grande, ciudad_chica, rural) y tramo de escolaridad
  enoe2026t3_sector_posicion.csv      ocupados por sector SCIAN (20) × posición, con ingreso mediano
  enoe2026t3_oficio_sector.csv        reparto de cada subgrupo entre sectores SCIAN
  enoe2026t3_ingreso_posicion_percentiles.csv  percentiles 1..99 del ingreso por posición
  enoe2026t3_oficio_escolaridad.csv   ocupados por subgrupo × posición × tramo de escolaridad
  enoe2026t3_posicion_lugar.csv       posición en la ocupación y desocupación por lugar y tramo de edad (población 18+)
Caché: MX_CACHE (por defecto %TEMP%/mx-datos)/mins10. Uso: python datos/mexico/scripts/enoe2026_oficios.py
"""
import os, re, sys, tempfile, hashlib, zipfile, subprocess
from pathlib import Path
import numpy as np
import pandas as pd

CACHE = Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos")) / "mins10"
SAL = Path(__file__).resolve().parents[1] / "tablas"
URL = "https://www.inegi.org.mx/contenidos/programas/enoe/15ymas/microdatos/enoe_2026_trim3_csv.zip"
URL_SINCO = "https://www.inegi.org.mx/contenidos/inegi/spc/doc/bibliografia/SINCO_2019.pdf"
LUG = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]
POS = {1: "asalariado", 2: "empleador", 3: "por_su_cuenta", 4: "sin_pago"}
SECT = ["Agricultura, ganadería, forestal, pesca y caza", "Minería", "Electricidad, agua y gas", "Construcción", "Industrias manufactureras",
        "Comercio al por mayor", "Comercio al por menor", "Transportes, correos y almacenamiento", "Información en medios masivos", "Servicios financieros y de seguros",
        "Servicios inmobiliarios y de alquiler", "Servicios profesionales, científicos y técnicos", "Corporativos", "Servicios de apoyo a los negocios y desechos",
        "Servicios educativos", "Servicios de salud y asistencia social", "Esparcimiento, cultura y deporte", "Hospedaje y preparación de alimentos",
        "Otros servicios (excepto gobierno)", "Actividades gubernamentales", "No especificado"]

def bajar(url, nombre):
    CACHE.mkdir(parents=True, exist_ok=True)
    p = CACHE / nombre
    if not p.exists():
        subprocess.run(["curl", "-sSL", "-A", "Mozilla/5.0", "-o", str(p), url], check=True)
    return p

def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""): h.update(b)
    return h.hexdigest()

def wq(x, w, qs):
    x, w = np.asarray(x, float), np.asarray(w, float)
    if len(x) == 0: return [np.nan] * len(qs)
    o = np.argsort(x); x, w = x[o], w[o]; c = np.cumsum(w) / w.sum()
    return [float(x[min(len(x) - 1, np.searchsorted(c, q))]) for q in qs]

def catalogo():
    import pypdf
    pdf = bajar(URL_SINCO, "SINCO_2019.pdf")
    r = pypdf.PdfReader(str(pdf))
    # Versión abreviada: páginas 27 a 58 del libro (índice). Se buscan líneas "<clave> <nombre>".
    txt = "\n".join((r.pages[i].extract_text() or "") for i in range(30, 75))
    filas = {}
    for linea in txt.split("\n"):
        m = re.match(r"^\s*(\d{1,4})\s+([A-ZÁÉÍÓÚÑ][^\d]{3,})$", linea.strip())
        if m:
            k, n = m.group(1), re.sub(r"\s+", " ", m.group(2)).strip()
            if k not in filas: filas[k] = n
    cat = pd.DataFrame([(k, len(k), n) for k, n in filas.items()], columns=["clave", "nivel", "nombre"])
    cat["nivel"] = cat.nivel.map({1: "division", 2: "grupo_principal", 3: "subgrupo", 4: "grupo_unitario"})
    return cat.sort_values("clave"), pdf

def main():
    z = bajar(URL, "enoe_2026_trim3_csv.zip")
    d = CACHE / "enoe_2026_trim3_csv"
    if not (d / "ENOE_SDEMT326.csv").exists():
        zipfile.ZipFile(z).extractall(d)
    llave = ["tipo", "mes_cal", "cd_a", "cve_ent", "con", "v_sel", "n_hog", "h_mud", "n_ren"]
    sd = pd.read_csv(d / "ENOE_SDEMT326.csv", dtype=str, encoding="latin-1",
                     usecols=llave + ["r_def", "c_res", "eda", "sex", "t_loc_tri", "fac_tri", "clase1", "clase2", "pos_ocu", "scian", "ingocup", "ing7c", "emp_ppal", "hrsocup", "anios_esc", "salario"])
    c1 = pd.read_csv(d / "ENOE_COE1T326.csv", dtype=str, encoding="latin-1", usecols=llave + ["p3", "p4a"])
    sd = sd[(sd.r_def.str.strip() == "00") | (sd.r_def.str.strip() == "0")]
    sd = sd[sd.c_res.str.strip().isin(["1", "3"])]
    for c in ["eda", "fac_tri", "clase1", "clase2", "pos_ocu", "scian", "ingocup", "ing7c", "emp_ppal", "hrsocup", "anios_esc", "t_loc_tri", "salario"]:
        sd[c] = pd.to_numeric(sd[c].str.strip(), errors="coerce")
    sd = sd[(sd.eda >= 15) & (sd.eda <= 98)]
    tot15 = sd.fac_tri.sum()
    ocup = sd[sd.clase2 == 1]
    print("población 15+:", round(tot15 / 1e6, 2), "M; ocupados:", round(ocup.fac_tri.sum() / 1e6, 2), "M")
    # Comprobación contra el boletín: ocupados 3T-2026 alrededor de 60 M; se detiene si no cuadra.
    assert 55e6 < ocup.fac_tri.sum() < 66e6, ocup.fac_tri.sum()
    for c in llave: sd[c] = sd[c].str.strip(); c1[c] = c1[c].str.strip()
    m = sd.merge(c1, on=llave, how="left", validate="one_to_one")
    m["lugar"] = np.where(m.t_loc_tri == 1, np.where(m.cve_ent.str.zfill(2) == "09", "cdmx", "ciudad_grande"), np.where(m.t_loc_tri.isin([2, 3]), "ciudad_chica", "rural"))
    m["esc"] = pd.cut(m.anios_esc, [-1, 6, 9, 12, 16, 99], labels=["primaria_o_menos", "secundaria", "media_superior", "superior", "posgrado"]).astype(str)
    oc = m[(m.clase2 == 1) & m.pos_ocu.isin([1, 2, 3, 4])].copy()
    oc["sinco"] = oc.p3.str.strip().str.zfill(4)
    oc = oc[oc.sinco.str.match(r"^\d{4}$") & (oc.sinco != "0000")]
    oc["sub"] = oc.sinco.str[:3]; oc["div"] = oc.sinco.str[0]
    oc["pos"] = oc.pos_ocu.map(POS)
    oc["con_ing"] = (oc.ingocup > 0)
    print("ocupados con clave SINCO:", round(oc.fac_tri.sum() / 1e6, 2), "M")
    cat, pdf = catalogo()
    SAL.mkdir(exist_ok=True)
    cat.to_csv(SAL / "sinco2019_catalogo.csv", index=False)
    nom = dict(zip(cat.clave, cat.nombre))
    filas = []
    for (sub, pos), g in oc.groupby(["sub", "pos"]):
        gi = g[g.con_ing]
        q = wq(gi.ingocup, gi.fac_tri, [.1, .25, .5, .75, .9, .99])
        sec = g.groupby("scian").fac_tri.sum().sort_values(ascending=False)
        filas.append({"subgrupo": sub, "nombre": nom.get(sub, ""), "division": sub[0], "posicion": pos, "n_muestra": len(g), "ocupados": round(g.fac_tri.sum()),
                      "n_con_ingreso": len(gi), "ing_p10": q[0], "ing_p25": q[1], "ing_mediana": q[2], "ing_p75": q[3], "ing_p90": q[4], "ing_p99": q[5],
                      "pct_sin_ingreso": round(100 * g[g.ing7c == 6].fac_tri.sum() / g.fac_tri.sum(), 1),
                      "pct_informal": round(100 * g[g.emp_ppal == 1].fac_tri.sum() / g.fac_tri.sum(), 1),
                      "horas_mediana": wq(g.hrsocup.fillna(0), g.fac_tri, [.5])[0],
                      "sector_principal": int(sec.index[0]) if len(sec) else None, "poco_dato": len(g) < 30})
    t = pd.DataFrame(filas)
    t.to_csv(SAL / "enoe2026t3_oficio_posicion.csv", index=False)
    lug = oc.groupby(["sub", "pos", "lugar", "esc"]).agg(n_muestra=("fac_tri", "size"), ocupados=("fac_tri", "sum")).reset_index()
    lug["ocupados"] = lug.ocupados.round()
    lug.to_csv(SAL / "enoe2026t3_oficio_lugar.csv", index=False)
    fs = []
    for (s, pos), g in oc.groupby(["scian", "pos"]):
        gi = g[g.con_ing]
        fs.append({"scian": int(s), "sector": SECT[int(s) - 1] if 1 <= s <= 21 else "", "posicion": pos, "n_muestra": len(g), "ocupados": round(g.fac_tri.sum()),
                   "ing_mediana": wq(gi.ingocup, gi.fac_tri, [.5])[0], "ing_p90": wq(gi.ingocup, gi.fac_tri, [.9])[0]})
    pd.DataFrame(fs).to_csv(SAL / "enoe2026t3_sector_posicion.csv", index=False)
    os_ = oc.groupby(["sub", "scian"]).agg(n_muestra=("fac_tri", "size"), ocupados=("fac_tri", "sum")).reset_index()
    os_["ocupados"] = os_.ocupados.round()
    os_.to_csv(SAL / "enoe2026t3_oficio_sector.csv", index=False)
    a = m[m.eda >= 18].copy()
    a["tramo"] = pd.cut(a.eda, [17, 24, 59, 66, 120], labels=["18-24", "25-59", "60-66", "67+"]).astype(str)
    a["estado_lab"] = np.where(a.clase2 == 1, a.pos_ocu.map(POS).fillna("ocupado_ne"), np.where(a.clase2 == 2, "desocupado", "no_activo"))
    pl = a.groupby(["lugar", "tramo", "estado_lab"]).agg(n_muestra=("fac_tri", "size"), personas=("fac_tri", "sum")).reset_index()
    pl["pct"] = (100 * pl.personas / pl.groupby(["lugar", "tramo"]).personas.transform("sum")).round(2)
    pl["personas"] = pl.personas.round()
    pl.to_csv(SAL / "enoe2026t3_posicion_lugar.csv", index=False)
    # Percentiles 1..99 del ingreso mensual por posición (ocupados con ingreso > 0): para el ingreso equivalente de cada Min.
    qs = [i / 100 for i in range(1, 100)]
    cu = pd.DataFrame({pos: wq(g[g.con_ing].ingocup, g[g.con_ing].fac_tri, qs) for pos, g in oc.groupby("pos") if pos != "sin_pago"}, index=range(1, 100))
    cu.index.name = "percentil"; cu.to_csv(SAL / "enoe2026t3_ingreso_posicion_percentiles.csv")
    # Escolaridad de los ocupados por subgrupo × posición (para el prior del oficio)
    es = oc.groupby(["sub", "pos", "esc"]).agg(n_muestra=("fac_tri", "size"), ocupados=("fac_tri", "sum")).reset_index(); es["ocupados"] = es.ocupados.round()
    es.to_csv(SAL / "enoe2026t3_oficio_escolaridad.csv", index=False)
    # Comprobaciones contra el boletín de la ENOE 3T-2026 (posición nacional)
    nac = oc.groupby("pos").fac_tri.sum() / oc.fac_tri.sum() * 100
    print("posición (% de ocupados con SINCO):", nac.round(1).to_dict())
    print("subgrupos con dato:", t.subgrupo.nunique(), "· grupos unitarios en la muestra:", oc.sinco.nunique(), "· catálogo:", cat.nivel.value_counts().to_dict())
    with open(SAL / "enoe2026t3_origen.txt", "w", encoding="utf-8") as f:
        f.write(f"ENOE 3T-2026 microdatos: {URL}\nsha256 zip: {sha(z)}\nSINCO 2019: {URL_SINCO}\nsha256 pdf: {sha(pdf)}\n")
        f.write(f"población 15+ {tot15:.0f}; ocupados {ocup.fac_tri.sum():.0f}; ocupados con SINCO {oc.fac_tri.sum():.0f}\n")
        f.write("posición %: " + str(nac.round(2).to_dict()) + "\n")

if __name__ == "__main__":
    main()
