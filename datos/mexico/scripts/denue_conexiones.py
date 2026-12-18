"""Mins 1.0 (item 242): negocios, escuelas, farmacias y centros de trabajo con el DENUE (INEGI, corte 25-nov-2026).

Escribe en datos/mexico/tablas/ (solo conteos agregados; ningún nombre ni domicilio):
  denue2026_sector_tamano_lugar.csv    establecimientos por sector SCIAN (2 dígitos), estrato de personal ocupado (1..7) y lugar,
                                       con personal ocupado estimado (punto medio del estrato)
  denue2026_tipos_clave.csv            conteo y tamaño de tipos que unen a los Mins: escuelas por nivel, farmacias, tiendas de abarrotes,
                                       mercados y supermercados, consultorios, restaurantes y loncherías, bancos, gobierno
  denue2026_resumen.csv                totales nacionales y por lugar, establecimientos por 1,000 adultos (Censo 2020)
Lugar: entidad 09 = cdmx; resto por tamaño de la localidad del Censo 2020 (ITER, TAMLOC): >= 100,000 ciudad_grande,
2,500 a 99,999 ciudad_chica, < 2,500 rural (igual que censo2020_iter.py).
Uso: python datos/mexico/scripts/denue_conexiones.py
"""
import io, os, csv, sys, tempfile, hashlib, zipfile, subprocess
from pathlib import Path
import pandas as pd
sys.path.insert(0, str(Path(__file__).parent))
import censo2020_iter as C

CACHE = Path(os.environ.get("MX_CACHE", Path(tempfile.gettempdir()) / "mx-datos")) / "mins10" / "denue"
SAL = Path(__file__).resolve().parents[1] / "tablas"
URL = "https://www.inegi.org.mx/contenidos/masiva/denue/denue_00_{s}_csv.zip"
SECS = ["11", "21", "22", "23", "31-33", "43", "46111", "46112-46311", "46321-46531", "46591-46911", "48-49", "51", "52", "53", "54", "55", "56",
        "61", "62", "71", "72_1", "72_2", "81_1", "81_2", "93"]
MID = {1: 3, 2: 8, 3: 20.5, 4: 40.5, 5: 75.5, 6: 175.5, 7: 400}
# Tipos que conectan Mins (códigos SCIAN 2018 de 6 dígitos o prefijos)
TIPOS = {"escuela_preescolar": ("611111", "611112"), "escuela_primaria": ("611121", "611122"), "escuela_secundaria": ("611131", "611132", "611141", "611142"),
         "escuela_media_superior": ("611151", "611152", "611161", "611162"), "escuela_superior": ("611311", "611312"), "escuela_varios_niveles": ("611171", "611172"),
         "farmacia": ("464111", "464112"), "abarrotes": ("461110",), "supermercado": ("462111",), "minisuper": ("462112",),
         "comercio_alimentos_menudeo": ("4611",), "consultorio_medico": ("6211",), "hospital": ("622",), "restaurante_loncheria": ("7225",),
         "banco": ("5221",), "gobierno": ("93",), "estetica_y_cuidado_personal": ("8121",), "taller_reparacion": ("8111",), "iglesia_y_asociaciones": ("813",)}

def lugar_de_loc():
    _, f = C.bajar()
    df = pd.read_csv(f, dtype=str, encoding="utf-8", usecols=["ENTIDAD", "MUN", "LOC", "TAMLOC", "P_18YMAS"])
    loc = df[df.TAMLOC != "*"].copy(); loc["tam"] = loc.TAMLOC.astype(int); loc["lugar"] = loc.apply(C.lugar, axis=1)
    loc["adultos"] = pd.to_numeric(loc.P_18YMAS, errors="coerce").fillna(0)
    return {(e, m, l): g for e, m, l, g in zip(loc.ENTIDAD, loc.MUN, loc.LOC, loc.lugar)}, loc.groupby("lugar").adultos.sum()

