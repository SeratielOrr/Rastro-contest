"""Margen de los hogares DENTRO de cada decil de su lugar (ENIGH 2024, microdatos anónimos de INEGI).

Para cada lugar (cdmx, ciudad_grande, ciudad_chica, rural, y nacional) y cada decil de hogares dentro del lugar (ordenados por ingreso
corriente, con el factor de expansión; los MISMOS deciles de enigh2024.py), calcula:
  - el % ponderado de hogares con gasto monetario > ingreso monetario;
  - los cuantiles ponderados p05, p10, p25, p50, p75, p90 y p95 del margen del hogar
        margen_h = (ingreso monetario - gasto monetario) / ingreso corriente.
El ingreso monetario es el de enigh2024.py (ingreso corriente sin alquiler imputado, sin remuneraciones en especie ni transferencias en especie).
Los Mins lo usan para sortear el margen de cada hogar dentro de su decil (mins/scripts/lugar.mjs, reglas 0.6), en vez de darle a todo el decil el mismo.
Uso: python datos/mexico/scripts/margen2024.py   (caché: MX_CACHE o %TEMP%/mx-datos; reusa los zip que baja enigh2024.py)
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from enigh2024 import MESES, SAL, TODOS, bajar, leer, wq  # noqa: E402

QS = [0.05, 0.10, 0.25, 0.50, 0.75, 0.90, 0.95]
NOMQ = ["p05", "p10", "p25", "p50", "p75", "p90", "p95"]


def hogares():
    ch = leer("concentradohogar")
    for c in ch.columns:
        if c not in ("folioviv", "foliohog", "ubica_geo", "tam_loc", "est_socio", "est_dis", "upm", "educa_jefe", "clase_hog", "sexo_jefe"):
            ch[c] = pd.to_numeric(ch[c], errors="coerce")
    ch = ch.copy()
    ent = ch.ubica_geo.str[:2]
    ch["lugar"] = np.where(ent == "09", "cdmx", ch.tam_loc.map({"1": "ciudad_grande", "2": "ciudad_chica", "3": "ciudad_chica", "4": "rural"}))
    ch["ing_mes"] = ch.ing_cor / MESES
    ch["gasto_mes"] = ch.gasto_mon / MESES
    ch["ing_mon_mes"] = (ch.ing_cor - ch.estim_alqu - ch.remu_espec.fillna(0) - ch.transf_hog.fillna(0) - ch.trans_inst.fillna(0)) / MESES
    return ch


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    origen = bajar()
    ch = hogares()
    sin_ingreso = int((ch.ing_cor <= 0).sum())
    filas, totales = [], {}
    for lg in TODOS:
        d = (ch if lg == "nacional" else ch[ch.lugar == lg]).sort_values("ing_cor")  # igual que enigh2024.py
        cw = d.factor.cumsum() / d.factor.sum()
        dec = np.minimum(10, np.floor(cw.values * 10 - 1e-9).astype(int) + 1)
        d = d.assign(decil=dec, mayor=d.gasto_mes > d.ing_mon_mes)
        totales[lg] = 100 * d.factor[d.mayor].sum() / d.factor.sum()
        for k in range(1, 11):
            e = d[d.decil == k]
            m = e[e.ing_cor > 0]  # el margen no existe sin ingreso corriente
            marg = (m.ing_mon_mes - m.gasto_mes) / m.ing_mes
            q = wq(marg.values, m.factor.values, QS)
            fila = {"lugar": lg, "decil": k, "n_muestra": len(e), "pct_hogares_gasto_mayor_ingreso_monetario": 100 * e.factor[e.mayor].sum() / e.factor.sum()}
            fila.update({f"margen_{n}": v for n, v in zip(NOMQ, q)})
            filas.append(fila)
    t = pd.DataFrame(filas)
    t.round({"pct_hogares_gasto_mayor_ingreso_monetario": 2, **{f"margen_{n}": 4 for n in NOMQ}}).to_csv(SAL / "enigh2024_margen_dentro_de_decil.csv", index=False, encoding="utf-8")

    # Comprobación: el % total por lugar debe ser el de enigh2024_ingreso_hogar_por_lugar.csv (fila pct_hogares_gasto_mayor_ingreso_monetario)
    ref = pd.read_csv(SAL / "enigh2024_ingreso_hogar_por_lugar.csv", index_col=0).loc["pct_hogares_gasto_mayor_ingreso_monetario"]
    dif = {lg: abs(totales[lg] - float(ref[lg])) for lg in TODOS}
    assert max(dif.values()) < 0.011, (totales, dict(ref))
    # y los n de muestra de cada decil deben ser los de enigh2024_deciles_dentro_de_lugar.csv
    dd = pd.read_csv(SAL / "enigh2024_deciles_dentro_de_lugar.csv")
    n_ok = all(int(dd[(dd.lugar == r.lugar) & (dd.decil == r.decil)].n_muestra.iloc[0]) == r.n_muestra for r in t.itertuples())
    assert n_ok, "los deciles no coinciden con enigh2024_deciles_dentro_de_lugar.csv"
    (SAL / "margen2024_origen.txt").write_text(
        "".join(f"https://www.inegi.org.mx/contenidos/programas/enigh/nc/2024/microdatos/{k} sha256={v}\n" for k, v in origen.items() if "concentradohogar" in k) +
        "tabla: enigh2024_margen_dentro_de_decil.csv (script datos/mexico/scripts/margen2024.py; usa enigh2024.py para leer y para los deciles)\n" +
        "margen_h = (ingreso monetario - gasto monetario) / ingreso corriente del hogar; deciles de hogares dentro del lugar por ingreso corriente, ponderados con factor\n" +
        f"hogares con ingreso corriente <= 0 (sin margen, fuera de los cuantiles): {sin_ingreso}\n" +
        "comprobacion: % de hogares con gasto monetario > ingreso monetario, por lugar (aqui / enigh2024_ingreso_hogar_por_lugar.csv): " +
        "; ".join(f"{lg} {totales[lg]:.2f} / {float(ref[lg]):.2f}" for lg in TODOS) + f"; diferencia maxima {max(dif.values()):.3f} pp\n" +
        "comprobacion: n de muestra por lugar y decil = enigh2024_deciles_dentro_de_lugar.csv: ok\n", encoding="utf-8")
    print(t.round(3).to_string())
    print({lg: round(v, 2) for lg, v in totales.items()}, "sin ingreso:", sin_ingreso)


if __name__ == "__main__":
    main()
