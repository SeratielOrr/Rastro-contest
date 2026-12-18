"""Mins 1.1 (item 242, agregado de Alan): zonas por estrato socioeconómico, seguridad por zona, canales y casos raros.

La «zona» es el ESTRATO socioeconómico de la manzana o UPM que publica el INEGI en las tres encuestas (1 bajo, 2 medio bajo,
3 medio alto, 4 alto), así que las tres tablas se pueden unir sin inventar un puente. Escribe solo tablas agregadas y ponderadas:
  enigh2024_zona_por_decil.csv        lugar × decil del hogar dentro del lugar → % de hogares en cada zona (ENIGH 2024, est_socio)
  enigh2024_zona_servicios.csv        lugar × zona → servicios de la vivienda, internet, escolaridad del jefe, ingreso por ocupado
                                      y mediana del hogar por decil (efecto de vecindario: mismo decil, distinta zona)
  enigh2024_casos_raros.csv           % de hogares del decil 10 nacional en zona baja y del decil 1 en zona alta, por lugar
  envipe2026_zona.csv                 lugar × zona → colonia insegura, víctima, hábitos, confianza en vecinos y policía
  envipe2026_resolucion_zona.csv      zona → denuncia, carpeta abierta, «no pasó nada», recuperó o reparación, trámite > 4 h,
                                      trato malo, no denunció por pérdida de tiempo o desconfianza (delitos, FAC_DEL)
  endutih2024_canales.csv             lugar × zona × tramo de edad → TV, radio, TV de paga, internet, WhatsApp, Facebook,
                                      YouTube, TikTok, Instagram, streaming (adultos 18+)
Cachés: %TEMP%/mx-datos/{enigh24, mins10/bd_envipe_2026_csv, endutih24} (los bajan enigh2024.py, envipe_inseguridad.py, endutih2024.py).
Uso: python datos/mexico/scripts/zonas_canales.py
"""
import os, sys, tempfile, hashlib
from pathlib import Path
import numpy as np
import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
SAL = RAIZ / "tablas"
C = Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos"))
ZONA = {"1": "1_bajo", "2": "2_medio_bajo", "3": "3_medio_alto", "4": "4_alto"}
LUG = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]
num = lambda s: pd.to_numeric(s, errors="coerce")


def wpct(x, w):
    ok = x.notna()
    return round(100 * float((x[ok] * w[ok]).sum() / w[ok].sum()), 1) if w[ok].sum() > 0 else np.nan


def wmed(x, w):
    ok = x.notna(); x, w = x[ok].to_numpy(), w[ok].to_numpy()
    if len(x) == 0: return np.nan
    o = np.argsort(x); c = np.cumsum(w[o]) / w.sum()
    return float(x[o][np.searchsorted(c, 0.5)])


def deciles(v, w):
    o = np.argsort(v.to_numpy()); c = np.cumsum(w.to_numpy()[o]) / w.sum()
    d = np.empty(len(v), dtype=int); d[o] = np.minimum(10, 1 + np.floor(c * 10 - 1e-9).astype(int))
    return d


