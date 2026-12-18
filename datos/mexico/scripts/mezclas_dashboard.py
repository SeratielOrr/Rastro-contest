"""Indicadores por lugar y mezclas de ejemplo para el control de población del dashboard (propuesta del item 238).

Lee solo datos/mexico/tablas/. Escribe datos/mexico/dashboard/:
  indicadores_por_lugar.json  la «ficha» de cada lugar, lo que el dashboard multiplicaría por la mezcla elegida.
  mezclas_ejemplo.csv         qué ficha resulta con algunas mezclas (país, CDMX, solo ciudades, solo rural, por partes iguales).
La ficha de una mezcla es el promedio de las fichas de los lugares, ponderado por la mezcla (en adultos).
Es una aproximación: no recalcula cruces ni medianas exactas de la mezcla (ver la nota de cada indicador).
Uso: python datos/mexico/scripts/mezclas_dashboard.py
"""
import json
from pathlib import Path
import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
T = RAIZ / "tablas"
SAL = RAIZ / "dashboard"
L = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"]
NOMBRE = {"cdmx": "Ciudad de México", "ciudad_grande": "Ciudad grande", "ciudad_chica": "Ciudad chica", "rural": "Rural"}


def main():
    SAL.mkdir(parents=True, exist_ok=True)
    pob = pd.read_csv(T / "censo2020_poblacion_por_lugar.csv", index_col=0)
    ing = pd.read_csv(T / "enigh2024_ingreso_hogar_por_lugar.csv", index_col=0)
    pobr = pd.read_csv(T / "enigh2024_pobreza_ingreso_aprox_por_lugar.csv", index_col=0)
    esc = pd.read_csv(T / "enigh2024_adultos_escolaridad_por_lugar.csv", index_col=0)
    res = pd.read_csv(T / "enigh2024_adultos_resumen_por_lugar.csv", index_col=0)
    alc = pd.read_csv(T / "enigh2024_alcanza_precio_por_lugar.csv", index_col=0)
    bien = pd.read_csv(T / "enigh2024_vivienda_bienes_por_lugar.csv", index_col=0)
    dec = pd.read_csv(T / "enigh2024_deciles_nacionales_por_lugar.csv", index_col=0)
    ed = pd.read_csv(T / "censo2020_edad_sexo_por_lugar.csv")
    net = pd.read_csv(T / "endutih2024_internet_redes_por_lugar_edad.csv")
    net = net[(net.edad == "18+") & (net.sexo == "ambos")].set_index("lugar")
    voto = pd.read_csv(T / "prep2024_presidencia_por_lugar.csv", index_col=0)
    v = {"cdmx": "cdmx", "ciudad_grande": "urbana", "ciudad_chica": "urbana", "rural": "no_urbana"}

    def adultos_60(lg):
        e = ed[ed.lugar == lg]
        ad = e[~e.edad.isin(["0-4", "5-9", "10-14", "15-19"])].total.sum() + 0.4 * e[e.edad == "15-19"].total.sum()
        return 100 * e[e.edad.isin(["60-64", "65-69", "70-74", "75-79", "80-84", "85+"])].total.sum() / ad

    ind = {
        "ingreso_hogar_mediana_mes": ("Ingreso mediano del hogar (MXN de 2024 al mes)", "ENIGH 2024", lambda lg: ing.loc["mediana", lg]),
        "pct_pobreza_ingreso": ("Personas bajo la línea de pobreza por ingreso (%)", "ENIGH 2024, aprox. propia", lambda lg: pobr.loc["pct_personas_bajo_linea_pobreza_ingreso", lg]),
        "pct_hogares_decil_I": ("Hogares en el decil I del país (%)", "ENIGH 2024", lambda lg: dec.loc[1, lg]),
        "pct_hogares_decil_X": ("Hogares en el decil X del país (%)", "ENIGH 2024", lambda lg: dec.loc[10, lg]),
        "pct_alcanza_149": ("Hogares a los que les sobran 149 MXN al mes en efectivo (%)", "ENIGH 2024", lambda lg: alc.loc["bolsillo_149", lg]),
        "pct_alcanza_1500": ("Hogares a los que les sobran 1,500 MXN al mes en efectivo (%)", "ENIGH 2024", lambda lg: alc.loc["curso_1500", lg]),
        "pct_adultos_60_mas": ("Adultos de 60 años o más (%)", "Censo 2020", adultos_60),
        "pct_adultos_licenciatura_o_mas": ("Adultos con licenciatura o posgrado (%)", "ENIGH 2024", lambda lg: esc.loc["superior", lg] + esc.loc["posgrado", lg]),
        "pct_ocupados_formales": ("Ocupados con servicio médico por su trabajo (%)", "ENIGH 2024", lambda lg: res.loc["pct_trabajo_formal_entre_ocupados", lg]),
        "pct_usa_internet": ("Adultos que usan internet (%)", "ENDUTIH 2024", lambda lg: net.loc[lg, "pct_usa_internet"]),
        "horas_internet_dia": ("Horas de internet al día, entre usuarios", "ENDUTIH 2024", lambda lg: net.loc[lg, "horas_dia_usuarios"]),
        "pct_tarjeta_credito": ("Hogares con tarjeta de crédito (%)", "ENIGH 2024", lambda lg: bien.loc["tarjeta_credito", lg]),
        "pct_voto_sheinbaum": ("Voto por Sheinbaum 2024 (%; ciudad grande y chica comparten el dato urbano)", "PREP 2024", lambda lg: voto.loc[v[lg], "pct_sheinbaum"]),
    }
    ficha = {lg: {k: round(float(f(lg)), 1) for k, (_, _, f) in ind.items()} for lg in L}
    adultos = {lg: int(pob.loc[lg, "adultos_18_mas"]) for lg in L}
    tot = sum(adultos.values())
    out = {
        "nota": "Ficha por lugar para el control de población del dashboard. Una mezcla se aproxima como promedio ponderado por la mezcla. No reemplaza correr la simulación.",
        "lugares": {lg: {"nombre": NOMBRE[lg], "pct_adultos_pais": round(100 * adultos[lg] / tot, 1), "ficha": ficha[lg]} for lg in L},
        "indicadores": {k: {"etiqueta": e, "fuente": s} for k, (e, s, _) in ind.items()},
    }
    (SAL / "indicadores_por_lugar.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    pais = {lg: 100 * adultos[lg] / tot for lg in L}
    mezclas = {
        "Como el país": pais,
        "Solo Ciudad de México": {"cdmx": 100, "ciudad_grande": 0, "ciudad_chica": 0, "rural": 0},
        "Solo ciudades (sin rural)": {lg: (0 if lg == "rural" else pais[lg] / (100 - pais["rural"]) * 100) for lg in L},
        "Solo rural": {"cdmx": 0, "ciudad_grande": 0, "ciudad_chica": 0, "rural": 100},
        "Partes iguales (25 % cada uno)": {lg: 25 for lg in L},
    }
    filas = []
    for nombre, m in mezclas.items():
        r = {"mezcla": nombre, **{f"pct_{lg}": round(m[lg], 1) for lg in L}}
        for k in ind:
            r[k] = round(sum(m[lg] * ficha[lg][k] for lg in L) / 100, 1)
        filas.append(r)
    pd.DataFrame(filas).to_csv(SAL / "mezclas_ejemplo.csv", index=False, encoding="utf-8")
    print(pd.DataFrame(filas).T.to_string())


if __name__ == "__main__":
    main()
