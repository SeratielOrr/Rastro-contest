"""Roles de género y dinero en los hogares (ENIGH 2024, microdatos anónimos en la caché; en git solo tablas agregadas).

Preguntas:
  1. En las parejas, ¿quién trabaja por pago? (los dos, solo él, solo ella, ninguno) y cómo cambia con hijos, lugar y decil.
  2. Cuando los dos trabajan y hay menores de 12, ¿quién se queda en casa? (otro adulto sin empleo, trabajadora del hogar pagada, nadie)
  3. Horas pagadas y no pagadas de cada uno según el arreglo.
  4. Qué parte del ingreso propio de la pareja aporta ella.
  5. Empleo de mujeres y hombres en pareja según hijos menores de 6 (efecto de la maternidad, descriptivo, no causal).
  6. Hogares sin pareja con menores (jefas y jefes solos).
Usa las mismas definiciones de lugar que enigh2024.py. Uso: python datos/mexico/scripts/genero2024.py
"""
import os, sys, tempfile
from pathlib import Path
import numpy as np
import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
SAL = RAIZ / "tablas"
CACHE = Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos")) / "enigh24"
TODOS = ["cdmx", "ciudad_grande", "ciudad_chica", "rural", "nacional"]
num = lambda s: pd.to_numeric(s, errors="coerce")


def leer(t, cols):
    p = CACHE / f"enigh2024_ns_{t}_csv" / f"{t}.csv"
    if not p.exists():
        sys.exit("Falta la caché de la ENIGH 2024: corre antes datos/mexico/scripts/enigh2024.py")
    return pd.read_csv(p, dtype=str, usecols=cols, encoding="utf-8")