def main():
    sys.stdout.reconfigure(encoding="utf-8")
    CACHE.mkdir(parents=True, exist_ok=True)
    mapa, adultos = lugar_de_loc()
    filas, sin_loc, shas = [], 0, {}
    tipos = []
    for s in SECS:
        z = CACHE / f"denue_00_{s}_csv.zip"
        if not z.exists(): subprocess.run(["curl", "-sSL", "-A", "Mozilla/5.0", "-o", str(z), URL.format(s=s)], check=True)
        h = hashlib.sha256(z.read_bytes()).hexdigest(); shas[s] = h
        zf = zipfile.ZipFile(z)
        nombre = [n for n in zf.namelist() if n.startswith("conjunto_de_datos/") and n.endswith(".csv")]
        for n in nombre:
            df = pd.read_csv(io.TextIOWrapper(zf.open(n), encoding="latin-1"), dtype=str, usecols=lambda c: c.upper() in ("CODIGO_ACT", "PER_OCU", "CVE_ENT", "CVE_MUN", "CVE_LOC"))
            df.columns = [c.lower() for c in df.columns]
            df["estrato"] = df.per_ocu.str.strip().str.split(" ").str[0].map({"0": 1, "6": 2, "11": 3, "31": 4, "51": 5, "101": 6, "251": 7}).fillna(0).astype(int)
            df["lugar"] = [("cdmx" if e == "09" else mapa.get((e, m, l))) for e, m, l in zip(df.cve_ent, df.cve_mun, df.cve_loc)]
            sin_loc += int(df.lugar.isna().sum())
            df["lugar"] = df.lugar.fillna("sin_localidad")
            df["sector"] = df.codigo_act.str[:2].replace({"32": "31", "33": "31", "49": "48", "45": "46"})
            filas.append(df.groupby(["sector", "estrato", "lugar"]).size().rename("establecimientos").reset_index())
            for t, pref in TIPOS.items():
                g = df[df.codigo_act.str.startswith(pref)]
                if len(g): tipos.append(g.groupby(["lugar", "estrato"]).size().rename("n").reset_index().assign(tipo=t))
        print(s, "ok")
    a = pd.concat(filas).groupby(["sector", "estrato", "lugar"]).establecimientos.sum().reset_index()
    a["personal_estimado"] = a.estrato.map(MID).fillna(0) * a.establecimientos
    a.to_csv(SAL / "denue2026_sector_tamano_lugar.csv", index=False)
    t = pd.concat(tipos).groupby(["tipo", "lugar", "estrato"]).n.sum().reset_index()
    t["personal_estimado"] = t.estrato.map(MID).fillna(0) * t.n
    t.to_csv(SAL / "denue2026_tipos_clave.csv", index=False)
    r = a.groupby("lugar").agg(establecimientos=("establecimientos", "sum"), personal_estimado=("personal_estimado", "sum")).reset_index()
    r["adultos_censo2020"] = r.lugar.map(adultos)
    r["por_mil_adultos"] = (1000 * r.establecimientos / r.adultos_censo2020).round(1)
    tot = a.establecimientos.sum()
    r.loc[len(r)] = ["nacional", tot, a.personal_estimado.sum(), adultos.sum(), round(1000 * tot / adultos.sum(), 1)]
    r.to_csv(SAL / "denue2026_resumen.csv", index=False)
    print(r.to_string()); print("sin localidad en el Censo 2020:", sin_loc)
    # Comprobación: el DENUE nacional tiene del orden de 5.5 a 6.5 millones de establecimientos activos.
    assert 5.0e6 < tot < 7.5e6, tot
    with open(SAL / "denue2026_origen.txt", "w", encoding="utf-8") as f:
        f.write("DENUE (INEGI), descarga masiva por sector, diccionario fechado 25/11/2026: " + URL + "\n")
        for s, h in shas.items(): f.write(f"{s} {h}\n")
        f.write(f"total {tot}; sin localidad del Censo 2020 (localidades nuevas): {sin_loc}\n")

if __name__ == "__main__":
    main()
