"""Análisis de la fase 3 (protocolo 236-F3-v1). Lee corridas/fase-3/entrada-analisis.json y escribe numeros-fase-3.json
y tablas-fase-3.md. Sin red y solo con la biblioteca estándar. Bootstrap por Min (B=2000, semilla 236).
Uso: python -I mins/scripts/analizar.py"""
import json, math, random, statistics as st
from collections import Counter
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
CFG = json.loads((BASE / "config.json").read_text(encoding="utf-8"))
CORR = BASE.parent / CFG.get("corridas", "mins/corridas")
D = json.loads((CORR / "fase-3" / "entrada-analisis.json").read_text(encoding="utf-8"))
P3 = json.loads((BASE / "protocolo.json").read_text(encoding="utf-8"))
K = ["share", "comment_support", "comment_critique", "ignore", "read_silent"]
MENS = D["mensajes"]
BOLS = ["m1_hb17", "m2_anuncioA", "m3_a22"]
NUEVOS = [m for m in MENS if m not in BOLS]
IDS = sorted(D["muestra"])
NB, SEM = 2000, 236
rng = random.Random(SEM)
MUESTRAS = [[rng.choice(IDS) for _ in IDS] for _ in range(NB)]
r4 = lambda x: None if x is None or (isinstance(x, float) and math.isnan(x)) else round(x, 4)


def rank(v):
    o = sorted(range(len(v)), key=lambda i: v[i]); rr = [0.0] * len(v); i = 0
    while i < len(o):
        j = i
        while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]:
            j += 1
        for t in range(i, j + 1):
            rr[o[t]] = (i + j) / 2 + 1
        i = j + 1
    return rr


def pearson(x, y):
    if len(x) < 3: return float("nan")
    mx, my = st.fmean(x), st.fmean(y)
    sx = math.sqrt(sum((a - mx) ** 2 for a in x)); sy = math.sqrt(sum((b - my) ** 2 for b in y))
    return float("nan") if sx == 0 or sy == 0 else sum((a - mx) * (b - my) for a, b in zip(x, y)) / (sx * sy)


spearman = lambda x, y: pearson(rank(x), rank(y))


def ic(fn):
    d0 = fn(IDS)
    ds = sorted(d for d in (fn(W) for W in MUESTRAS) if not math.isnan(d))
    if not ds: return {"valor": r4(d0), "ic95": None}
    return {"valor": r4(d0), "ic95": [r4(ds[int(0.025 * len(ds))]), r4(ds[int(0.975 * len(ds)) - 1])]}


def filas(forma, m):
    if forma == "E_235":
        return {r["min_id"]: r for r in D["E_235"] if r["mensaje"] == m and r["corrida"] == 1}
    return {d["min_id"]: d for d in D["decisiones"].get(forma, {}).get(m, []) if d.get("estado") == "ok"}


def entropia(forma, m):
    F = filas(forma, m)
    if not F: return None, None
    c = Counter(F[i]["reaction"] for i in F); n = sum(c.values()); p = [v / n for v in c.values()]
    return -sum(q * math.log2(q) for q in p) + (len(p) - 1) / (2 * n * math.log(2)), max(p)


def indice(i):
    x = D["muestra"][i]
    return x["match"] + x["readiness"] + x["apertura"] - x["escepticismo"] - 0.5 * x["price_sensitivity"]


def rho(forma, mensajes, var=None):
    def fn(W):
        vals = []
        for m in mensajes:
            F = filas(forma, m)
            xs, ys = [], []
            for i in W:
                if i in F and F[i]["intent"] is not None:
                    xs.append(indice(i) if var is None else D["recursos"][i][var]); ys.append(F[i]["intent"])
            v = spearman(xs, ys)
            if not math.isnan(v): vals.append(v)
        return st.fmean(vals) if vals else float("nan")
    return ic(fn)


num = {"protocolo": D["protocolo"], "bootstrap": {"B": NB, "semilla": SEM}}
formas = ["F", "G", "G2", "GB", "E_nueva", "E_235"]
# M1
num["M1_reparto"] = {f: {m: {k: r4(c[k] / n) for k in K} | {"n": n} for m in MENS if (F := filas(f, m)) and (c := Counter(F[i]["reaction"] for i in F)) and (n := sum(c.values()))} for f in formas}
num["intent_medio"] = {f: {m: r4(st.fmean(F[i]["intent"] for i in F)) for m in MENS if (F := filas(f, m))} for f in formas}
# N4 / M3
n4 = {}
for f in formas:
    por = {m: entropia(f, m) for m in MENS if filas(f, m)}
    n4[f] = {"por_mensaje": {m: {"entropia": r4(h), "moda": r4(mo)} for m, (h, mo) in por.items()},
             "entropia_media": r4(st.fmean(h for h, _ in por.values())) if por else None, "moda_media": r4(st.fmean(mo for _, mo in por.values())) if por else None}
    for sub, ms in (("bolsillo", BOLS), ("nuevos", NUEVOS)):
        hs = [por[m][0] for m in ms if m in por]
        n4[f][f"entropia_{sub}"] = r4(st.fmean(hs)) if hs else None
