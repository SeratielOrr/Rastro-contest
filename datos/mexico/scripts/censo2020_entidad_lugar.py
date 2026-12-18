"""Mins 1.0 (item 242): adultos por entidad y lugar (Censo 2020, ITER) para sortear el estado de cada Min dentro de su lugar.
Escribe datos/mexico/tablas/censo2020_adultos_entidad_lugar.csv. Uso: python datos/mexico/scripts/censo2020_entidad_lugar.py
"""
import sys
from pathlib import Path
import pandas as pd
sys.path.insert(0, str(Path(__file__).parent))
import censo2020_iter as C

def main():
    sys.stdout.reconfigure(encoding="utf-8")
    _, f = C.bajar()
    df = pd.read_csv(f, dtype=str, encoding="utf-8", usecols=["ENTIDAD", "NOM_ENT", "MUN", "LOC", "TAMLOC", "POBTOT", "P_18YMAS"])
    loc = df[df.TAMLOC != "*"].copy(); loc["tam"] = loc.TAMLOC.astype(int); loc["lugar"] = loc.apply(C.lugar, axis=1)
    for c in ("POBTOT", "P_18YMAS"): loc[c] = pd.to_numeric(loc[c], errors="coerce")
    ok = loc[loc.P_18YMAS.notna()]
    # Adultos: población total × proporción de 18+ de las localidades con detalle (igual que censo2020_iter.py).
    pob = loc.groupby(["ENTIDAD", "NOM_ENT", "lugar"]).POBTOT.sum()
    r = (ok.groupby(["ENTIDAD", "NOM_ENT", "lugar"]).P_18YMAS.sum() / ok.groupby(["ENTIDAD", "NOM_ENT", "lugar"]).POBTOT.sum())
    t = (pob * r).round().rename("adultos").reset_index()
    t["pct_del_lugar"] = (100 * t.adultos / t.groupby("lugar").adultos.transform("sum")).round(3)
    t.to_csv(Path(__file__).resolve().parents[1] / "tablas" / "censo2020_adultos_entidad_lugar.csv", index=False)
    print(t.groupby("lugar").adultos.sum())

if __name__ == "__main__":
    main()
