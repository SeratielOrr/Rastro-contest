"""Cuotas para 10,000 Mins a partir de las tablas resumidas (no lee microdatos). Determinista: sin azar.

Escenarios:
  pais_proporcional  10,000 adultos de 18 a 74 años repartidos como el país (lugar × edad × sexo, Censo 2020).
  pais_por_lugar     2,500 por lugar (Ciudad de México, ciudad grande, ciudad chica, rural), con peso para volver al país.
  cdmx               10,000 adultos de la Ciudad de México, repartidos por alcaldía y por edad × sexo.
Para cada escenario se escribe también cuántos Mins caen en cada decil nacional de ingreso (ENIGH 2024) y el error de muestreo.
Uso: python datos/mexico/scripts/cuotas_mins.py
"""
import math
from pathlib import Path
import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
T = RAIZ / "tablas"
SAL = RAIZ / "cuotas"
N = 10_000
LUGARES = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]
EDADES = ["15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74"]


def redondear(pesos, total):
    """Reparto de enteros que suma exactamente total (mayor residuo)."""
    s = pesos / pesos.sum() * total
    base = s.apply(math.floor)
    falta = int(total - base.sum())
    orden = (s - base).sort_values(ascending=False).index[:falta]
    base.loc[orden] += 1
    return base.astype(int)


def adultos_edad_sexo(lugar=None):
    ed = pd.read_csv(T / "censo2020_edad_sexo_por_lugar.csv")
    ed = ed[ed.edad.isin(EDADES)]
    if lugar:
        ed = ed[ed.lugar == lugar]
    else:
        ed = ed[ed.lugar != "nacional"]
    largo = ed.melt(id_vars=["lugar", "edad"], value_vars=["hombres", "mujeres"], var_name="sexo", value_name="personas")
    largo["personas"] = largo.personas.astype(float)
    # del quinquenio 15-19 solo cuentan 18 y 19 (2 de 5 años, supuesto de reparto uniforme)
    largo.loc[largo.edad == "15-19", "personas"] *= 2 / 5
    largo.loc[largo.edad == "15-19", "edad"] = "18-19"
    return largo


def error(n, p=0.5):
    return 1.96 * math.sqrt(p * (1 - p) / n) if n else float("nan")


def main():
    SAL.mkdir(parents=True, exist_ok=True)
    dec = pd.read_csv(T / "enigh2024_deciles_nacionales_por_lugar.csv", index_col=0)
    resumen = []

    # 1. País proporcional
    a = adultos_edad_sexo()
    a["mins"] = redondear(a.personas, N)
    a.to_csv(SAL / "pais_proporcional_lugar_edad_sexo.csv", index=False, encoding="utf-8")
    por_lugar = a.groupby("lugar").mins.sum().reindex(LUGARES)
    d = pd.DataFrame({lg: redondear(dec[lg], por_lugar[lg]) for lg in LUGARES})
    d["total"] = d.sum(axis=1)
    d.to_csv(SAL / "pais_proporcional_deciles.csv", encoding="utf-8")
    for lg in LUGARES:
        resumen.append({"escenario": "pais_proporcional", "grupo": lg, "mins": int(por_lugar[lg]), "peso_por_min": 1.0,
                        "error_95_pct_en_proporcion_50": round(100 * error(por_lugar[lg]), 1)})

    # 2. País con 2,500 por lugar (sobremuestrea CDMX y rural; los pesos devuelven la proporción del país)
    prop = por_lugar / por_lugar.sum()
    b = []
    for lg in LUGARES:
        x = a[a.lugar == lg].copy()
        x["mins"] = redondear(x.personas, N // 4)
        x["peso"] = round(prop[lg] / 0.25, 4)
        b.append(x)
        resumen.append({"escenario": "pais_por_lugar", "grupo": lg, "mins": N // 4, "peso_por_min": round(prop[lg] / 0.25, 4),
                        "error_95_pct_en_proporcion_50": round(100 * error(N // 4), 1)})
    pd.concat(b).to_csv(SAL / "pais_por_lugar_lugar_edad_sexo.csv", index=False, encoding="utf-8")
    d2 = pd.DataFrame({lg: redondear(dec[lg], N // 4) for lg in LUGARES})
    d2.to_csv(SAL / "pais_por_lugar_deciles.csv", encoding="utf-8")

    # 3. Ciudad de México sola: alcaldía × (edad × sexo de la CDMX)
    al = pd.read_csv(T / "censo2020_cdmx_alcaldias.csv")
    al["mins"] = redondear(al.adultos_18_mas, N)
    al[["alcaldia", "adultos_18_mas", "mins", "escolaridad_promedio", "pct_viv_internet", "pct_viv_auto", "pct_afiliados_privado"]].to_csv(
        SAL / "cdmx_alcaldias.csv", index=False, encoding="utf-8")
    c = adultos_edad_sexo("cdmx")
    c["mins"] = redondear(c.personas, N)
    c.to_csv(SAL / "cdmx_edad_sexo.csv", index=False, encoding="utf-8")
    dc = pd.read_csv(T / "enigh2024_deciles_dentro_de_lugar.csv")
    dc = dc[dc.lugar == "cdmx"][["decil", "ingreso_corriente_mes", "gasto_monetario_mes", "margen_sobre_monetario", "n_muestra"]]
    dc["mins"] = N // 10
    dc.to_csv(SAL / "cdmx_deciles_propios.csv", index=False, encoding="utf-8")
    for _, r in al.iterrows():
        resumen.append({"escenario": "cdmx", "grupo": r.alcaldia, "mins": int(r.mins), "peso_por_min": 1.0,
                        "error_95_pct_en_proporcion_50": round(100 * error(r.mins), 1)})

    # Grupos raros a escala 10,000 (cuántos Mins habría)
    raros = pd.DataFrame([
        {"grupo": "1 % más rico (ingreso)", "fraccion": 0.01}, {"grupo": "0.1 % más rico", "fraccion": 0.001},
        {"grupo": "millonarios en dólares (UBS, ~0.4 % de adultos)", "fraccion": 0.004},
        {"grupo": "habla lengua indígena (adultos, ENIGH 2024)", "fraccion": 0.0668},
        {"grupo": "rural con 65+ que usa internet (aprox.)", "fraccion": 0.2136 * 0.12 * 0.187},
    ])
    raros["mins_en_10000"] = (raros.fraccion * N).round(1)
    raros.to_csv(SAL / "grupos_raros_10000.csv", index=False, encoding="utf-8")
    pd.DataFrame(resumen).to_csv(SAL / "resumen_escenarios.csv", index=False, encoding="utf-8")
    print(pd.DataFrame(resumen).to_string()); print(d.to_string()); print(raros.to_string())


if __name__ == "__main__":
    main()