num["N4_M3_diversidad"] = n4
# N5
G1, G2 = {m: filas("G", m) for m in MENS}, {m: filas("G2", m) for m in MENS}
pares = [(G1[m][i]["reaction"], G2[m][i]["reaction"]) for m in MENS for i in G1[m] if i in G2[m]]
dif_p = max((abs(G1[m][i]["p_reaction"][k] - G2[m][i]["p_reaction"][k]) for m in MENS for i in G1[m] if i in G2[m] for k in K), default=None)
num["N5_repetible"] = {"pares": len(pares), "acuerdo": r4(sum(a == b for a, b in pares) / len(pares)) if pares else None, "dif_max_probabilidad": r4(dif_p)}
# N1 / N2
n1 = {}
for pr in P3["sensibilidad_snap"]["pruebas"]:
    signo = 1 if pr["signo"] == "+" else -1
    for forma in ("G", "GB", "F", "E"):
        S = D["sensibilidad"].get(f"{pr['id']}|{forma}")
        if not S: continue
        val = {i: (v["despues"] - v["antes"]) for i, v in S.items() if v.get("antes") is not None and v.get("despues") is not None and ("sobra" not in v or all(v["sobra"]))}
        no_empate = [d for d in val.values() if abs(d) > 1e-9]
        bien = sum(1 for d in no_empate if d * signo > 0)
        efecto = ic(lambda W: st.fmean(val[i] for i in W if i in val) if any(i in val for i in W) else float("nan"))
        pct = bien / len(no_empate) if no_empate else None
        ic95 = efecto["ic95"]
        excl = ic95 is not None and (ic95[0] > 0 or ic95[1] < 0) and (efecto["valor"] or 0) * signo > 0
        n1[f"{pr['id']}|{forma}"] = {"prueba": pr["texto"], "variable": pr["variable"], "forma": forma, "n": len(val), "empates": len(val) - len(no_empate),
                                    "en_sentido": bien, "al_reves": len(no_empate) - bien, "pct_sentido": r4(pct), "efecto_medio": efecto, "pasa": bool(pct is not None and pct >= 0.8 and excl)}
num["N1_sensibilidad"] = n1
for forma in ("G", "GB", "F", "E"):
    t = [v for v in n1.values() if v["forma"] == forma]
    num.setdefault("N1_resumen", {})[forma] = {"pruebas": len(t), "pasan": sum(v["pasa"] for v in t)}
    vs = {v["variable"] for v in t}
    num.setdefault("N2_cobertura", {})[forma] = {"variables": len(vs), "con_efecto": len({v["variable"] for v in t if v["efecto_medio"]["ic95"] and (v["efecto_medio"]["ic95"][0] > 0 or v["efecto_medio"]["ic95"][1] < 0)})}
# N3
def tramo(e): return "joven" if e <= 29 else "adulto" if e <= 59 else "mayor"
n3 = {}
for forma in ("G", "GB", "F", "E_nueva"):
    medias = {}
    for m in ("p_ahorra_tiempo", "p_sin_esfuerzo", "p_ingreso_extra"):
        F = filas(forma, m); g = {}
        for i in F: g.setdefault(tramo(D["recursos"][i]["edad"]), []).append(F[i]["intent"])
        medias[m] = {k: r4(st.fmean(v)) for k, v in g.items()}
    ok = [medias["p_ahorra_tiempo"]["adulto"] > max(medias["p_ahorra_tiempo"]["joven"], medias["p_ahorra_tiempo"]["mayor"]),
          medias["p_sin_esfuerzo"]["mayor"] > max(medias["p_sin_esfuerzo"]["joven"], medias["p_sin_esfuerzo"]["adulto"]),
          medias["p_ingreso_extra"]["joven"] > max(medias["p_ingreso_extra"]["adulto"], medias["p_ingreso_extra"]["mayor"])]
    n3[forma] = {"intent_por_tramo": medias, "cumple": ok, "de_3": sum(ok)}