def wq(x, w, q=0.5):
    o = np.argsort(x); x, w = np.asarray(x)[o], np.asarray(w)[o]
    return float(x[np.searchsorted(np.cumsum(w) / w.sum(), q)])


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ch = leer("concentradohogar", ["folioviv", "foliohog", "ubica_geo", "tam_loc", "factor", "ing_cor", "tot_integ"])
    for c in ("factor", "ing_cor", "tot_integ"):
        ch[c] = num(ch[c])
    ch["lugar"] = np.where(ch.ubica_geo.str[:2] == "09", "cdmx", ch.tam_loc.map({"1": "ciudad_grande", "2": "ciudad_chica", "3": "ciudad_chica", "4": "rural"}))
    o = ch.sort_values("ing_cor"); cum = o.factor.cumsum() / o.factor.sum()
    ch.loc[o.index, "decil"] = np.minimum(10, np.floor(cum.values * 10 - 1e-9).astype(int) + 1)
    ch["grupo_decil"] = pd.cut(ch.decil, [0, 3, 7, 10], labels=["I-III", "IV-VII", "VIII-X"]).astype(str)
    ch["ing_mes"] = ch.ing_cor / 3
    hg = leer("hogares", ["folioviv", "foliohog", "num_trab_d"])
    ch = ch.merge(hg, on=["folioviv", "foliohog"], how="left")
    # Trabajo doméstico pagado: que vive en el hogar (num_trab_d) o de entrada por salida (gasto con claves 056211 y 056212,
    # «personas contratadas directamente o por empresa para trabajo doméstico»). Guardería: claves 133011-133014, 174112, 174115.
    gh = leer("gastoshogar", ["folioviv", "foliohog", "clave", "gasto_tri"])
    gh["gasto_tri"] = num(gh.gasto_tri).fillna(0)
    dom = gh[gh.clave.isin(["056211", "056212"])].groupby(["folioviv", "foliohog"]).gasto_tri.sum().rename("gasto_domestico_tri")
    gua = gh[gh.clave.isin(["133011", "133012", "133013", "133014", "174112", "174115"])].groupby(["folioviv", "foliohog"]).gasto_tri.sum().rename("gasto_guarderia_tri")
    ch = ch.merge(dom, on=["folioviv", "foliohog"], how="left").merge(gua, on=["folioviv", "foliohog"], how="left")
    ch["con_trab_dom"] = (num(ch.num_trab_d).fillna(0) > 0) | (ch.gasto_domestico_tri.fillna(0) > 0)
    ch["con_guarderia"] = ch.gasto_guarderia_tri.fillna(0) > 0

    po = leer("poblacion", ["folioviv", "foliohog", "numren", "parentesco", "sexo", "edad", "trabajo_mp", "act_pnea1",
                            "hor_1", "min_1", "hor_4", "min_4", "hor_6", "min_6"])
    po = po[~po.parentesco.str[:1].isin(["4", "7"])].copy()
    po["edad"] = num(po.edad)
    po["trabaja"] = po.trabajo_mp == "1"
    for k in ("1", "4", "6"):
        po[f"h{k}"] = num(po[f"hor_{k}"]).fillna(0) + num(po[f"min_{k}"]).fillna(0) / 60
    po["h_np"] = po.h4 + po.h6
    ig = leer("ingresos", ["folioviv", "foliohog", "numren", "clave", "ing_tri"])
    ig["ing_tri"] = num(ig.ing_tri)
    ig = ig[~ig.clave.isin([f"P{n:03d}" for n in range(51, 67)])]
    pi = ig.groupby(["folioviv", "foliohog", "numren"]).ing_tri.sum().rename("ing_propio").reset_index()
    po = po.merge(pi, on=["folioviv", "foliohog", "numren"], how="left")
    po["ing_propio"] = po.ing_propio.fillna(0) / 3
    k = ["folioviv", "foliohog"]

    # Composición del hogar
    g = po.groupby(k)
    comp = pd.DataFrame({
        "menores12": g.edad.apply(lambda e: int((e < 12).sum())),
        "menores6": g.edad.apply(lambda e: int((e < 6).sum())),
    }).reset_index()
    jefe = po[po.parentesco == "101"][k + ["numren", "sexo", "edad", "trabaja", "h1", "h_np", "ing_propio"]]
    cony = po[po.parentesco.isin(["201", "202", "203", "204", "205"])].drop_duplicates(k)[k + ["numren", "sexo", "edad", "trabaja", "h1", "h_np", "ing_propio"]]
    hh = ch.merge(comp, on=k).merge(jefe.add_suffix("_j").rename(columns={"folioviv_j": "folioviv", "foliohog_j": "foliohog"}), on=k, how="left") \
        .merge(cony.add_suffix("_c").rename(columns={"folioviv_c": "folioviv", "foliohog_c": "foliohog"}), on=k, how="left")
    pareja = hh[hh.sexo_c.notna() & (hh.sexo_j != hh.sexo_c)].copy()
    # ella y él
    ell = np.where(pareja.sexo_j == "2", "_j", "_c"); el = np.where(pareja.sexo_j == "2", "_c", "_j")
    for v in ("trabaja", "h1", "h_np", "ing_propio", "edad", "numren"):
        pareja[f"{v}_ella"] = np.where(ell == "_j", pareja[f"{v}_j"], pareja[f"{v}_c"])
        pareja[f"{v}_el"] = np.where(el == "_j", pareja[f"{v}_j"], pareja[f"{v}_c"])
    pareja["trabaja_ella"] = pareja.trabaja_ella.astype(bool); pareja["trabaja_el"] = pareja.trabaja_el.astype(bool)
    pareja["arreglo"] = np.select([pareja.trabaja_ella & pareja.trabaja_el, pareja.trabaja_el, pareja.trabaja_ella],
                                  ["los_dos", "solo_el", "solo_ella"], "ninguno")
    pareja["hijos"] = np.where(pareja.menores12 > 0, "con_menores_12", "sin_menores_12")
    pareja["aporte_ella"] = pareja.ing_propio_ella / (pareja.ing_propio_ella + pareja.ing_propio_el).replace(0, np.nan)
    pareja["joven"] = pareja.edad_ella < 60  # parejas en edad de trabajar (ella menor de 60)

    def por(df, lg):
        return df if lg == "nacional" else df[df.lugar == lg]

    # 1. Arreglos por lugar y presencia de menores (parejas con ella < 60)
    filas = []
    base = pareja[pareja.joven]
    for lg in TODOS:
        for hj in ("todos", "con_menores_12", "sin_menores_12"):
            d = por(base, lg)
            if hj != "todos":
                d = d[d.hijos == hj]
            W = d.factor.sum()
            for a in ("los_dos", "solo_el", "solo_ella", "ninguno"):
                e = d[d.arreglo == a]; w = e.factor
                if len(e) == 0:
                    continue
                filas.append({"lugar": lg, "hijos": hj, "arreglo": a, "n_muestra": len(e), "pct_parejas": 100 * w.sum() / W,
                              "ingreso_hogar_mediana_mes": wq(e.ing_mes, w), "pct_en_deciles_I_III": 100 * w[e.decil <= 3].sum() / w.sum(),
                              "pct_en_deciles_VIII_X": 100 * w[e.decil >= 8].sum() / w.sum(),
                              "aporte_ella_pct_ingreso_propio": 100 * np.nansum(e.aporte_ella * w) / w[e.aporte_ella.notna()].sum(),
                              "horas_pagadas_ella": (e.h1_ella * w).sum() / w.sum(), "horas_pagadas_el": (e.h1_el * w).sum() / w.sum(),
                              "horas_no_pagadas_ella": (e.h_np_ella * w).sum() / w.sum(), "horas_no_pagadas_el": (e.h_np_el * w).sum() / w.sum(),
                              "pct_con_trabajadora_hogar": 100 * w[e.con_trab_dom].sum() / w.sum()})
    t1 = pd.DataFrame(filas).round(1)
    t1.to_csv(SAL / "genero2024_arreglos_pareja.csv", index=False, encoding="utf-8")

    # 2. Arreglo por decil nacional (parejas con ella < 60 y menores de 12)
    d = base[base.hijos == "con_menores_12"]
    t2 = d.groupby(["decil", "arreglo"]).factor.sum().unstack().fillna(0)
    t2 = (100 * t2.div(t2.sum(axis=1), axis=0)).round(1)
    t2["n_muestra"] = d.groupby("decil").size()
    t2.to_csv(SAL / "genero2024_arreglos_por_decil.csv", encoding="utf-8")

    # 3. ¿Quién se queda en casa? Parejas donde los dos trabajan y hay menores de 12
    po_ad = po[(po.edad >= 15)][k + ["numren", "sexo", "trabaja", "parentesco", "edad"]]
    dd = base[(base.arreglo == "los_dos") & (base.hijos == "con_menores_12")][k + ["lugar", "grupo_decil", "factor", "con_trab_dom", "con_guarderia", "numren_ella", "numren_el"]]
    otros = po_ad.merge(dd[k + ["numren_ella", "numren_el"]], on=k)
    otros = otros[(otros.numren != otros.numren_ella) & (otros.numren != otros.numren_el) & ~otros.trabaja]
    otros["abuela_u_otra_mujer_18"] = (otros.sexo == "2") & (otros.edad >= 18)
    otros["otro_hombre_18"] = (otros.sexo == "1") & (otros.edad >= 18)
    otros["hermano_15_17"] = otros.edad < 18
    o2 = otros.groupby(k)[["abuela_u_otra_mujer_18", "otro_hombre_18", "hermano_15_17"]].any().reset_index()
    dd = dd.merge(o2, on=k, how="left").fillna({"abuela_u_otra_mujer_18": False, "otro_hombre_18": False, "hermano_15_17": False})
    for c in ("abuela_u_otra_mujer_18", "otro_hombre_18", "hermano_15_17", "con_trab_dom", "con_guarderia"):
        dd[c] = dd[c].astype(bool)
    # Orden de prioridad: un adulto del hogar sin empleo > trabajo doméstico pagado > guardería pagada > adolescente > nadie.
    # «Nadie en casa» quiere decir que no hay nadie del hogar sin empleo ni servicio pagado; puede haber escuela, abuela que vive aparte o vecinas (no se mide).
    dd["quien"] = np.select([dd.abuela_u_otra_mujer_18, dd.otro_hombre_18, dd.con_trab_dom, dd.con_guarderia, dd.hermano_15_17],
                            ["otra_mujer_adulta_sin_empleo", "otro_hombre_adulto_sin_empleo", "trabajadora_del_hogar_pagada", "guarderia_pagada", "solo_adolescente_15_17"], "nadie_en_casa")
    filas = []
    for lg in TODOS:
        for gd in ("todos", "I-III", "IV-VII", "VIII-X"):
            e = por(dd, lg)
            if gd != "todos":
                e = e[e.grupo_decil == gd]
            if len(e) == 0:
                continue
            r = {"lugar": lg, "deciles": gd, "n_muestra": len(e)}
            for q in ("otra_mujer_adulta_sin_empleo", "otro_hombre_adulto_sin_empleo", "trabajadora_del_hogar_pagada", "guarderia_pagada", "solo_adolescente_15_17", "nadie_en_casa"):
                r["pct_" + q] = 100 * e.factor[e.quien == q].sum() / e.factor.sum()
            filas.append(r)
    pd.DataFrame(filas).round(1).to_csv(SAL / "genero2024_quien_cuida_si_los_dos_trabajan.csv", index=False, encoding="utf-8")

    # 3b. Hogares que pagan trabajo doméstico, por decil y por arreglo de la pareja
    t3 = ch.groupby("decil").apply(lambda e: pd.Series({"pct_hogares_pagan_trabajo_domestico": 100 * e.factor[e.con_trab_dom].sum() / e.factor.sum(),
        "gasto_mensual_mediano_si_pagan": wq(e[e.con_trab_dom].gasto_domestico_tri.fillna(0) / 3, e[e.con_trab_dom].factor) if e.con_trab_dom.any() else np.nan}))
    t3.round(1).to_csv(SAL / "genero2024_trabajo_domestico_pagado_por_decil.csv", encoding="utf-8")

    # 4. Empleo según hijos menores de 6 (personas en pareja de 20 a 44 años)
    filas = []
    for sexo in ("ella", "el"):
        x = pareja[pareja[f"edad_{sexo}"].between(20, 44)].copy()
        x["m6"] = x.menores6.clip(upper=2).map({0: "0", 1: "1", 2: "2+"})
        for lg in TODOS:
            for m in ("0", "1", "2+"):
                e = por(x, lg); e = e[e.m6 == m]
                if len(e) == 0:
                    continue
                w = e.factor
                filas.append({"sexo": "mujer" if sexo == "ella" else "hombre", "lugar": lg, "menores_de_6": m, "n_muestra": len(e),
                              "pct_trabaja": 100 * w[e[f"trabaja_{sexo}"]].sum() / w.sum(),
                              "horas_pagadas": (e[f"h1_{sexo}"] * w).sum() / w.sum(),
                              "horas_no_pagadas": (e[f"h_np_{sexo}"] * w).sum() / w.sum(),
                              "ingreso_propio_mediana_si_tiene": wq(e[e[f"ing_propio_{sexo}"] > 0][f"ing_propio_{sexo}"], e[e[f"ing_propio_{sexo}"] > 0].factor) if (e[f"ing_propio_{sexo}"] > 0).any() else np.nan})
    pd.DataFrame(filas).round(1).to_csv(SAL / "genero2024_empleo_y_menores_de_6.csv", index=False, encoding="utf-8")

    # 5. Tipo de hogar con menores de 12: pareja, jefa sola, jefe solo; ingreso y quién trabaja
    hh["tipo"] = np.select([hh.sexo_c.notna(), hh.sexo_j == "2", hh.sexo_j == "1"], ["pareja", "jefa_sin_pareja", "jefe_sin_pareja"], "otro")
    cm = hh[hh.menores12 > 0]
    filas = []
    for lg in TODOS:
        d = por(cm, lg); W = d.factor.sum()
        for tp in ("pareja", "jefa_sin_pareja", "jefe_sin_pareja"):
            e = d[d.tipo == tp]; w = e.factor
            filas.append({"lugar": lg, "tipo": tp, "n_muestra": len(e), "pct_hogares_con_menores": 100 * w.sum() / W,
                          "ingreso_hogar_mediana_mes": wq(e.ing_mes, w), "ingreso_por_persona_mediana_mes": wq(e.ing_mes / e.tot_integ, w),
                          "pct_jefe_trabaja": 100 * w[e.trabaja_j.fillna(False).astype(bool)].sum() / w.sum(),
                          "pct_en_deciles_I_III": 100 * w[e.decil <= 3].sum() / w.sum()})
    pd.DataFrame(filas).round(1).to_csv(SAL / "genero2024_hogares_con_menores_por_tipo.csv", index=False, encoding="utf-8")
    print(t1[(t1.lugar == "nacional")].to_string()); print(t2.to_string()); print(t3.round(1).to_string())
    print(pd.read_csv(SAL / "genero2024_quien_cuida_si_los_dos_trabajan.csv").to_string())
    print(pd.read_csv(SAL / "genero2024_empleo_y_menores_de_6.csv").query("lugar=='nacional'").to_string())
    print(pd.read_csv(SAL / "genero2024_hogares_con_menores_por_tipo.csv").to_string())


if __name__ == "__main__":
    main()
