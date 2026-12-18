"""Junta las tablas de datos/mexico/tablas en UN archivo de parámetros para los Mins y el dashboard:
datos/mexico/mins/mx-2024-lugares.json (formato «mx-lugares-1»). Lo leen mins/ (reglas 0.6) y rastro-app (control de población).
Sin red; lee solo tablas ya generadas. Uso: python datos/mexico/scripts/parametros_mins.py
"""
import json
from pathlib import Path
import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
T = RAIZ / "tablas"
SAL = RAIZ / "mins"
L = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]
INPC_DATO, INPC_DESTINO = 136.013, 148.176  # ago-2024 (DOF 23-sep-2024) y nov-2026 (boletín 788/26)
r = lambda x, n=4: round(float(x), n)


def main():
    SAL.mkdir(parents=True, exist_ok=True)
    pob = pd.read_csv(T / "censo2020_poblacion_por_lugar.csv", index_col=0)
    ad = {lg: int(pob.loc[lg, "adultos_18_mas"]) for lg in L}
    tot = sum(ad.values())

    dd = pd.read_csv(T / "enigh2024_deciles_dentro_de_lugar.csv")
    def deciles(lg):
        e = dd[dd.lugar == lg].sort_values("decil")
        return {"ingreso_corriente_mes": e.ingreso_corriente_mes.tolist(), "ingreso_monetario_mes": e.ingreso_monetario_mes.tolist(),
                "gasto_monetario_mes": e.gasto_monetario_mes.tolist(), "integrantes": e.integrantes.tolist(), "n_muestra": e.n_muestra.tolist()}
    dn = pd.read_csv(T / "enigh2024_deciles_nacionales_por_lugar.csv", index_col=0)
    mg = pd.read_csv(T / "enigh2024_margen_dentro_de_decil.csv")
    NQ = ["p05", "p10", "p25", "p50", "p75", "p90", "p95"]
    def margen_cuantiles(lg):
        # por decil dentro del lugar: cuantiles ponderados del margen del hogar (ingreso monetario − gasto monetario) / ingreso corriente
        e = mg[mg.lugar == lg].sort_values("decil")
        return [{"pct_gasto_mayor": r(x.pct_hogares_gasto_mayor_ingreso_monetario / 100), **{q: r(getattr(x, f"margen_{q}")) for q in NQ}} for x in e.itertuples()]

    # Edad 18-74 (Censo): quinquenios, con 15-19 recortado a 18-19
    ed = pd.read_csv(T / "censo2020_edad_sexo_por_lugar.csv")
    grupos = ["15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74"]
    def edades(lg):
        e = ed[(ed.lugar == lg) & ed.edad.isin(grupos)].set_index("edad").reindex(grupos)
        tot_ = e.total.astype(float).copy(); muj = e.mujeres.astype(float).copy()
        tot_["15-19"] *= 0.4; muj["15-19"] *= 0.4
        return {"tramos": [[18, 19]] + [[int(g.split("-")[0]), int(g.split("-")[1])] for g in grupos[1:]],
                "p": [r(v / tot_.sum()) for v in tot_], "p_mujer": [r(m / t) for m, t in zip(muj, tot_)]}

    # Ocupación por lugar x tramo de los Mins x sexo (ENIGH 2024)
    oc = pd.read_csv(T / "enigh2024_ocupacion_edad_sexo_por_lugar.csv")
    mapa = {"patron": "independiente", "sin_pago": "independiente", "otra": "hogar"}  # se agrupan categorías raras
    oc["ocup"] = oc.ocupacion.replace(mapa)
    def ocup(lg, sexo):
        out = []
        for tramo, hasta in (("18-24", 24), ("25-59", 59), ("60-66", 66), ("67+", 999)):
            e = oc[(oc.lugar == lg) & (oc.tramo_mins == tramo)]
            if sexo != "ambos":
                e = e[e.sexo_t == sexo]
                g = e.groupby("ocup").pct.sum()
            else:
                # ambos: promedio ponderado por n de muestra de hombres y mujeres (aprox. a la mezcla real)
                g = e.groupby(["sexo_t", "ocup"]).agg(pct=("pct", "sum"), n=("n_muestra", "sum")).reset_index()
                ns = g.groupby("sexo_t").n.sum()
                g["w"] = g.sexo_t.map(ns / ns.sum())
                g = (g.pct * g.w).groupby(g.ocup).sum()
            g = g / g.sum()
            out.append({"hasta": hasta, "p": {k: r(v) for k, v in g.sort_index().items()}})
        return out

    # Roles de pareja (ENIGH 2024)
    ap = pd.read_csv(T / "genero2024_arreglos_pareja.csv")
    def arreglos(lg, hijos):
        e = ap[(ap.lugar == lg) & (ap.hijos == hijos)].set_index("arreglo")
        p = e.pct_parejas / e.pct_parejas.sum()
        return {a: {"p": r(p[a]), "aporte_ella": r(e.loc[a, "aporte_ella_pct_ingreso_propio"] / 100), "horas_pagadas_ella": r(e.loc[a, "horas_pagadas_ella"], 1),
                    "horas_pagadas_el": r(e.loc[a, "horas_pagadas_el"], 1), "horas_no_pagadas_ella": r(e.loc[a, "horas_no_pagadas_ella"], 1),
                    "horas_no_pagadas_el": r(e.loc[a, "horas_no_pagadas_el"], 1)} for a in ["los_dos", "solo_el", "solo_ella", "ninguno"] if a in e.index}
    apd = pd.read_csv(T / "genero2024_arreglos_por_decil.csv", index_col=0)
    por_decil = [{k: r(apd.loc[d, k] / 100) for k in ["los_dos", "solo_el", "solo_ella", "ninguno"]} for d in apd.index]
    qc = pd.read_csv(T / "genero2024_quien_cuida_si_los_dos_trabajan.csv")
    def quien(lg):
        out = {}
        for gd in ("I-III", "IV-VII", "VIII-X"):
            e = qc[(qc.lugar == lg) & (qc.deciles == gd)].iloc[0]
            out[gd] = {"otro_adulto": r((e.pct_otra_mujer_adulta_sin_empleo + e.pct_otro_hombre_adulto_sin_empleo) / 100),
                       "pagado": r((e.pct_trabajadora_del_hogar_pagada + e.pct_guarderia_pagada) / 100),
                       "nadie": r((e.pct_solo_adolescente_15_17 + e.pct_nadie_en_casa) / 100), "n_muestra": int(e.n_muestra)}
        return out
    em = pd.read_csv(T / "genero2024_empleo_y_menores_de_6.csv")
    def empleo_cuidadora(lg):
        e = em[(em.lugar == lg) & (em.sexo == "mujer")].set_index("menores_de_6")
        return {str(k): r(e.loc[k, "pct_trabaja"] / 100) for k in e.index}
    td = pd.read_csv(T / "genero2024_trabajo_domestico_pagado_por_decil.csv", index_col=0)

    # Internet (ENDUTIH 2024)
    net = pd.read_csv(T / "endutih2024_internet_redes_por_lugar_edad.csv")
    def internet(lg):
        e = net[(net.lugar == lg) & (net.sexo == "ambos")].set_index("edad")
        tr = [("18-24", 24), ("25-34", 34), ("35-44", 44), ("45-54", 54), ("55-64", 64), ("65+", 999)]
        return [{"hasta": h, "p_usa": r(e.loc[t, "pct_usa_internet"] / 100), "horas_dia": r(e.loc[t, "horas_dia_usuarios"], 1)} for t, h in tr]
    est = pd.read_csv(T / "endutih2024_internet_por_estrato.csv")
    e18 = est[(est.lugar == "nacional") & (est.edad == "18+")].set_index("estrato")

    tam = pd.read_csv(T / "enigh2024_tamano_hogar_por_lugar.csv", index_col=0)
    alc = pd.read_csv(T / "enigh2024_alcanza_precio_por_lugar.csv", index_col=0)

    out = {
        "formato": "mx-lugares-1",
        "nota": "Parámetros de México 2024 por tamaño de lugar, generados por datos/mexico/scripts/parametros_mins.py desde datos/mexico/tablas. Fuentes en datos/mexico/fuentes.md.",
        "precios": {"pesos_de": "2024-08", "inpc_dato": INPC_DATO, "inpc_destino": INPC_DESTINO, "mes_destino": "2026-11", "factor": r(INPC_DESTINO / INPC_DATO)},
        "lugares": L,
        "nombres": {"cdmx": "Ciudad de México", "ciudad_grande": "Ciudad grande", "ciudad_chica": "Ciudad chica", "rural": "Rural"},
        "mezcla_pais": {lg: r(ad[lg] / tot) for lg in L},
        "deciles_nacionales": deciles("nacional"),
        "por_lugar": {lg: {
            "deciles": deciles(lg),
            "margen_cuantiles": margen_cuantiles(lg),
            "mezcla_deciles_nacionales": [r(v / 100) for v in dn[lg].tolist()],
            "edad": edades(lg),
            "ocupacion": {"ambos": ocup(lg, "ambos"), "mujer": ocup(lg, "mujer"), "hombre": ocup(lg, "hombre")},
            "parejas": {"todas": arreglos(lg, "todos"), "con_menores_12": arreglos(lg, "con_menores_12")},
            "quien_cuida_si_los_dos_trabajan": quien(lg),
            "empleo_mujer_en_pareja_por_menores_6": empleo_cuidadora(lg),
            "internet_por_edad": internet(lg),
            "tamano_hogar": {k: r(v / 100) for k, v in tam[lg].items()},
            "pct_hogares_alcanza": {k: r(v / 100) for k, v in alc[lg].items()},
        } for lg in L},
        "parejas_con_menores_por_decil_nacional": por_decil,
        "trabajo_domestico_pagado_por_decil": [{"p": r(td.loc[d, "pct_hogares_pagan_trabajo_domestico"] / 100), "gasto_mes": r(td.loc[d, "gasto_mensual_mediano_si_pagan"], 0)} for d in td.index],
        "internet_por_estrato_adultos": {k: {"p_usa": r(e18.loc[k, "pct_usa_internet"] / 100), "horas_dia_por_persona": r(e18.loc[k, "horas_dia_por_persona"], 2)} for k in e18.index},
    }
    (SAL / "mx-2024-lugares.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print("ok", (SAL / "mx-2024-lugares.json").stat().st_size)


if __name__ == "__main__":
    main()
