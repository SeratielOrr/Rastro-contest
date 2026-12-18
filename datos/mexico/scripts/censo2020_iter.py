"""Censo 2020 (ITER, INEGI): resume por tamaño de lugar.

Descarga el ITER nacional (36 MB zip, 150 MB csv; no se sube a git) a una carpeta de caché
y escribe tablas agregadas en datos/mexico/tablas/censo2020_*.csv.

Lugares (definición de este repo, ver REPORTE-238):
  cdmx          entidad 09 completa (las 16 alcaldías; 99 % urbana)
  ciudad_grande localidades de 100,000 habitantes o más fuera de la entidad 09
  ciudad_chica  localidades de 2,500 a 99,999 habitantes fuera de la entidad 09
  rural         localidades de menos de 2,500 habitantes fuera de la entidad 09
Las localidades de una y dos viviendas aparecen una por una con datos reservados («*»): cuentan en la
población (rural) pero no en los cocientes. Las filas 9998 y 9999 son su suma repetida y se excluyen.

Uso: python datos/mexico/scripts/censo2020_iter.py   (caché: MX_CACHE o %TEMP%/mx-datos)
"""
import hashlib, os, sys, tempfile, urllib.request, zipfile
from pathlib import Path
import pandas as pd

URL = "https://www.inegi.org.mx/contenidos/programas/ccpv/2020/datosabiertos/iter/iter_00_cpv2020_csv.zip"
RAIZ = Path(__file__).resolve().parents[1]
SAL = RAIZ / "tablas"
CACHE = Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos"))
LUGARES = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]


def bajar():
    CACHE.mkdir(parents=True, exist_ok=True)
    z = CACHE / "iter_00_cpv2020_csv.zip"
    if not z.exists():
        req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req) as r, open(z, "wb") as f:
            f.write(r.read())
    csv = CACHE / "iter" / "iter_00_cpv2020" / "conjunto_de_datos" / "conjunto_de_datos_iter_00CSV20.csv"
    if not csv.exists():
        zipfile.ZipFile(z).extractall(CACHE / "iter")
    return z, csv


