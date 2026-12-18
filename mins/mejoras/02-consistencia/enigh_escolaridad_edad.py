"""P1 · 02 · ENIGH 2024: escolaridad de adultos por tramo de edad × lugar (misma definición que datos/mexico/scripts/enigh2024.py).
Lee los microdatos de una caché fuera del repo (MX_CACHE o %TEMP%/opencode/p1) y escribe solo la tabla agregada aquí.
Uso: python mins/mejoras/02-consistencia/enigh_escolaridad_edad.py <carpeta con poblacion.csv y concentradohogar.csv>"""
import sys
from pathlib import Path
import numpy as np, pandas as pd
src = Path(sys.argv[1]); out = Path(__file__).resolve().parent / "enigh2024_escolaridad_por_edad_lugar.csv"
num = lambda s: pd.to_numeric(s, errors="coerce")
ch = pd.read_csv(src / "concentradohogar.csv", dtype=str, usecols=["folioviv", "foliohog", "ubica_geo", "tam_loc"])
ch["lugar"] = np.where(ch.ubica_geo.str[:2] == "09", "cdmx", ch.tam_loc.map({"1": "ciudad_grande", "2": "ciudad_chica", "3": "ciudad_chica", "4": "rural"}))
po = pd.read_csv(src / "poblacion.csv", dtype=str, usecols=["folioviv", "foliohog", "parentesco", "edad", "nivelaprob", "gradoaprob", "antec_esc", "factor"])
po = po[~po.parentesco.str[:1].isin(["4", "7"])]
po["edad"] = num(po.edad); po["factor"] = num(po.factor)
po = po.merge(ch[["folioviv", "foliohog", "lugar"]], on=["folioviv", "foliohog"])
ad = po[po.edad >= 18].copy()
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
ad["tramo"] = pd.cut(ad.edad, [17, 19, 21, 24, 29, 44, 59, 200], labels=["18-19", "20-21", "22-24", "25-29", "30-44", "45-59", "60+"]).astype(str)
d = pd.concat([ad, ad.assign(lugar="nacional")])
g = d.groupby(["lugar", "tramo", "escolaridad"]).agg(peso=("factor", "sum"), n_muestra=("factor", "size")).reset_index()
g["pct"] = (100 * g.peso / g.groupby(["lugar", "tramo"]).peso.transform("sum")).round(2)
g[["lugar", "tramo", "escolaridad", "n_muestra", "pct"]].sort_values(["lugar", "tramo", "escolaridad"]).to_csv(out, index=False, encoding="utf-8")
# comprobación: el reparto por lugar (todas las edades) debe igualar enigh2024_adultos_escolaridad_por_lugar.csv
t = d.groupby(["lugar", "escolaridad"]).factor.sum(); t = (100 * t / t.groupby(level=0).transform("sum")).round(2)
print(t.unstack(0).to_string())