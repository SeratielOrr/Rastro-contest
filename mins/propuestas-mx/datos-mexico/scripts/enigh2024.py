"""ENIGH 2024 (INEGI, nueva serie): resume los microdatos anónimos por tamaño de lugar.

Los microdatos (unos 200 MB en csv) se descargan a una carpeta de caché fuera del repo y NO se suben a git.
En git quedan solo tablas agregadas y ponderadas con el factor de expansión. Las celdas con menos de
30 casos en la muestra se marcan (columna n_muestra) para no leerlas como dato firme.

Lugares (los mismos del Censo):
  cdmx          entidad 09
  ciudad_grande tam_loc 1 (100,000 habitantes o más) fuera de la 09
  ciudad_chica  tam_loc 2 y 3 (2,500 a 99,999) fuera de la 09
  rural         tam_loc 4 (menos de 2,500)
Uso: python datos/mexico/scripts/enigh2024.py   (caché: MX_CACHE o %TEMP%/mx-datos)
"""
import hashlib, os, sys, tempfile, urllib.request, zipfile
from pathlib import Path
import numpy as np
import pandas as pd

BASE = "https://www.inegi.org.mx/contenidos/programas/enigh/nc/2024/microdatos/"
TABLAS = ["concentradohogar", "poblacion", "trabajos", "hogares", "viviendas", "ingresos"]
RAIZ = Path(__file__).resolve().parents[1]
SAL = RAIZ / "tablas"
CACHE = Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos")) / "enigh24"
LUGARES = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]
TODOS = LUGARES + ["nacional"]
MESES = 3  # los montos de la ENIGH son trimestrales


def bajar():
    CACHE.mkdir(parents=True, exist_ok=True)
    origen = {}
    for t in TABLAS:
        z = CACHE / f"enigh2024_ns_{t}_csv.zip"
        if not z.exists():
            req = urllib.request.Request(BASE + z.name, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req) as r, open(z, "wb") as f:
                f.write(r.read())
        d = CACHE / z.stem
        if not (d / f"{t}.csv").exists():
            zipfile.ZipFile(z).extractall(d)
        origen[z.name] = hashlib.sha256(z.read_bytes()).hexdigest()
    return origen


def leer(t, cols=None):
    return pd.read_csv(CACHE / f"enigh2024_ns_{t}_csv" / f"{t}.csv", dtype=str, usecols=cols, encoding="utf-8")


def wq(x, w, qs):
    """Cuantiles ponderados."""
    o = np.argsort(x)
    x, w = np.asarray(x)[o], np.asarray(w)[o]
    c = np.cumsum(w) / w.sum()
    return [float(x[np.searchsorted(c, q)]) for q in qs]


def con_nacional(df):
    return pd.concat([df, df.assign(lugar="nacional")])


