"""Item 238 (bucle 0.8): salario mínimo, frontera norte y efectos de la ENIGH 2024 para calibrar a los Mins.

Escribe en datos/mexico/tablas/:
  zlfn_poblacion_por_lugar.csv      parte de los adultos de cada lugar que vive en la Zona Libre de la Frontera Norte
                                    (Censo 2020 ITER; municipios del DOF del 9-dic-2025, primer resolutivo)
  enigh2024_efectos_mins.csv        mediana del ingreso individual mensual por ocupación y escolaridad (perceptores 18+),
                                    horas totales de trabajo por ocupación, y parte de ocupados con ingreso laboral <= 1 y 1-2 SM de 2024
Usa la misma caché que enigh2024.py y censo2020_iter.py (MX_CACHE o %TEMP%/mx-datos); si no están, los baja.
Uso: python datos/mexico/scripts/salario_cola.py
"""
import os, sys, tempfile, unicodedata
from pathlib import Path
import numpy as np
import pandas as pd
sys.path.insert(0, str(Path(__file__).parent))
import enigh2024 as E
import censo2020_iter as C

SAL = Path(__file__).resolve().parents[1] / "tablas"
SM2024 = {"general": 248.93, "zlfn": 374.89}  # DOF 15-dic-2023, vigentes en 2024 (pesos diarios)
DIAS = 30.4
ZLFN = {"02": ["Ensenada", "Playas de Rosarito", "Mexicali", "Tecate", "Tijuana", "San Quintín", "San Felipe"],
        "26": ["San Luis Río Colorado", "Puerto Peñasco", "General Plutarco Elías Calles", "Caborca", "Altar", "Sáric", "Nogales", "Santa Cruz", "Cananea", "Naco", "Agua Prieta"],
        "08": ["Janos", "Ascensión", "Juárez", "Práxedis G. Guerrero", "Guadalupe", "Coyame del Sotol", "Ojinaga", "Manuel Benavides"],
        "05": ["Ocampo", "Acuña", "Zaragoza", "Jiménez", "Piedras Negras", "Nava", "Guerrero", "Hidalgo"],
        "19": ["Anáhuac"],
        "28": ["Nuevo Laredo", "Guerrero", "Mier", "Miguel Alemán", "Camargo", "Gustavo Díaz Ordaz", "Reynosa", "Río Bravo", "Valle Hermoso", "Matamoros"]}
norm = lambda s: unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower().strip()


def wmed(x, w):
    o = np.argsort(x); x, w = np.asarray(x)[o], np.asarray(w)[o]; c = np.cumsum(w) / w.sum()
    return float(x[np.searchsorted(c, 0.5)])


def zlfn():
    _, csv = C.bajar()
    df = pd.read_csv(csv, dtype=str, encoding="utf-8")
    mun = df[(df.LOC == "0000") & (df.MUN != "000") & (df.ENTIDAD != "00")]
    claves = set()
    for ent, nombres in ZLFN.items():
        m = mun[mun.ENTIDAD == ent]
        for n in nombres:
            k = m[m.NOM_MUN.map(norm) == norm(n)]
            if len(k) == 1: claves.add((ent, k.MUN.iloc[0]))
            else: print("sin municipio en el Censo 2020 (creado después):", ent, n)
    # El DOF lista 45 municipios; San Felipe (BC) se creó después del Censo 2020 y su territorio estaba en Ensenada,
    # que sí está en la lista, así que la población queda contada. Se esperan 44 claves.
    assert len(claves) == 44, len(claves)
    loc = df[df.TAMLOC != "*"].copy(); loc["tam"] = loc.TAMLOC.astype(int); loc["lugar"] = loc.apply(C.lugar, axis=1)
    for c in ("POBTOT", "P_18YMAS"): loc[c] = pd.to_numeric(loc[c], errors="coerce")
    loc["zlfn"] = [(e, m) in claves for e, m in zip(loc.ENTIDAD, loc.MUN)]
    ok = loc[loc.P_18YMAS.notna()]
    g = ok.groupby(["lugar", "zlfn"]).P_18YMAS.sum().unstack(fill_value=0)
    t = pd.DataFrame({"adultos_zlfn": g[True], "adultos": g.sum(axis=1)}); t["pct_zlfn"] = (100 * t.adultos_zlfn / t.adultos).round(2)
    t.loc["nacional"] = [t.adultos_zlfn.sum(), t.adultos.sum(), round(100 * t.adultos_zlfn.sum() / t.adultos.sum(), 2)]
    t.to_csv(SAL / "zlfn_poblacion_por_lugar.csv", encoding="utf-8")
    print(t)