def enigh():
    b = C / "enigh24"
    ch = pd.read_csv(b / "enigh2024_ns_concentradohogar_csv/concentradohogar.csv", dtype=str,
                     usecols=["folioviv", "foliohog", "ubica_geo", "tam_loc", "est_socio", "factor", "tot_integ", "ing_cor", "ingtrab", "ocupados", "educa_jefe"])
    vi = pd.read_csv(b / "enigh2024_ns_viviendas_csv/viviendas.csv", dtype=str, usecols=["folioviv", "drenaje", "agua_ent", "disp_elect", "mat_pisos"])
    ho = pd.read_csv(b / "enigh2024_ns_hogares_csv/hogares.csv", dtype=str, usecols=["folioviv", "foliohog", "conex_inte", "celular"])
    m = ch.merge(vi, on="folioviv", how="left").merge(ho, on=["folioviv", "foliohog"], how="left")
    m["w"] = num(m.factor); m["ing"] = num(m.ing_cor) / 3; m["ingtrab"] = num(m.ingtrab) / 3; m["ocup"] = num(m.ocupados)
    ent = m.ubica_geo.str[:2]
    m["lugar"] = np.where(ent == "09", "cdmx", m.tam_loc.map({"1": "ciudad_grande", "2": "ciudad_chica", "3": "ciudad_chica", "4": "rural"}))
    m["zona"] = m.est_socio.map(ZONA)
    m["decil_lugar"] = 0
    for l in LUG:
        k = m.lugar == l; m.loc[k, "decil_lugar"] = deciles(m.ing[k], m.w[k])
    m["decil_nacional"] = deciles(m.ing, m.w)
    # 1. zona por decil
    f = []
    for l in LUG + ["nacional"]:
        g0 = m if l == "nacional" else m[m.lugar == l]
        for d in range(1, 11):
            g = g0[g0.decil_lugar == d] if l != "nacional" else g0[g0.decil_nacional == d]
            r = {"lugar": l, "decil": d, "n_muestra": len(g)}
            for z in ZONA.values(): r[z] = round(100 * g.w[g.zona == z].sum() / g.w.sum(), 2)
            f.append(r)
    pd.DataFrame(f).to_csv(SAL / "enigh2024_zona_por_decil.csv", index=False)
    # 2. servicios y efecto de vecindario
    m["drenaje_red"] = (m.drenaje == "1").astype(float)
    m["agua_dentro"] = (m.agua_ent == "1").astype(float)
    m["piso_tierra"] = (m.mat_pisos == "1").astype(float)
    m["internet"] = (m.conex_inte == "1").astype(float)
    ej = num(m.educa_jefe); m["jefe_prepa_o_mas"] = (ej >= 7).astype(float)
    m["ing_por_ocupado"] = np.where(m.ocup > 0, m.ingtrab / m.ocup, np.nan)
    f = []
    for l in LUG + ["nacional"]:
        g0 = m if l == "nacional" else m[m.lugar == l]
        for z in ZONA.values():
            g = g0[g0.zona == z]
            if len(g) == 0: continue
            r = {"lugar": l, "zona": z, "n_muestra": len(g), "pct_hogares": round(100 * g.w.sum() / g0.w.sum(), 2),
                 "drenaje_red": wpct(g.drenaje_red, g.w), "agua_dentro": wpct(g.agua_dentro, g.w), "piso_tierra": wpct(g.piso_tierra, g.w),
                 "internet_hogar": wpct(g.internet, g.w), "jefe_prepa_o_mas": wpct(g.jefe_prepa_o_mas, g.w),
                 "mediana_ing_hogar": round(wmed(g.ing, g.w)), "mediana_ing_por_ocupado": round(wmed(pd.Series(g.ing_por_ocupado), g.w))}
            # mismo decil del lugar (4 a 7, el medio), distinta zona: efecto de vecindario
            gm = g[g.decil_lugar.between(4, 7)]
            r["mediana_ing_por_ocupado_deciles_4a7"] = round(wmed(pd.Series(gm.ing_por_ocupado), gm.w)) if len(gm) >= 30 else np.nan
            r["n_deciles_4a7"] = len(gm)
            f.append(r)
    pd.DataFrame(f).to_csv(SAL / "enigh2024_zona_servicios.csv", index=False)
    # 3. casos raros
    f = []
    for l in LUG + ["nacional"]:
        g = m if l == "nacional" else m[m.lugar == l]
        t10, t1 = g[g.decil_nacional == 10], g[g.decil_nacional == 1]
        f.append({"lugar": l, "n_muestra": len(g),
                  "pct_decil10_en_zona_baja": round(100 * t10.w[t10.zona == "1_bajo"].sum() / t10.w.sum(), 2) if len(t10) else np.nan,
                  "pct_decil1_en_zona_alta": round(100 * t1.w[t1.zona == "4_alto"].sum() / t1.w.sum(), 2) if len(t1) else np.nan,
                  "pct_hogares_decil10_y_zona_baja": round(100 * g.w[(g.decil_nacional == 10) & (g.zona == "1_bajo")].sum() / g.w.sum(), 3),
                  "pct_hogares_decil1_y_zona_alta": round(100 * g.w[(g.decil_nacional == 1) & (g.zona == "4_alto")].sum() / g.w.sum(), 3),
                  "n_decil10_zona_baja": int(((g.decil_nacional == 10) & (g.zona == "1_bajo")).sum()), "n_decil1_zona_alta": int(((g.decil_nacional == 1) & (g.zona == "4_alto")).sum())})
    pd.DataFrame(f).to_csv(SAL / "enigh2024_casos_raros.csv", index=False)
    return m