def reparto(df, col, peso="factor", orden=None):
    """Distribución porcentual ponderada de col dentro de cada lugar, con n de muestra."""
    d = con_nacional(df)
    g = d.groupby(["lugar", col])
    t = pd.DataFrame({"peso": g[peso].sum(), "n_muestra": g.size()}).reset_index()
    t["pct"] = (100 * t.peso / t.groupby("lugar").peso.transform("sum")).round(2)
    t = t.pivot(index=col, columns="lugar", values="pct").reindex(columns=TODOS)
    n = d.groupby(col).size().rename("n_muestra_total")
    t = t.join(n)
    if orden:
        t = t.reindex(orden)
    return t


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    origen = bajar()
    SAL.mkdir(parents=True, exist_ok=True)
    num = lambda s: pd.to_numeric(s, errors="coerce")

    # ---------- Hogares ----------
    ch = leer("concentradohogar")
    for c in ch.columns:
        if c not in ("folioviv", "foliohog", "ubica_geo", "tam_loc", "est_socio", "est_dis", "upm", "educa_jefe", "clase_hog", "sexo_jefe"):
            ch[c] = num(ch[c])
    ch = ch.copy()
    ent = ch.ubica_geo.str[:2]
    ch["lugar"] = np.where(ent == "09", "cdmx", ch.tam_loc.map({"1": "ciudad_grande", "2": "ciudad_chica", "3": "ciudad_chica", "4": "rural"}))
    ch["ing_mes"] = ch.ing_cor / MESES
    ch["gasto_mes"] = ch.gasto_mon / MESES
    ch["ing_mes_pc"] = ch.ing_mes / ch.tot_integ
    ch["ing_mon_mes"] = (ch.ing_cor - ch.estim_alqu - ch.remu_espec.fillna(0) - ch.transf_hog.fillna(0) - ch.trans_inst.fillna(0)) / MESES
    ch["w_pers"] = ch.factor * ch.tot_integ
    # comprobación contra el comunicado 112/25: ingreso corriente medio trimestral 77,864
    media_nac = (ch.ing_cor * ch.factor).sum() / ch.factor.sum()
    assert abs(media_nac - 77864) < 5, media_nac
    # deciles nacionales de hogares (como en el comunicado: ordenados por ingreso corriente)
    o = ch.sort_values("ing_cor")
    cum = o.factor.cumsum() / o.factor.sum()
    ch.loc[o.index, "decil_nac"] = np.minimum(10, np.floor(cum.values * 10 - 1e-9).astype(int) + 1)
    ch["decil_nac"] = ch.decil_nac.astype(int)

    filas = []
    for lg in TODOS:
        d = ch if lg == "nacional" else ch[ch.lugar == lg]
        w = d.factor
        p = wq(d.ing_mes.values, w.values, [0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99])
        pc = wq(d.ing_mes_pc.values, (w * d.tot_integ).values, [0.1, 0.5, 0.9])
        # participación del 10 % y del 1 % más alto DENTRO del lugar (hogares)
        s = d.sort_values("ing_mes")
        cw = s.factor.cumsum() / s.factor.sum()
        tot = (s.ing_mes * s.factor).sum()
        top10 = (s.ing_mes * s.factor)[cw > 0.9].sum() / tot
        top1 = (s.ing_mes * s.factor)[cw > 0.99].sum() / tot
        bot50 = (s.ing_mes * s.factor)[cw <= 0.5].sum() / tot
        # Gini de hogares por ingreso corriente del hogar
        x, ww = s.ing_mes.values, s.factor.values
        cx = np.cumsum(x * ww) / (x * ww).sum(); cp = np.cumsum(ww) / ww.sum()
        gini = 1 - np.sum((cp - np.r_[0, cp[:-1]]) * (cx + np.r_[0, cx[:-1]]))
        filas.append({
            "lugar": lg, "n_muestra_hogares": len(d), "hogares": int(w.sum()), "pct_hogares": 100 * w.sum() / ch.factor.sum(),
            "personas": int((w * d.tot_integ).sum()),
            "ingreso_corriente_mes_media": (d.ing_mes * w).sum() / w.sum(),
            "ingreso_monetario_mes_media": (d.ing_mon_mes * w).sum() / w.sum(),
            "p10": p[0], "p25": p[1], "mediana": p[2], "p75": p[3], "p90": p[4], "p95": p[5], "p99": p[6],
            "ingreso_pc_mes_p10": pc[0], "ingreso_pc_mes_mediana": pc[1], "ingreso_pc_mes_p90": pc[2],
            "gasto_monetario_mes_media": (d.gasto_mes * w).sum() / w.sum(),
            "pct_ingreso_trabajo": 100 * (d.ingtrab * w).sum() / (d.ing_cor * w).sum(),
            "pct_ingreso_transferencias": 100 * (d.transfer * w).sum() / (d.ing_cor * w).sum(),
            "pct_ingreso_programas_gob": 100 * (d.bene_gob * w).sum() / (d.ing_cor * w).sum(),
            "pct_ingreso_remesas": 100 * (d.remesas * w).sum() / (d.ing_cor * w).sum(),
            "pct_ingreso_rentas_propiedad": 100 * (d.rentas * w).sum() / (d.ing_cor * w).sum(),
            "pct_ingreso_alquiler_imputado": 100 * (d.estim_alqu * w).sum() / (d.ing_cor * w).sum(),
            "pct_hogares_con_renta_propiedad": 100 * w[d.rentas > 0].sum() / w.sum(),
            "pct_hogares_con_programas_gob": 100 * w[d.bene_gob > 0].sum() / w.sum(),
            "pct_hogares_con_remesas": 100 * w[d.remesas > 0].sum() / w.sum(),
            "pct_hogares_gasto_mayor_ingreso_monetario": 100 * w[d.gasto_mes > d.ing_mon_mes].sum() / w.sum(),
            "pct_ingreso_top10_hogares": 100 * top10, "pct_ingreso_top1_hogares": 100 * top1, "pct_ingreso_mitad_baja": 100 * bot50,
            "gini_hogares": gini,
            "integrantes_media": (d.tot_integ * w).sum() / w.sum(),
            "menores_media": (d.menores * w).sum() / w.sum(),
            "perceptores_media": (d.percep_ing * w).sum() / w.sum(),
            "pct_jefatura_mujer": 100 * w[d.sexo_jefe == "2"].sum() / w.sum(),
        })
    ing = pd.DataFrame(filas).set_index("lugar").T
    ing.round(2).to_csv(SAL / "enigh2024_ingreso_hogar_por_lugar.csv", encoding="utf-8")

    # Mezcla de deciles nacionales en cada lugar (qué parte de los hogares de cada lugar cae en cada decil del país)
    dm = reparto(ch, "decil_nac", orden=list(range(1, 11)))
    dm.to_csv(SAL / "enigh2024_deciles_nacionales_por_lugar.csv", encoding="utf-8")

    # Deciles DENTRO de cada lugar: ingreso, gasto y margen (para calibrar el dinero de los Mins por lugar)
    filas = []
    for lg in TODOS:
        d = (ch if lg == "nacional" else ch[ch.lugar == lg]).sort_values("ing_cor")
        cw = d.factor.cumsum() / d.factor.sum()
        dec = np.minimum(10, np.floor(cw.values * 10 - 1e-9).astype(int) + 1)
        for k in range(1, 11):
            e = d[dec == k]; w = e.factor
            im = (e.ing_mes * w).sum() / w.sum(); imon = (e.ing_mon_mes * w).sum() / w.sum(); g = (e.gasto_mes * w).sum() / w.sum()
            filas.append({"lugar": lg, "decil": k, "n_muestra": len(e), "ingreso_corriente_mes": round(im), "ingreso_monetario_mes": round(imon),
                          "gasto_monetario_mes": round(g), "integrantes": round((e.tot_integ * w).sum() / w.sum(), 2),
                          "margen_sobre_corriente": round((im - g) / im, 3), "margen_sobre_monetario": round((imon - g) / imon, 3)})
    pd.DataFrame(filas).to_csv(SAL / "enigh2024_deciles_dentro_de_lugar.csv", index=False, encoding="utf-8")

    # ¿A cuántos hogares les alcanza un precio? Sobrante en efectivo al mes = ingreso monetario − gasto monetario (pesos de 2024).
    # Precios de las propuestas de prueba de los Mins (reglas 0.5) llevados a pesos de 2024 con INPC 136.013 / 148.176.
    ch["sobra_mes"] = ch.ing_mon_mes - ch.gasto_mes
    precios = {"sin_costo_0": 0, "bolsillo_149": 149, "compras_249": 249, "servicio_399": 399, "curso_1500": 1500}
    a24 = 136.013 / 148.176
    filas = {}
    for lg in TODOS:
        d = ch if lg == "nacional" else ch[ch.lugar == lg]
        filas[lg] = {k: 100 * d.factor[d.sobra_mes >= v * a24].sum() / d.factor.sum() for k, v in precios.items()}
    pd.DataFrame(filas)[TODOS].round(1).to_csv(SAL / "enigh2024_alcanza_precio_por_lugar.csv", encoding="utf-8")

    # Hogares: tamaño y clase
    ch["tamano"] = ch.tot_integ.clip(upper=7).astype(int).astype(str).replace({"7": "7+"})
    reparto(ch, "tamano", orden=["1", "2", "3", "4", "5", "6", "7+"]).to_csv(SAL / "enigh2024_tamano_hogar_por_lugar.csv", encoding="utf-8")
    ch["clase"] = ch.clase_hog.map({"1": "unipersonal", "2": "nuclear", "3": "ampliado", "4": "compuesto", "5": "corresidente"})
    reparto(ch, "clase").to_csv(SAL / "enigh2024_clase_hogar_por_lugar.csv", encoding="utf-8")

    # Vivienda y bienes (riqueza observable del hogar)
    hg = leer("hogares", ["folioviv", "foliohog", "celular", "conex_inte", "tv_paga", "peliculas", "num_auto", "num_van", "num_pick", "num_compu", "num_lap", "num_table", "tarjeta"])
    vv = leer("viviendas", ["folioviv", "tenencia", "num_cuarto", "escrituras"])
    hx = ch[["folioviv", "foliohog", "lugar", "factor", "decil_nac"]].merge(hg, on=["folioviv", "foliohog"]).merge(vv, on="folioviv")
    hx["auto"] = (num(hx.num_auto).fillna(0) + num(hx.num_van).fillna(0) + num(hx.num_pick).fillna(0)) > 0
    hx["compu"] = (num(hx.num_compu).fillna(0) + num(hx.num_lap).fillna(0) + num(hx.num_table).fillna(0)) > 0
    bienes = {
        "vivienda_propia_pagada": hx.tenencia == "4", "vivienda_propia_pagandose": hx.tenencia == "3", "vivienda_rentada": hx.tenencia == "1",
        "vivienda_prestada": hx.tenencia == "2", "internet": hx.conex_inte == "1", "celular": hx.celular == "1", "tv_paga": hx.tv_paga == "1",
        "streaming_paga": hx.peliculas == "1", "auto_camioneta": hx.auto, "computadora_o_tableta": hx.compu, "tarjeta_credito": hx.tarjeta == "1",
    }
    filas = {}
    for lg in TODOS:
        m = slice(None) if lg == "nacional" else (hx.lugar == lg)
        d = hx[m]; w = d.factor
        filas[lg] = {k: 100 * w[v[d.index]].sum() / w.sum() for k, v in bienes.items()}
    pd.DataFrame(filas)[TODOS].round(2).to_csv(SAL / "enigh2024_vivienda_bienes_por_lugar.csv", encoding="utf-8")
    # los mismos bienes por decil nacional (para ver cómo crecen con el ingreso)
    filas = {}
    for k in range(1, 11):
        d = hx[hx.decil_nac == k]; w = d.factor
        filas[k] = {b: 100 * w[v[d.index]].sum() / w.sum() for b, v in bienes.items()}
    pd.DataFrame(filas).round(1).to_csv(SAL / "enigh2024_bienes_por_decil_nacional.csv", encoding="utf-8")

    # ---------- Personas ----------
    pcols = ["folioviv", "foliohog", "numren", "parentesco", "sexo", "edad", "nivelaprob", "gradoaprob", "antec_esc", "edo_conyug", "trabajo_mp", "act_pnea1",
             "hablaind", "inscr_1", "hor_1", "min_1", "hor_4", "min_4", "hor_6", "min_6", "hor_8", "min_8", "usotiempo1", "usotiempo4", "usotiempo6", "factor"]
    po = leer("poblacion", pcols)
    po = po[~po.parentesco.str[:1].isin(["4", "7"])]  # sin trabajadores domésticos ni huéspedes (como el INEGI)
    po["edad"] = num(po.edad); po["factor"] = num(po.factor)
    po = po.merge(ch[["folioviv", "foliohog", "lugar", "decil_nac", "ing_mes_pc"]], on=["folioviv", "foliohog"])
    tr = leer("trabajos", ["folioviv", "foliohog", "numren", "id_trabajo", "subor", "indep", "personal", "htrab"])
    tr = tr[tr.id_trabajo == "1"].drop(columns="id_trabajo")
    po = po.merge(tr, on=["folioviv", "foliohog", "numren"], how="left")
    ad = po[po.edad >= 18].copy()

    def ocupacion(r):
        if r.trabajo_mp == "1":
            if r.subor == "1":
                return "empleo"
            if r.personal == "1":
                return "patron"
            if r.indep == "1":
                return "independiente"
            return "sin_pago"
        return {"1": "sin_empleo", "2": "retiro", "3": "hogar", "4": "estudia", "5": "limitacion"}.get(r.act_pnea1, "otra")
    ad["ocupacion"] = ad.apply(ocupacion, axis=1)
    cortes = [17, 24, 29, 34, 44, 54, 59, 64, 66, 74, 200]
    etiq = ["18-24", "25-29", "30-34", "35-44", "45-54", "55-59", "60-64", "65-66", "67-74", "75+"]
    ad["edad_g"] = pd.cut(ad.edad, cortes, labels=etiq).astype(str)
    ad["tramo_mins"] = pd.cut(ad.edad, [17, 24, 59, 66, 200], labels=["18-24", "25-59", "60-66", "67+"]).astype(str)
    ad["sexo_t"] = ad.sexo.map({"1": "hombre", "2": "mujer"})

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
    orden_esc = ["sin_escolaridad", "primaria_incompleta", "primaria", "secundaria", "media_superior", "superior", "posgrado"]

    reparto(ad, "edad_g", orden=etiq).to_csv(SAL / "enigh2024_adultos_edad_por_lugar.csv", encoding="utf-8")
    reparto(ad, "escolaridad", orden=orden_esc).to_csv(SAL / "enigh2024_adultos_escolaridad_por_lugar.csv", encoding="utf-8")
    ad["conyugal"] = ad.edo_conyug.map({"1": "union_libre", "2": "casada", "3": "casada", "4": "casada", "5": "separada_divorciada", "6": "separada_divorciada", "7": "viuda", "8": "soltera"})
    reparto(ad, "conyugal").to_csv(SAL / "enigh2024_adultos_conyugal_por_lugar.csv", encoding="utf-8")
    # Ocupación por lugar × tramo de edad de los Mins × sexo (formato largo)
    d = con_nacional(ad)
    g = d.groupby(["lugar", "tramo_mins", "sexo_t", "ocupacion"])
    oc = pd.DataFrame({"peso": g.factor.sum(), "n_muestra": g.size()}).reset_index()
    oc["pct"] = (100 * oc.peso / oc.groupby(["lugar", "tramo_mins", "sexo_t"]).peso.transform("sum")).round(2)
    oc.drop(columns="peso").to_csv(SAL / "enigh2024_ocupacion_edad_sexo_por_lugar.csv", index=False, encoding="utf-8")
    g = d.groupby(["lugar", "tramo_mins", "ocupacion"])
    oc2 = pd.DataFrame({"peso": g.factor.sum(), "n_muestra": g.size()}).reset_index()
    oc2["pct"] = (100 * oc2.peso / oc2.groupby(["lugar", "tramo_mins"]).peso.transform("sum")).round(2)
    oc2.pivot_table(index=["tramo_mins", "ocupacion"], columns="lugar", values="pct").reindex(columns=TODOS).round(1).to_csv(SAL / "enigh2024_ocupacion_por_tramo_mins.csv", encoding="utf-8")
    # Trabajo formal (afiliado al servicio médico por prestación laboral) entre quienes trabajan
    oc_ = ad[ad.trabajo_mp == "1"]
    form = {lg: 100 * (oc_.factor * ((oc_.inscr_1 == "1") & ((lg == "nacional") | (oc_.lugar == lg)))).sum() / (oc_.factor * ((lg == "nacional") | (oc_.lugar == lg))).sum() for lg in TODOS}

    # Uso del tiempo (horas por semana, adultos), por sexo y ocupación
    for k in ("1", "4", "6", "8"):
        h = num(ad[f"hor_{k}"]).fillna(0) + num(ad[f"min_{k}"]).fillna(0) / 60
        ad[f"h{k}"] = h
    ad["h_no_pagado"] = ad.h4 + ad.h6
    filas = []
    for lg in TODOS:
        for sx in ("hombre", "mujer"):
            for oc in ("todas", "empleo", "independiente", "hogar", "estudia", "retiro", "sin_empleo"):
                m = (ad.sexo_t == sx) & ((lg == "nacional") | (ad.lugar == lg)) & ((oc == "todas") | (ad.ocupacion == oc))
                e = ad[m]; w = e.factor
                if len(e) == 0: continue
                filas.append({"lugar": lg, "sexo": sx, "ocupacion": oc, "n_muestra": len(e),
                              "horas_trabajo": (e.h1 * w).sum() / w.sum(), "horas_cuidado": (e.h4 * w).sum() / w.sum(),
                              "horas_quehacer": (e.h6 * w).sum() / w.sum(), "horas_no_pagado": (e.h_no_pagado * w).sum() / w.sum(),
                              "horas_total_trabajo": ((e.h1 + e.h_no_pagado) * w).sum() / w.sum()})
    pd.DataFrame(filas).round(1).to_csv(SAL / "enigh2024_uso_tiempo_adultos.csv", index=False, encoding="utf-8")

    # Ingreso individual (monetario, tabla ingresos) por lugar × tramo × sexo, entre perceptores y entre todos los adultos
    ig = leer("ingresos", ["folioviv", "foliohog", "numren", "clave", "ing_tri"])
    ig["ing_tri"] = num(ig.ing_tri)
    # Ingreso monetario corriente de la persona: todas las claves salvo P051-P066 (percepciones financieras y de capital,
    # catálogo de ingresos de la «Descripción de la base de datos» de la ENIGH 2024).
    corriente = ig[~ig.clave.isin([f"P{n:03d}" for n in range(51, 67)])]
    pi = corriente.groupby(["folioviv", "foliohog", "numren"]).ing_tri.sum().rename("ing_ind_tri").reset_index()
    # comprobación contra la presentación de resultados (lámina 15): ingreso monetario medio trimestral por perceptor de 12+ = 30,160
    p12 = po[po.edad >= 12].merge(pi, on=["folioviv", "foliohog", "numren"])
    p12 = p12[p12.ing_ind_tri > 0]
    media_perc = (p12.ing_ind_tri * p12.factor).sum() / p12.factor.sum()
    ad = ad.merge(pi, on=["folioviv", "foliohog", "numren"], how="left")
    ad["ing_ind_mes"] = ad.ing_ind_tri.fillna(0) / MESES
    filas = []
    for lg in TODOS:
        for tm in ("18-24", "25-59", "60-66", "67+", "todos"):
            for sx in ("hombre", "mujer", "ambos"):
                m = ((lg == "nacional") | (ad.lugar == lg)) & ((tm == "todos") | (ad.tramo_mins == tm)) & ((sx == "ambos") | (ad.sexo_t == sx))
                e = ad[m]; pe = e[e.ing_ind_mes > 0]
                q = wq(pe.ing_ind_mes.values, pe.factor.values, [0.1, 0.5, 0.9]) if len(pe) else [np.nan] * 3
                filas.append({"lugar": lg, "tramo_mins": tm, "sexo": sx, "n_muestra": len(e), "pct_con_ingreso": 100 * pe.factor.sum() / e.factor.sum(),
                              "media_perceptores": (pe.ing_ind_mes * pe.factor).sum() / pe.factor.sum(), "p10": q[0], "mediana": q[1], "p90": q[2]})
    pd.DataFrame(filas).round(0).to_csv(SAL / "enigh2024_ingreso_individual_por_lugar.csv", index=False, encoding="utf-8")

    # Pobreza por ingreso, aproximación al método CONEVAL/INEGI: ingreso corriente sin alquiler imputado, por adulto equivalente
    # (escala 0-5: 0.70, 6-12: 0.74, 13-18: 0.71, 19+: 0.99), contra las líneas de octubre de 2024 (rural = tam_loc 4).
    # No incluye carencias sociales: es solo el espacio del ingreso. Se compara con el 35.4 % (línea de pobreza) y 9.3 % (extrema) oficiales.
    LP = {"urbano": 4592.47, "rural": 3308.22}; LPE = {"urbano": 2349.71, "rural": 1791.69}
    pe = po.copy()
    pe["ae"] = np.select([pe.edad <= 5, pe.edad <= 12, pe.edad <= 18], [0.70, 0.74, 0.71], 0.99)
    ae = pe.groupby(["folioviv", "foliohog"]).ae.sum().rename("ae").reset_index()
    hp = ch[["folioviv", "foliohog", "lugar", "tam_loc", "factor", "tot_integ", "ing_cor", "estim_alqu"]].merge(ae, on=["folioviv", "foliohog"])
    hp["ing_ae_mes"] = (hp.ing_cor - hp.estim_alqu) / MESES / hp.ae
    hp["amb"] = np.where(hp.tam_loc == "4", "rural", "urbano")
    hp["pobre_ing"] = hp.ing_ae_mes < hp.amb.map(LP)
    hp["pobre_ext_ing"] = hp.ing_ae_mes < hp.amb.map(LPE)
    hp["wp"] = hp.factor * hp.tot_integ
    pob = {}
    for lg in TODOS:
        e = hp if lg == "nacional" else hp[hp.lugar == lg]
        pob[lg] = {"pct_personas_bajo_linea_pobreza_ingreso": 100 * e.wp[e.pobre_ing].sum() / e.wp.sum(),
                   "pct_personas_bajo_linea_pobreza_extrema_ingreso": 100 * e.wp[e.pobre_ext_ing].sum() / e.wp.sum()}
    pd.DataFrame(pob)[TODOS].round(1).to_csv(SAL / "enigh2024_pobreza_ingreso_aprox_por_lugar.csv", encoding="utf-8")

    # Resumen de personas
    res = {}
    for lg in TODOS:
        e = ad if lg == "nacional" else ad[ad.lugar == lg]; w = e.factor
        res[lg] = {"n_muestra_adultos": len(e), "adultos": int(w.sum()), "pct_mujeres": 100 * w[e.sexo_t == "mujer"].sum() / w.sum(),
                   "edad_media": (e.edad * w).sum() / w.sum(), "pct_trabajo_formal_entre_ocupados": form[lg],
                   "pct_habla_lengua_indigena": 100 * w[e.hablaind == "1"].sum() / w.sum(),
                   "horas_trabajo_pagado_semana_ocupados": (e.h1 * w)[e.trabajo_mp == "1"].sum() / w[e.trabajo_mp == "1"].sum()}
    pd.DataFrame(res)[TODOS].round(2).to_csv(SAL / "enigh2024_adultos_resumen_por_lugar.csv", encoding="utf-8")

    (SAL / "enigh2024_origen.txt").write_text("".join(f"{BASE}{k} sha256={v}\n" for k, v in origen.items()) +
        f"comprobacion: ingreso corriente medio trimestral nacional {media_nac:.0f} (comunicado 112/25: 77,864)\n" +
        f"comprobacion (aprox.): personas bajo la linea de pobreza por ingreso {pob['nacional']['pct_personas_bajo_linea_pobreza_ingreso']:.1f} % (oficial 35.4), extrema {pob['nacional']['pct_personas_bajo_linea_pobreza_extrema_ingreso']:.1f} % (oficial 9.3)\n" +
        f"comprobacion: ingreso monetario medio trimestral por perceptor de 12+ {media_perc:.0f} (presentacion, lamina 15: 30,160)\n", encoding="utf-8")
    print(ing.round(1).to_string())
    print(dm.to_string())


if __name__ == "__main__":
    main()