def efectos():
    E.bajar()
    num = lambda s: pd.to_numeric(s, errors="coerce")
    ch = E.leer("concentradohogar", ["folioviv", "foliohog", "ubica_geo", "tam_loc", "factor"])
    ch["factor"] = num(ch.factor); ent = ch.ubica_geo.str[:2]
    ch["lugar"] = np.where(ent == "09", "cdmx", ch.tam_loc.map({"1": "ciudad_grande", "2": "ciudad_chica", "3": "ciudad_chica", "4": "rural"}))
    mun = ch.ubica_geo.str[:5]
    zl = set()
    _, csv = C.bajar(); df = pd.read_csv(csv, dtype=str, encoding="utf-8", usecols=["ENTIDAD", "MUN", "LOC", "NOM_MUN"])
    mm = df[(df.LOC == "0000") & (df.MUN != "000")]
    for e, ns in ZLFN.items():
        for n in ns:
            k = mm[(mm.ENTIDAD == e) & (mm.NOM_MUN.map(norm) == norm(n))]
            if len(k) == 1: zl.add(e + k.MUN.iloc[0])
    ch["zlfn"] = mun.isin(zl)
    pcols = ["folioviv", "foliohog", "numren", "parentesco", "sexo", "edad", "nivelaprob", "gradoaprob", "antec_esc", "trabajo_mp", "act_pnea1", "inscr_1",
             "hor_1", "min_1", "hor_4", "min_4", "hor_6", "min_6"]
    po = E.leer("poblacion", pcols); po = po[~po.parentesco.str[:1].isin(["4", "7"])]; po["edad"] = num(po.edad)
    po = po.merge(ch[["folioviv", "foliohog", "lugar", "factor", "zlfn"]], on=["folioviv", "foliohog"])
    tr = E.leer("trabajos", ["folioviv", "foliohog", "numren", "id_trabajo", "subor", "indep", "personal"]); tr = tr[tr.id_trabajo == "1"].drop(columns="id_trabajo")
    ad = po[po.edad >= 18].merge(tr, on=["folioviv", "foliohog", "numren"], how="left")
    def ocup(r):
        if r.trabajo_mp == "1":
            if r.subor == "1": return "empleo"
            if r.personal == "1": return "patron"
            if r.indep == "1": return "independiente"
            return "sin_pago"
        return {"1": "sin_empleo", "2": "retiro", "3": "hogar", "4": "estudia", "5": "limitacion"}.get(r.act_pnea1, "otra")
    ad["ocupacion"] = ad.apply(ocup, axis=1)
    def nivel(r):
        n = r.nivelaprob; g = num(pd.Series([r.gradoaprob])).iloc[0]
        if n in ("00", "01") or pd.isna(n): return "sin_escolaridad"
        if n == "02": return "primaria_incompleta" if g < 6 else "primaria"
        if n == "03": return "secundaria"
        if n == "04": return "media_superior"
        if n in ("05", "06"): return {"1": "primaria", "2": "secundaria", "3": "media_superior"}.get(r.antec_esc, "superior")
        if n == "07": return "superior"
        return "posgrado"
    ad["escolaridad"] = ad.apply(nivel, axis=1)
    for k in ("1", "4", "6"): ad[f"h{k}"] = num(ad[f"hor_{k}"]).fillna(0) + num(ad[f"min_{k}"]).fillna(0) / 60
    ad["h_total"] = ad.h1 + ad.h4 + ad.h6
    ig = E.leer("ingresos", ["folioviv", "foliohog", "numren", "clave", "ing_tri"]); ig["ing_tri"] = num(ig.ing_tri)
    corr = ig[~ig.clave.isin([f"P{n:03d}" for n in range(51, 67)])]
    lab = ig[ig.clave.isin([f"P{n:03d}" for n in range(1, 22)])]  # P001-P021: ingresos por trabajo (subordinado e independiente)
    pi = corr.groupby(["folioviv", "foliohog", "numren"]).ing_tri.sum().rename("ing").reset_index()
    pl = lab.groupby(["folioviv", "foliohog", "numren"]).ing_tri.sum().rename("ing_lab").reset_index()
    ad = ad.merge(pi, on=["folioviv", "foliohog", "numren"], how="left").merge(pl, on=["folioviv", "foliohog", "numren"], how="left")
    ad["ing_mes"] = ad.ing.fillna(0) / 3; ad["lab_mes"] = ad.ing_lab.fillna(0) / 3
    filas = []
    for oc in ["empleo", "independiente", "patron", "estudia", "hogar", "sin_empleo", "retiro", "limitacion"]:
        e = ad[ad.ocupacion == oc]; p = e[e.ing_mes > 0]
        filas.append({"grupo": "ocupacion", "valor": oc, "n_muestra": len(e), "mediana_ingreso_perceptores": round(wmed(p.ing_mes.values, p.factor.values)),
                      "pct_con_ingreso": round(100 * p.factor.sum() / e.factor.sum(), 1), "horas_total_semana": round((e.h_total * e.factor).sum() / e.factor.sum(), 1),
                      "horas_trabajo_pagado": round((e.h1 * e.factor).sum() / e.factor.sum(), 1)})
    for es in ["sin_escolaridad", "primaria_incompleta", "primaria", "secundaria", "media_superior", "superior", "posgrado"]:
        e = ad[ad.escolaridad == es]; p = e[e.ing_mes > 0]
        filas.append({"grupo": "escolaridad", "valor": es, "n_muestra": len(e), "mediana_ingreso_perceptores": round(wmed(p.ing_mes.values, p.factor.values)), "pct_con_ingreso": round(100 * p.factor.sum() / e.factor.sum(), 1)})
    # Doble jornada: mujeres con empleo frente a todos los que tienen empleo (horas totales)
    em = ad[ad.ocupacion == "empleo"]; mj = em[em.sexo == "2"]
    filas.append({"grupo": "uso_tiempo", "valor": "mujer_empleo", "n_muestra": len(mj), "horas_total_semana": round((mj.h_total * mj.factor).sum() / mj.factor.sum(), 1)})
    # Ocupados (trabajo_mp = 1) por salarios mínimos de 2024 según su ingreso laboral mensual (ENIGH; la ENOE es la referencia oficial)
    oc = ad[ad.trabajo_mp == "1"].copy(); oc["sm"] = np.where(oc.zlfn, SM2024["zlfn"], SM2024["general"]) * DIAS
    for lg in E.TODOS:
        e = oc if lg == "nacional" else oc[oc.lugar == lg]; w = e.factor
        filas.append({"grupo": "sm_ocupados", "valor": lg, "n_muestra": len(e), "pct_sin_ingreso": round(100 * w[e.lab_mes <= 0].sum() / w.sum(), 1),
                      "pct_hasta_1sm": round(100 * w[(e.lab_mes > 0) & (e.lab_mes <= e.sm)].sum() / w.sum(), 1), "pct_1a2sm": round(100 * w[(e.lab_mes > e.sm) & (e.lab_mes <= 2 * e.sm)].sum() / w.sum(), 1),
                      "pct_formal_hasta_1sm": round(100 * w[(e.inscr_1 == "1") & (e.lab_mes > 0) & (e.lab_mes <= e.sm)].sum() / w[e.inscr_1 == "1"].sum(), 1)})
    t = pd.DataFrame(filas); t.to_csv(SAL / "enigh2024_efectos_mins.csv", index=False, encoding="utf-8")
    print(t.to_string())


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    zlfn(); efectos()
