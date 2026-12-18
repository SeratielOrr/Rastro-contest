"""Mins 1.0 (item 242): inseguridad por estado, tipo de lugar y persona con la ENVIPE (microdatos, INEGI).

Escribe en datos/mexico/tablas/ (solo agregados ponderados con FAC_ELE, con n_muestra):
  envipe2026_inseguridad_por_entidad.csv   por entidad: % inseguro en su estado, municipio y colonia; victimización personal 2025;
                                           % que dejó de comprar o vender por internet por miedo a fraude; dejó de salir de noche;
                                           confianza en vecinos (mucha o alguna)
  envipe2026_inseguridad_por_lugar.csv     lo mismo por lugar de los Mins (cdmx, ciudad_grande, ciudad_chica, rural)
  envipe2026_espacios_por_lugar.csv        % que se siente inseguro en 12 espacios (casa, trabajo, calle, escuela, mercado, centro
                                           comercial, banco, cajero, transporte público, automóvil, carretera, parque) por lugar
  envipe2026_habitos_por_grupo.csv         cambios de hábito (salir de noche, efectivo, tarjeta, comprar en línea, banca electrónica,
                                           visitar, comer fuera, centros comerciales) por lugar × sexo × tramo de edad × condición de actividad
  envipe2026_habitos_sin_sexo.csv          lo mismo sin el sexo: lugar × tramo × actividad (lo que usan los Mins)
  envipe2026_habitos_por_colonia.csv       lugar × tramo × actividad × colonia (insegura o segura): para sortear los hábitos de cada Min
  envipe2026_entidad_lugar.csv             entidad × lugar (inseguridad en la colonia y hábitos)
  envipe2026_efecto_inseguridad.csv        cambio de hábito según se sienta inseguro o no en su colonia, por lugar (diferencia de %)
Lugar: DOMINIO U (urbano, 100,000 hab. o más) en la entidad 09 = cdmx; U fuera de 09 = ciudad_grande; C (complemento urbano,
2,500 a 99,999) = ciudad_chica; R = rural. Igual que REPORTE-238 §1.
Comprobación: con la ENVIPE 2025 el % que percibe inseguro su estado debe dar 75.6 (boletín 33/25); si no, se detiene.
Uso: python datos/mexico/scripts/envipe_inseguridad.py
"""
import os, tempfile, hashlib, zipfile, subprocess
from pathlib import Path
import numpy as np
import pandas as pd

CACHE = Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos")) / "mins10"
SAL = Path(__file__).resolve().parents[1] / "tablas"
URL = "https://www.inegi.org.mx/contenidos/programas/envipe/{a}/microdatos/bd_envipe_{a}_csv.zip"
ESP = ["casa", "trabajo", "calle", "escuela", "mercado", "centro_comercial", "banco", "cajero", "transporte_publico", "automovil", "carretera", "parque"]
HAB = {"AP4_10_01": "dejo_salir_noche", "AP4_10_03": "dejo_visitar", "AP4_10_05": "dejo_transporte_publico", "AP4_10_06": "dejo_efectivo",
       "AP4_10_09": "dejo_caminar", "AP4_10_11": "dejo_comer_fuera", "AP4_10_12": "dejo_tarjeta", "AP4_10_14": "dejo_centros_comerciales",
       "AP4_10A_1": "dejo_comprar_en_linea", "AP4_10A_2": "dejo_banca_electronica", "AP4_10A_3": "dejo_comunicarse_internet"}
ACT = {1: "trabaja", 2: "trabaja", 3: "busca_trabajo", 4: "estudia", 5: "hogar", 6: "retiro", 7: "limitacion", 8: "otro"}

def bajar(a):
    CACHE.mkdir(parents=True, exist_ok=True)
    z = CACHE / f"bd_envipe_{a}_csv.zip"
    if not z.exists(): subprocess.run(["curl", "-sSL", "-A", "Mozilla/5.0", "-o", str(z), URL.format(a=a)], check=True)
    d = CACHE / f"bd_envipe_{a}_csv"
    if not (d / "TPer_Vic1.csv").exists():
        zipfile.ZipFile(z).extractall(d)
        for p in d.rglob("*.csv"):
            if p.parent != d: p.rename(d / p.name)
    return z, d