def envipe():
    d = C / "mins10" / "bd_envipe_2026_csv"
    v1 = pd.read_csv(d / "TPer_Vic1.csv", dtype=str, encoding="latin-1", low_memory=False); v1.columns = [c.upper() for c in v1.columns]
    v2 = pd.read_csv(d / "TPer_Vic2.csv", dtype=str, encoding="latin-1", low_memory=False); v2.columns = [c.upper() for c in v2.columns]
    vic = [c for c in v2.columns if c.startswith("AP7_3_")]
    m = v1.merge(v2[["ID_PER"] + vic], on="ID_PER", how="left")
    m["w"] = num(m.FAC_ELE); m = m[m.w > 0].copy()
    ent = m.CVE_ENT.str.zfill(2)
    m["lugar"] = np.where(m.DOMINIO == "U", np.where(ent == "09", "cdmx", "ciudad_grande"), np.where(m.DOMINIO == "C", "ciudad_chica", "rural"))
    m["zona"] = m.ESTRATO.map(ZONA)
    b = lambda c, si=1, validos=(1, 2): (lambda x: np.where(x.isin(validos), (x == si).astype(float), np.nan))(num(m[c]))
    m["ins_colonia"] = np.where(num(m.AP4_3_1).isin([1, 2, 9]), (num(m.AP4_3_1) == 2).astype(float), np.nan)
    m["victima"] = (m[vic].apply(num) == 1).any(axis=1).astype(float)
    m["dejo_comprar_en_linea"] = b("AP4_10A_1"); m["dejo_salir_noche"] = b("AP4_10_01")
    m["dejo_tarjeta"] = b("AP4_10_12")
    cv = num(m.AP5_2_1); m["confia_vecinos"] = np.where(cv.isin([1, 2, 3, 4]), cv.isin([1, 2]).astype(float), np.nan)
    # confianza en la policía preventiva municipal (AP5_4_02) y en el Ministerio Público (AP5_4_06), entre quienes la identifican
    for k, n in (("02", "confia_policia_municipal"), ("06", "confia_ministerio_publico")):
        x = num(m[f"AP5_4_{k}"]); m[n] = np.where(x.isin([1, 2, 3, 4]), x.isin([1, 2]).astype(float), np.nan)
    cols = ["ins_colonia", "victima", "dejo_comprar_en_linea", "dejo_salir_noche", "dejo_tarjeta", "confia_vecinos", "confia_policia_municipal", "confia_ministerio_publico"]
    f = []
    for l in LUG + ["nacional"]:
        g0 = m if l == "nacional" else m[m.lugar == l]
        for z in ZONA.values():
            g = g0[g0.zona == z]
            if len(g): f.append({"lugar": l, "zona": z, "n_muestra": len(g), **{c: wpct(g[c], g.w) for c in cols}})
    pd.DataFrame(f).to_csv(SAL / "envipe2026_zona.csv", index=False)
    # resolución, por delito
    t = pd.read_csv(d / "TMod_Vic.csv", dtype=str, encoding="latin-1", low_memory=False); t.columns = [c.upper() for c in t.columns]
    t["w"] = num(t.FAC_DEL); t = t[t.w > 0].copy(); t["zona"] = t.ESTRATO.map(ZONA)
    den = num(t.BP1_20); car = num(t.BP1_24); que = num(t.BP1_25); tie = num(t.BP1_27); tra = num(t.BP1_29); raz = num(t.BP1_23)
    t["denuncio"] = np.where(den.isin([1, 2]), (den == 1).astype(float), np.nan)
    t["carpeta"] = np.where(den == 1, np.where(car.isin([1, 2, 9]), (car == 1).astype(float), np.nan), np.nan)
    t["nada"] = np.where(car == 1, np.where(que.isin([1, 2, 3, 4, 5, 6, 7, 9]), (que == 6).astype(float), np.nan), np.nan)
    t["resuelto"] = np.where(car == 1, np.where(que.isin([1, 2, 3, 4, 5, 6, 7, 9]), que.isin([3, 4, 5]).astype(float), np.nan), np.nan)
    t["tramite_mas_4h"] = np.where(tie.isin([1, 2, 3, 4]), (tie == 4).astype(float), np.nan)
    t["trato_malo"] = np.where(tra.isin([1, 2, 3, 4]), tra.isin([3, 4]).astype(float), np.nan)
    t["no_denuncio_tiempo_o_desconfianza"] = np.where(den == 2, np.where(raz.between(1, 9), raz.isin([4, 5, 6, 8]).astype(float), np.nan), np.nan)
    cols = ["denuncio", "carpeta", "nada", "resuelto", "tramite_mas_4h", "trato_malo", "no_denuncio_tiempo_o_desconfianza"]
    f = [{"zona": z, "n_delitos": len(g), **{c: wpct(pd.Series(g[c]), g.w) for c in cols}} for z, g in t.groupby("zona")]
    f.append({"zona": "nacional", "n_delitos": len(t), **{c: wpct(pd.Series(t[c]), t.w) for c in cols}})
    pd.DataFrame(f).to_csv(SAL / "envipe2026_resolucion_zona.csv", index=False)
    return m, t


