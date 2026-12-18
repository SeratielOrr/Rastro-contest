"""PREP 2024 (INE): voto a la Presidencia por tipo de lugar. Datos agregados por casilla (sin datos de personas).

Se descarga el corte final del PREP (3-jun-2024 20:05, 93 % de actas contabilizadas) a la caché; en git quedan sumas.
El INE solo marca la casilla como urbana o no urbana; no trae el tamaño de la localidad. Por eso aquí los lugares son:
  cdmx (entidad 09), urbana (resto del país) y no_urbana (resto del país). También se resume por entidad.
Los votos de coalición sin partido se asignan a la candidatura (catálogo PRES_CANDIDATURAS_2024.csv).
Uso: python datos/mexico/scripts/prep2024.py   (caché: MX_CACHE o %TEMP%/mx-datos)
"""
import hashlib, io, os, sys, tempfile, urllib.request, zipfile
from pathlib import Path
import pandas as pd

URL = "https://prep2024.ine.mx/publicacion/nacional/assets/20240603_2005_PREP.zip"
RAIZ = Path(__file__).resolve().parents[1]
SAL = RAIZ / "tablas"
CACHE = Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos"))
SHEINBAUM = ["PVEM", "PT", "MORENA", "PVEM_PT_MORENA", "PVEM_PT", "PVEM_MORENA", "PT_MORENA"]
GALVEZ = ["PAN", "PRI", "PRD", "PAN-PRI-PRD", "PAN-PRI", "PAN-PRD", "PRI-PRD"]
MAYNEZ = ["MC"]
OTROS = ["NO_REGISTRADAS", "NULOS"]


def bajar():
    CACHE.mkdir(parents=True, exist_ok=True)
    z = CACHE / "prep2024.zip"
    if not z.exists():
        req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req) as r, open(z, "wb") as f:
            f.write(r.read())
    externo = zipfile.ZipFile(z)
    interno = zipfile.ZipFile(io.BytesIO(externo.read(next(n for n in externo.namelist() if n.endswith("_PRES.zip")))))
    texto = interno.read(next(n for n in interno.namelist() if n.endswith("PRES_2024.csv"))).decode("utf-8", errors="replace")
    return z, texto


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    z, texto = bajar()
    lineas = texto.splitlines()
    i = next(k for k, l in enumerate(lineas) if l.startswith("CLAVE_CASILLA"))
    df = pd.read_csv(io.StringIO("\n".join(lineas[i:])), dtype=str)
    df = df[(df.CONTABILIZADA == "1") & (df.TIPO_CASILLA.isin(["B", "C", "E", "S"]))].copy()
    cols = SHEINBAUM + GALVEZ + MAYNEZ + OTROS + ["LISTA_NOMINAL"]
    for c in cols:
        df[c] = pd.to_numeric(df[c], errors="coerce").fillna(0)
    df["sheinbaum"] = df[SHEINBAUM].sum(axis=1)
    df["galvez"] = df[GALVEZ].sum(axis=1)
    df["maynez"] = df[MAYNEZ].sum(axis=1)
    df["nulos_otros"] = df[OTROS].sum(axis=1)
    df["total"] = df.sheinbaum + df.galvez + df.maynez + df.nulos_otros
    df["ent"] = pd.to_numeric(df.ID_ENTIDAD)
    df["lugar"] = df.apply(lambda r: "cdmx" if r.ent == 9 else ("urbana" if r.UBICACION_CASILLA == "1" else "no_urbana"), axis=1)

    def resumen(g):
        s = g[["sheinbaum", "galvez", "maynez", "nulos_otros", "total"]].sum()
        ln = g.loc[g.TIPO_CASILLA != "S", "LISTA_NOMINAL"].sum()
        tot_sin_s = g.loc[g.TIPO_CASILLA != "S", "total"].sum()
        return pd.Series({"casillas": len(g), "lista_nominal": int(ln), "votos": int(s.total),
                          "pct_participacion": 100 * tot_sin_s / ln,
                          "pct_sheinbaum": 100 * s.sheinbaum / s.total, "pct_galvez": 100 * s.galvez / s.total,
                          "pct_maynez": 100 * s.maynez / s.total, "pct_nulos_no_registrados": 100 * s.nulos_otros / s.total})
    por_lugar = pd.concat([df.groupby("lugar").apply(resumen).reindex(["cdmx", "urbana", "no_urbana"]), resumen(df).to_frame("nacional").T])
    por_lugar.round(2).to_csv(SAL / "prep2024_presidencia_por_lugar.csv", encoding="utf-8")
    ent = df.groupby(["ent", "ENTIDAD"]).apply(resumen).reset_index()
    ent.round(2).to_csv(SAL / "prep2024_presidencia_por_entidad.csv", index=False, encoding="utf-8")
    # Dispersión por sección: qué tan homogéneo es el voto dentro de cada tipo de lugar (para sortear la preferencia por barrio)
    sec = df.groupby(["ent", "SECCION", "lugar"])[["sheinbaum", "galvez", "maynez", "total"]].sum().reset_index()
    sec = sec[sec.total >= 50]
    sec["p_s"] = sec.sheinbaum / sec.total
    q = sec.groupby("lugar").p_s.describe(percentiles=[0.1, 0.25, 0.5, 0.75, 0.9])
    q.loc["nacional"] = sec.p_s.describe(percentiles=[0.1, 0.25, 0.5, 0.75, 0.9])
    q.round(3).to_csv(SAL / "prep2024_dispersion_seccion_sheinbaum.csv", encoding="utf-8")
    sha = hashlib.sha256(z.read_bytes()).hexdigest()
    (SAL / "prep2024_origen.txt").write_text(f"url={URL}\nsha256_zip={sha}\ncorte=03/06/2024 20:05 (UTC-6), actas contabilizadas 93.18 %\n"
        "referencia oficial (computos distritales): Sheinbaum 59.76 %, Galvez 27.45 %, Maynez 10.32 % de la votacion total emitida\n", encoding="utf-8")
    print(por_lugar.round(2).to_string()); print(q.round(3).to_string())


if __name__ == "__main__":
    main()