def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""): h.update(b)
    return h.hexdigest()

def leer(a):
    z, d = bajar(a)
    v1 = pd.read_csv(d / "TPer_Vic1.csv", dtype=str, encoding="latin-1", low_memory=False)
    v1.columns = [c.upper() for c in v1.columns]
    v2 = pd.read_csv(d / "TPer_Vic2.csv", dtype=str, encoding="latin-1", low_memory=False)
    v2.columns = [c.upper() for c in v2.columns]
    sd = pd.read_csv(d / "TSDem.csv", dtype=str, encoding="latin-1", low_memory=False)
    sd.columns = [c.upper() for c in sd.columns]
    vic = [c for c in v2.columns if c.startswith("AP7_3_")]
    v2 = v2[["ID_PER"] + vic]
    m = v1.merge(v2, on="ID_PER", how="left").merge(sd[["ID_PER", "AP3_8", "NIV"]], on="ID_PER", how="left")
    m["w"] = pd.to_numeric(m.FAC_ELE, errors="coerce")
    m = m[m.w > 0].copy()
    num = lambda c: pd.to_numeric(m[c], errors="coerce") if c in m.columns else pd.Series(np.nan, index=m.index)
    m["ent"] = m.CVE_ENT.str.zfill(2)
    m["lugar"] = np.where(m.DOMINIO == "U", np.where(m.ent == "09", "cdmx", "ciudad_grande"), np.where(m.DOMINIO == "C", "ciudad_chica", "rural"))
    m["edad"] = num("EDAD")
    m["tramo"] = pd.cut(m.edad, [17, 29, 59, 200], labels=["18-29", "30-59", "60+"]).astype(str)
    m["sexo"] = np.where(num("SEXO") == 1, "hombre", "mujer")
    m["actividad"] = num("AP3_8").map(ACT).fillna("otro")
    m["ins_estado"] = num("AP4_3_3") == 2
    m["ins_municipio"] = (num("AP4_3_2") == 2).astype(float)
    m["ins_colonia"] = num("AP4_3_1") == 2
    # Base del INEGI: todas las personas elegidas (incluye «no sabe / no responde»).
    m["valida_est"] = num("AP4_3_3").isin([1, 2, 9])
    m["valida_col"] = num("AP4_3_1").isin([1, 2, 9])
    m["victima"] = (m[vic].apply(pd.to_numeric, errors="coerce") == 1).any(axis=1)
    for i, e in enumerate(ESP, 1):
        c = num(f"AP4_4_{i:02d}"); m[f"ins_{e}"] = np.where(c.isin([1, 2]), (c == 2).astype(float), np.nan)
    for c, n in HAB.items():
        x = num(c); m[n] = np.where(x.isin([1, 2]), (x == 1).astype(float), np.nan)
    ct = num("AP5_2_1"); m["confia_vecinos"] = np.where(ct.isin([1, 2, 3, 4]), ct.isin([1, 2]).astype(float), np.nan)
    ct = num("AP5_2_2"); m["confia_companeros"] = np.where(ct.isin([1, 2, 3, 4]), ct.isin([1, 2]).astype(float), np.nan)
    return m, z

def pct(g, col, valida=None):
    x = g[col]; w = g.w
    ok = x.notna() if valida is None else g[valida]
    return round(100 * float((x[ok].astype(float) * w[ok]).sum() / w[ok].sum()), 1) if w[ok].sum() > 0 else np.nan

def resumen(g):
    o = {"n_muestra": len(g), "ins_estado": pct(g, "ins_estado", "valida_est"), "ins_municipio": pct(g, "ins_municipio"), "ins_colonia": pct(g, "ins_colonia", "valida_col"),
         "victima_2025": pct(g, "victima")}
    for n in HAB.values(): o[n] = pct(g, n)
    o["confia_vecinos"] = pct(g, "confia_vecinos"); o["confia_companeros"] = pct(g, "confia_companeros")
    return o