def lugar(r):
    if r.ENTIDAD == "09":
        return "cdmx"
    t = r.tam
    if t >= 11:
        return "ciudad_grande"
    if t >= 5:
        return "ciudad_chica"
    return "rural"


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    z, csv = bajar()
    df = pd.read_csv(csv, dtype=str, encoding="utf-8")
    # Filas de localidad: las que traen TAMLOC (los totales y las filas 9998/9999 traen «*»).
    loc = df[df.TAMLOC != "*"].copy()
    loc["tam"] = loc.TAMLOC.astype(int)
    loc["lugar"] = loc.apply(lugar, axis=1)
    num = [c for c in df.columns[9:] if c not in ("TAMLOC",)]
    for c in num:
        loc[c] = pd.to_numeric(loc[c], errors="coerce")  # "*" (reservado) y "N/D" → NaN
    tot_nac = int(pd.to_numeric(df.loc[(df.ENTIDAD == "00") & (df.LOC == "0000"), "POBTOT"]).iloc[0])
    assert int(loc.POBTOT.sum()) == tot_nac, (int(loc.POBTOT.sum()), tot_nac)
    ok = loc[loc.P_18YMAS.notna()]  # localidades con datos completos (no reservados)
    SAL.mkdir(parents=True, exist_ok=True)
    g = loc.groupby("lugar")
    go = ok.groupby("lugar")

    # 1. Población y localidades
    pob = pd.DataFrame({
        "poblacion": g.POBTOT.sum(),
        "localidades": g.size(),
        "poblacion_con_detalle": go.POBTOT.sum(),
    }).reindex(LUGARES)
    pob["adultos_18_mas"] = (pob.poblacion * go.P_18YMAS.sum() / go.POBTOT.sum()).round().astype(int)
    pob.loc["nacional"] = pob.sum()
    pob["pct_poblacion"] = (100 * pob.poblacion / tot_nac).round(2)
    pob.to_csv(SAL / "censo2020_poblacion_por_lugar.csv", encoding="utf-8")

    # 2. Edad (quinquenios) y sexo, solo 15+ para que sirva a Mins adultos y también 0-14 como menores
    grupos = ["0A4","5A9","10A14","15A19","20A24","25A29","30A34","35A39","40A44","45A49","50A54","55A59","60A64","65A69","70A74","75A79","80A84","85YMAS"]
    filas = []
    for lg, d in list(go) + [("nacional", ok)]:
        for gr in grupos:
            m, h = d[f"P_{gr}_M"].sum(), d[f"P_{gr}_F"].sum()
            filas.append({"lugar": lg, "edad": gr.replace("A", "-").replace("-YM-S", "+").replace("85YM-S","85+"), "hombres": int(m), "mujeres": int(h)})
    ed = pd.DataFrame(filas)
    ed["edad"] = ed.edad.str.replace("85YM-S", "85+")
    ed["total"] = ed.hombres + ed.mujeres
    ed["pct_del_lugar"] = (100 * ed.total / ed.groupby("lugar").total.transform("sum")).round(3)
    ed["pct_mujeres"] = (100 * ed.mujeres / ed.total).round(2)
    ed.to_csv(SAL / "censo2020_edad_sexo_por_lugar.csv", index=False, encoding="utf-8")

    # 3. Indicadores (porcentajes) por lugar, sobre localidades con detalle
    def pct(a, b):
        return lambda d: 100 * d[a].sum() / d[b].sum()
    def prom(a, w):
        return lambda d: (d[a] * d[w]).sum() / d[w].sum()
    ind = {
        "pct_mujeres": pct("POBFEM", "POBTOT"),
        "pct_18_mas": pct("P_18YMAS", "POBTOT"),
        "pct_60_mas": pct("P_60YMAS", "POBTOT"),
        "pct_0_14": pct("POB0_14", "POBTOT"),
        "escolaridad_promedio_anios_15mas": prom("GRAPROES", "P_15YMAS"),
        "pct_15mas_sin_escolaridad": pct("P15YM_SE", "P_15YMAS"),
        "pct_15mas_analfabeta": pct("P15YM_AN", "P_15YMAS"),
        "pct_15mas_basica_incompleta": lambda d: 100 * (d.P15YM_SE + d.P15PRI_IN + d.P15PRI_CO + d.P15SEC_IN).sum() / d.P_15YMAS.sum(),
        "pct_18mas_posbasica": pct("P18YM_PB", "P_18YMAS"),
        "pct_18_24_asiste_escuela": pct("P18A24A", "P_18A24"),
        "pct_12mas_pea": pct("PEA", "P_12YMAS"),
        "pct_mujeres12mas_pea": pct("PEA_F", "P_12YMAS_F"),
        "pct_hombres12mas_pea": pct("PEA_M", "P_12YMAS_M"),
        "pct_pea_desocupada": pct("PDESOCUP", "PEA"),
        "pct_sin_afiliacion_salud": pct("PSINDER", "POBTOT"),
        "pct_afiliados_imss": pct("PDER_IMSS", "POBTOT"),
        "pct_afiliados_issste": lambda d: 100 * (d.PDER_ISTE + d.PDER_ISTEE).sum() / d.POBTOT.sum(),
        "pct_afiliados_insabi_imssbienestar": lambda d: 100 * (d.PDER_SEGP + d.PDER_IMSSB).sum() / d.POBTOT.sum(),
        "pct_afiliados_privado": pct("PAFIL_IPRIV", "POBTOT"),
        "pct_12mas_soltera": pct("P12YM_SOLT", "P_12YMAS"),
        "pct_12mas_casada_unida": pct("P12YM_CASA", "P_12YMAS"),
        "pct_12mas_separada_viuda": pct("P12YM_SEPA", "P_12YMAS"),
        "pct_catolica": pct("PCATOLICA", "POBTOT"),
        "pct_protestante_evangelica": pct("PRO_CRIEVA", "POBTOT"),
        "pct_sin_religion": pct("PSIN_RELIG", "POBTOT"),
        "pct_3mas_lengua_indigena": pct("P3YM_HLI", "P_3YMAS"),
        "pct_afromexicana": pct("POB_AFRO", "POBTOT"),
        "pct_con_discapacidad": pct("PCON_DISC", "POBTOT"),
        "hogares": lambda d: d.TOTHOG.sum(),
        "personas_por_hogar": lambda d: d.POBHOG.sum() / d.TOTHOG.sum(),
        "pct_hogares_jefa_mujer": pct("HOGJEF_F", "TOTHOG"),
        "ocupantes_por_cuarto": prom("PRO_OCUP_C", "TVIVPARHAB"),
        "pct_viv_piso_tierra": pct("VPH_PISOTI", "VIVPARH_CV"),
        "pct_viv_un_cuarto": pct("VPH_1CUART", "VIVPARH_CV"),
        "pct_viv_sin_agua_entubada": pct("VPH_AGUAFV", "VIVPARH_CV"),
        "pct_viv_sin_drenaje": pct("VPH_NODREN", "VIVPARH_CV"),
        "pct_viv_auto": pct("VPH_AUTOM", "VIVPARH_CV"),
        "pct_viv_moto": pct("VPH_MOTO", "VIVPARH_CV"),
        "pct_viv_refrigerador": pct("VPH_REFRI", "VIVPARH_CV"),
        "pct_viv_lavadora": pct("VPH_LAVAD", "VIVPARH_CV"),
        "pct_viv_tv": pct("VPH_TV", "VIVPARH_CV"),
        "pct_viv_radio": pct("VPH_RADIO", "VIVPARH_CV"),
        "pct_viv_computadora": pct("VPH_PC", "VIVPARH_CV"),
        "pct_viv_celular": pct("VPH_CEL", "VIVPARH_CV"),
        "pct_viv_internet": pct("VPH_INTER", "VIVPARH_CV"),
        "pct_viv_tv_paga": pct("VPH_STVP", "VIVPARH_CV"),
        "pct_viv_streaming_paga": pct("VPH_SPMVPI", "VIVPARH_CV"),
        "pct_viv_sin_tic": pct("VPH_SINTIC", "VIVPARH_CV"),
    }
    t = pd.DataFrame({lg: {k: f(d) for k, f in ind.items()} for lg, d in list(go) + [("nacional", ok)]})[LUGARES + ["nacional"]]
    t.round(3).to_csv(SAL / "censo2020_indicadores_por_lugar.csv", encoding="utf-8")

    # 4. Ciudades grandes: lista (para muestrear «ciudad grande» con nombres de lugar, no de personas)
    cg = loc[loc.lugar == "ciudad_grande"][["ENTIDAD", "NOM_ENT", "MUN", "NOM_MUN", "LOC", "NOM_LOC", "POBTOT", "GRAPROES", "VPH_INTER", "VIVPARH_CV"]].copy()
    cg["pct_viv_internet"] = (100 * cg.VPH_INTER / cg.VIVPARH_CV).round(1)
    cg.drop(columns=["VPH_INTER", "VIVPARH_CV"]).sort_values("POBTOT", ascending=False).to_csv(SAL / "censo2020_ciudades_grandes.csv", index=False, encoding="utf-8")

    # 5. Ciudad de México por alcaldía (para muestrear la CDMX sola). Totales municipales del ITER (LOC 0000).
    al = df[(df.ENTIDAD == "09") & (df.LOC == "0000") & (df.MUN != "000")].copy()
    for c in num:
        al[c] = pd.to_numeric(al[c], errors="coerce")
    alc = pd.DataFrame({
        "alcaldia": al.NOM_MUN, "poblacion": al.POBTOT, "adultos_18_mas": al.P_18YMAS,
        "pct_de_cdmx": (100 * al.POBTOT / al.POBTOT.sum()).round(2),
        "escolaridad_promedio": al.GRAPROES, "pct_60_mas": (100 * al.P_60YMAS / al.POBTOT).round(1),
        "personas_por_hogar": (al.POBHOG / al.TOTHOG).round(2),
        "pct_viv_internet": (100 * al.VPH_INTER / al.VIVPARH_CV).round(1), "pct_viv_auto": (100 * al.VPH_AUTOM / al.VIVPARH_CV).round(1),
        "pct_viv_computadora": (100 * al.VPH_PC / al.VIVPARH_CV).round(1), "pct_sin_afiliacion": (100 * al.PSINDER / al.POBTOT).round(1),
        "pct_afiliados_privado": (100 * al.PAFIL_IPRIV / al.POBTOT).round(1),
    }).sort_values("poblacion", ascending=False)
    alc.to_csv(SAL / "censo2020_cdmx_alcaldias.csv", index=False, encoding="utf-8")

    sha = hashlib.sha256(z.read_bytes()).hexdigest()
    (SAL / "censo2020_origen.txt").write_text(f"url={URL}\nsha256_zip={sha}\npoblacion_nacional={tot_nac}\n", encoding="utf-8")
    print(pob.to_string()); print(t.round(2).to_string())


if __name__ == "__main__":
    main()