def endutih():
    d = C / "endutih24" / "conjunto_de_datos"
    us = pd.read_csv(d / "tr_endutih_usuarios_anual_2024.csv", dtype=str, encoding_errors="replace")
    ho = pd.read_csv(d / "tr_endutih_hogares_anual_2024.csv", dtype=str, encoding_errors="replace", usecols=["UPM", "VIV_SEL", "HOGAR", "P4_1_1", "P4_1_2", "P4_1_4", "P5_1", "P5_6"])
    m = us.merge(ho, on=["UPM", "VIV_SEL", "HOGAR"], how="left")
    m["w"] = num(m.FAC_PER); m["edad"] = num(m.EDAD); m = m[m.edad >= 18].copy()
    m["lugar"] = np.where(m.CVE_ENT.astype(str).str.zfill(2) == "09", "cdmx", m.TLOC.astype(str).map({"1": "ciudad_grande", "2": "ciudad_chica", "3": "ciudad_chica", "4": "rural"}))
    m["zona"] = m.ESTRATO.astype(str).map(ZONA)
    m["tramo"] = pd.cut(m.edad, [17, 29, 59, 200], labels=["18-29", "30-59", "60+"]).astype(str)
    s = lambda c: (m[c] == "1").astype(float)
    m["tv"] = ((m.P4_1_2 == "1") | (m.P4_1_4 == "1")).astype(float); m["radio"] = s("P4_1_1"); m["tv_paga"] = s("P5_1"); m["streaming_hogar"] = s("P5_6")
    m["internet"] = s("P7_1")
    for c, n in (("P7_16_6", "whatsapp"), ("P7_16_1", "facebook"), ("P7_16_7", "youtube"), ("P7_16_10", "tiktok"), ("P7_16_3", "instagram"), ("P7_16_9", "messenger")): m[n] = s(c)
    cols = ["tv", "radio", "tv_paga", "streaming_hogar", "internet", "whatsapp", "facebook", "youtube", "tiktok", "instagram", "messenger"]
    f = []
    for l in LUG + ["nacional"]:
        g0 = m if l == "nacional" else m[m.lugar == l]
        for z in list(ZONA.values()) + ["todas"]:
            g1 = g0 if z == "todas" else g0[g0.zona == z]
            for tr in ["18-29", "30-59", "60+", "18+"]:
                g = g1 if tr == "18+" else g1[g1.tramo == tr]
                if len(g): f.append({"lugar": l, "zona": z, "tramo": tr, "n_muestra": len(g), **{c: wpct(g[c], g.w) for c in cols}})
    pd.DataFrame(f).to_csv(SAL / "endutih2024_canales.csv", index=False)
    return m


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    m = enigh(); e, t = envipe(); u = endutih()
    o = SAL / "zonas_canales_origen.txt"
    o.write_text("Mins 1.1 · zonas_canales.py. Zona = ESTRATO socioeconómico de la UPM (INEGI), 1 bajo … 4 alto, en ENIGH 2024 (est_socio), ENVIPE 2026 (ESTRATO) y ENDUTIH 2024 (ESTRATO).\n"
                 f"ENIGH 2024 hogares: {len(m)}; ENVIPE 2026 personas: {len(e)}, delitos: {len(t)}; ENDUTIH 2024 usuarios 18+: {len(u)}.\n"
                 "Comprobaciones: ver BITACORA (zona baja 15.6 % de hogares ENIGH; colonia insegura nacional ENVIPE 35.9 %; WhatsApp nacional 18+).\n", encoding="utf-8")
    for p in ["enigh2024_zona_por_decil", "enigh2024_zona_servicios", "enigh2024_casos_raros", "envipe2026_zona", "envipe2026_resolucion_zona", "endutih2024_canales"]:
        print("==", p); print(pd.read_csv(SAL / f"{p}.csv").query("lugar == 'nacional'" if p not in ("envipe2026_resolucion_zona",) else "zona == zona").to_string()[:3000])


if __name__ == "__main__":
    main()