def main():
    m25, z25 = leer(2025)
    v = pct(m25, "ins_estado", "valida_est")
    print("ENVIPE 2025, % inseguro en su estado:", v, "(boletín 33/25: 75.6)")
    assert abs(v - 75.6) < 0.6, v
    m, z = leer(2026)
    nac = resumen(m)
    print("ENVIPE 2026 nacional:", nac)
    SAL.mkdir(exist_ok=True)
    ent = pd.DataFrame([{"cve_ent": e, "entidad": g.NOM_ENT.iloc[0], **resumen(g)} for e, g in m.groupby("ent")] + [{"cve_ent": "00", "entidad": "Nacional", **nac}])
    ent.to_csv(SAL / "envipe2026_inseguridad_por_entidad.csv", index=False)
    lug = pd.DataFrame([{"lugar": l, **resumen(g)} for l, g in m.groupby("lugar")])
    lug.to_csv(SAL / "envipe2026_inseguridad_por_lugar.csv", index=False)
    esp = pd.DataFrame([{"lugar": l, "n_muestra": len(g), **{e: pct(g, f"ins_{e}") for e in ESP}} for l, g in m.groupby("lugar")] + [{"lugar": "nacional", "n_muestra": len(m), **{e: pct(m, f"ins_{e}") for e in ESP}}])
    esp.to_csv(SAL / "envipe2026_espacios_por_lugar.csv", index=False)
    hab = []
    for (l, s, t, a), g in m.groupby(["lugar", "sexo", "tramo", "actividad"]):
        hab.append({"lugar": l, "sexo": s, "tramo": t, "actividad": a, "poco_dato": len(g) < 30, **resumen(g)})
    pd.DataFrame(hab).to_csv(SAL / "envipe2026_habitos_por_grupo.csv", index=False)
    # Sin leer el sexo (decisión de Alan para los Mins): lugar × tramo × actividad, y entidad × lugar.
    pd.DataFrame([{"lugar": l, "tramo": t, "actividad": a, "poco_dato": len(g) < 30, **resumen(g)} for (l, t, a), g in m.groupby(["lugar", "tramo", "actividad"])]).to_csv(SAL / "envipe2026_habitos_sin_sexo.csv", index=False)
    m["colonia"] = np.where(m.ins_colonia, "insegura", "segura")
    pd.DataFrame([{"lugar": l, "tramo": t, "actividad": a, "colonia": c, "poco_dato": len(g) < 30, **resumen(g)} for (l, t, a, c), g in m[m.valida_col].groupby(["lugar", "tramo", "actividad", "colonia"])]).to_csv(SAL / "envipe2026_habitos_por_colonia.csv", index=False)
    pd.DataFrame([{"cve_ent": e, "lugar": l, "poco_dato": len(g) < 30, **resumen(g)} for (e, l), g in m.groupby(["ent", "lugar"])]).to_csv(SAL / "envipe2026_entidad_lugar.csv", index=False)
    ef = []
    for l, g in list(m.groupby("lugar")) + [("nacional", m)]:
        si, no = g[g.valida_col & g.ins_colonia], g[g.valida_col & ~g.ins_colonia]
        for n in list(HAB.values()) + ["confia_vecinos"]:
            ef.append({"lugar": l, "habito": n, "pct_inseguro_colonia": pct(si, n), "pct_seguro_colonia": pct(no, n), "diferencia": round(pct(si, n) - pct(no, n), 1), "n_inseguro": len(si), "n_seguro": len(no)})
    pd.DataFrame(ef).to_csv(SAL / "envipe2026_efecto_inseguridad.csv", index=False)
    with open(SAL / "envipe2026_origen.txt", "w", encoding="utf-8") as f:
        f.write(f"ENVIPE 2026 microdatos: {URL.format(a=2026)}\nsha256: {sha(z)}\nENVIPE 2025 (comprobación): {URL.format(a=2025)}\nsha256: {sha(z25)}\n")
        f.write(f"Comprobación 2025: inseguro en su estado {v} % (boletín 33/25: 75.6 %)\nNacional 2026: {nac}\n")

if __name__ == "__main__":
    main()