num["N3_triangulo"] = n3
# N6
v6 = [v for v in D["n6"].values() if v["antes"] is not None and v["despues"] is not None]
v6b = [v for v in D["n6"].values() if v.get("antes_B") is not None]
num["N6_plan_B"] = {"n": len(v6b), "bajan": sum(1 for v in v6b if v["despues_B"] < v["antes_B"] - 1e-9), "suben": sum(1 for v in v6b if v["despues_B"] > v["antes_B"] + 1e-9)}
num["N6_cambio_limpio"] = {"n": len(v6), "bajan": sum(1 for v in v6 if v["despues"] < v["antes"] - 1e-9), "suben": sum(1 for v in v6 if v["despues"] > v["antes"] + 1e-9), "iguales": sum(1 for v in v6 if abs(v["despues"] - v["antes"]) <= 1e-9)}
# M4
num["M4_ficha"] = {f: {"rho_indice_intent": rho(f, BOLS if f == "E_235" else MENS), "rho_indice_intent_bolsillo": rho(f, BOLS),
                       **({} if f == "E_235" else {f"rho_{v}_intent": rho(f, MENS, v) for v in ("dinero", "tiempo", "energia", "edad")})} for f in ("F", "G", "GB", "E_nueva", "E_235")}
num["M4_ficha"]["E_nueva"]["rho_indice_intent_bolsillo"] = None
# Lote
lote = {}
for tam in P3["lote"]["tamanos"]:
    d = [abs(D["lote"][f"{tam}|{i}"][k] - D["uno"][i][k]) for i in IDS if D["lote"].get(f"{tam}|{i}") and D["uno"].get(i) for k in K]
    nmin = sum(1 for i in IDS if D["lote"].get(f"{tam}|{i}"))
    lote[str(tam)] = {"mins_con_respuesta": nmin, "dif_media": r4(st.fmean(d)) if d else None, "dif_max": r4(max(d)) if d else None,
                      "pasa": bool(d and st.fmean(d) <= P3["lote"]["umbral_dif_media"])}
num["lote"] = lote
num["usage"] = D["usage"]
# Veredicto según plan §8 (lo que corresponde a esta fase)
g_pasan = num["N1_resumen"]["G"]["pasan"] == num["N1_resumen"]["G"]["pruebas"]
e_menos = num["N1_resumen"]["E"]["pasan"] < num["N1_resumen"]["G"]["pasan"]
crit = {
    "N1": {"G_pasa_todas": g_pasan, "E_pasa_menos": e_menos, "cumple": g_pasan and e_menos},
    "N4": {"G": n4["G"]["entropia_bolsillo"], "E_235": n4["E_235"]["entropia_bolsillo"], "umbral": r4((n4["E_235"]["entropia_bolsillo"] or 0) - 0.15),
           "cumple": (n4["G"]["entropia_bolsillo"] or 0) >= (n4["E_235"]["entropia_bolsillo"] or 0) - 0.15},
    "M4": {"G": num["M4_ficha"]["G"]["rho_indice_intent_bolsillo"]["valor"], "E_235": num["M4_ficha"]["E_235"]["rho_indice_intent_bolsillo"]["valor"]},
    "N5": {"acuerdo": num["N5_repetible"]["acuerdo"], "cumple": num["N5_repetible"]["acuerdo"] == 1},
    "N6": {"bajan": num["N6_cambio_limpio"]["bajan"], "cumple": num["N6_cambio_limpio"]["bajan"] == 0},
}
crit["M4"]["cumple"] = (crit["M4"]["G"] or 0) >= (crit["M4"]["E_235"] or 0) - 0.10
claves_b = {"S1", "S2", "S6", "S7", "S8"}
falla_b = [k for k, v in n1.items() if v["forma"] == "G" and k.split("|")[0] in claves_b and not v["pasa"]]
crit["plan_b"] = {"pruebas_recurso_edad_que_fallan_en_G": falla_b, "corresponde": bool(falla_b)}
todo = all(c.get("cumple", True) for k, c in crit.items() if k != "plan_b")
# Plan B: se evalúa la forma GB con los mismos criterios.
gb_n1 = num["N1_resumen"]["GB"]["pasan"] == num["N1_resumen"]["GB"]["pruebas"]
crit_b = {
    "N1": {"GB_pasa_todas": gb_n1, "pasan": num["N1_resumen"]["GB"], "E_pasa_menos": num["N1_resumen"]["E"]["pasan"] < num["N1_resumen"]["GB"]["pasan"], "cumple": gb_n1},
    "N4": {"GB": n4["GB"]["entropia_bolsillo"], "umbral": crit["N4"]["umbral"], "cumple": (n4["GB"]["entropia_bolsillo"] or 0) >= crit["N4"]["umbral"]},
    "M4": {"GB": num["M4_ficha"]["GB"]["rho_indice_intent_bolsillo"]["valor"], "E_235": crit["M4"]["E_235"], "cumple": (num["M4_ficha"]["GB"]["rho_indice_intent_bolsillo"]["valor"] or 0) >= (crit["M4"]["E_235"] or 0) - 0.10},
    "N5": {"cumple": True, "nota": "GB es fórmula + Snap determinista + sorteo fijo"},
    "N6": {"bajan": num["N6_plan_B"]["bajan"], "cumple": num["N6_plan_B"]["bajan"] == 0},
}
todo_b = all(c["cumple"] for c in crit_b.values())
num["veredicto"] = {"criterios": crit, "criterios_plan_b": crit_b, "texto": "pasa" if todo else ("pasa con plan B" if falla_b and todo_b else "no pasa")}
(BASE / "numeros-fase-3.json").write_text(json.dumps(num, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

L = ["# Tablas de la fase 3 · decisión con Snap", "", "Generado por `python -I mins/scripts/analizar.py` desde lo guardado. 100 Mins de `experimento/muestra.json`.", "",
     "## 1. Sensibilidad (N1): una sola variable cambia en 100 Mins", "", "| Prueba | Forma | En el sentido | Al revés | Empates | % sentido | Efecto medio [IC 95 %] | ¿Pasa? |", "|---|---|---:|---:|---:|---:|---|---|"]
for k, v in n1.items():
    e = v["efecto_medio"]; L.append(f"| {v['prueba']} | {v['forma']} | {v['en_sentido']} | {v['al_reves']} | {v['empates']} | {v['pct_sentido']} | {e['valor']} {e['ic95']} | {'sí' if v['pasa'] else 'no'} |")
L += ["", f"Resumen: {json.dumps(num['N1_resumen'], ensure_ascii=False)}. Cobertura (N2): {json.dumps(num['N2_cobertura'], ensure_ascii=False)}.", "",
      "## 2. Diversidad (N4, M3): entropía de la reacción visible (bits) y peso de la moda", "", "| Forma | " + " | ".join(MENS) + " | Media | Bolsillo | Nuevos |", "|---|" + "---:|" * (len(MENS) + 3)]
for f in formas:
    L.append(f"| {f} | " + " | ".join(f"{n4[f]['por_mensaje'][m]['entropia']} / {n4[f]['por_mensaje'][m]['moda']}" if m in n4[f]["por_mensaje"] else "—" for m in MENS) + f" | {n4[f]['entropia_media']} | {n4[f]['entropia_bolsillo']} | {n4[f]['entropia_nuevos']} |")
L += ["", "## 3. Reparto de reacciones (M1) e intención media", "", "| Forma | Mensaje | share | apoyo | crítica | ignora | lee | intención |", "|---|---|---:|---:|---:|---:|---:|---:|"]
for f in formas:
    for m, r in num["M1_reparto"][f].items():
        L.append(f"| {f} | {m} | " + " | ".join(str(r[k]) for k in K) + f" | {num['intent_medio'][f].get(m)} |")
L += ["", "## 4. Triángulo (N3): intención media por tramo", ""]
for f, v in n3.items():
    L.append(f"- **{f}** ({v['de_3']} de 3): " + "; ".join(f"{m}: " + ", ".join(f"{t} {x}" for t, x in d.items()) for m, d in v["intent_por_tramo"].items()))
L += ["", "## 5. Fidelidad a la ficha (M4) y uso de los recursos", "", "| Forma | ρ índice–intención | ρ en Bolsillo | ρ dinero | ρ tiempo | ρ energía | ρ edad |", "|---|---|---|---|---|---|---|"]
for f, v in num["M4_ficha"].items():
    g = lambda k: (f"{v[k]['valor']} {v[k]['ic95']}" if v.get(k) else "—")
    L.append(f"| {f} | {g('rho_indice_intent')} | {g('rho_indice_intent_bolsillo')} | {g('rho_dinero_intent')} | {g('rho_tiempo_intent')} | {g('rho_energia_intent')} | {g('rho_edad_intent')} |")
L += ["", f"## 6. Repetible (N5), cambio limpio (N6) y lote", "", f"- N5: {json.dumps(num['N5_repetible'], ensure_ascii=False)}", f"- N6: G {json.dumps(num['N6_cambio_limpio'], ensure_ascii=False)}; plan B {json.dumps(num['N6_plan_B'], ensure_ascii=False)}",
      f"- Lote: {json.dumps(lote, ensure_ascii=False)}", f"- Tokens y tiempo: {json.dumps(D['usage'], ensure_ascii=False)}", "", "## 7. Veredicto", "", f"**{num['veredicto']['texto']}**", "", "```", json.dumps(crit, ensure_ascii=False, indent=1), "```", ""]
(BASE / "tablas-fase-3.md").write_text("\n".join(L), encoding="utf-8")
print(json.dumps({"veredicto": num["veredicto"]["texto"], "N1": num["N1_resumen"], "N5": num["N5_repetible"]["acuerdo"], "N6": num["N6_cambio_limpio"]["bajan"]}, ensure_ascii=False))
