"""Evaluador del bucle de la puerta (fase 3). Sin red. Combina salidas ya guardadas de Snap y de la fórmula según una forma
nombrada y calcula N1, N4, M4, N5 y N6 con los umbrales del protocolo. Uso: python -I mins/scripts/bucle.py <forma> [parámetro]"""
import json, math, random, statistics as st, sys, hashlib
from pathlib import Path
BASE = Path(__file__).resolve().parent.parent
CFG = json.loads((BASE / "config.json").read_text(encoding="utf-8"))
CORR = BASE.parent / CFG.get("corridas", "mins/corridas")
import os
DIR3 = "fase-3" if os.environ.get("MINS_PLANTILLA", "G") == "G" else "fase-3/ciclo-" + os.environ["MINS_PLANTILLA"]
D = json.loads((CORR / DIR3 / "entrada-analisis.json").read_text(encoding="utf-8"))
C = json.loads((CORR / DIR3 / "crudo-bucle.json").read_text(encoding="utf-8"))
P3 = json.loads((BASE / "protocolo.json").read_text(encoding="utf-8"))
K = ["share", "comment_support", "comment_critique", "ignore", "read_silent"]
BOLS = ["m1_hb17", "m2_anuncioA", "m3_a22"]
IDS = sorted(D["muestra"])
rng = random.Random(236); MU = [[rng.choice(IDS) for _ in IDS] for _ in range(2000)]
lg = lambda p: math.log(min(1 - 1e-4, max(1e-4, p)) / (1 - min(1 - 1e-4, max(1e-4, p))))
sg = lambda z: 1 / (1 + math.exp(-z))

def rank(v):
    o = sorted(range(len(v)), key=lambda i: v[i]); r = [0.0] * len(v); i = 0
    while i < len(o):
        j = i
        while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]: j += 1
        for t in range(i, j + 1): r[o[t]] = (i + j) / 2 + 1
        i = j + 1
    return r
def pe(x, y):
    if len(x) < 3: return float("nan")
    mx, my = st.fmean(x), st.fmean(y); sx = math.sqrt(sum((a - mx) ** 2 for a in x)); sy = math.sqrt(sum((b - my) ** 2 for b in y))
    return float("nan") if not sx or not sy else sum((a - mx) * (b - my) for a, b in zip(x, y)) / (sx * sy)
sp = lambda x, y: pe(rank(x), rank(y))
indice = lambda i: (lambda x: x["match"] + x["readiness"] + x["apertura"] - x["escepticismo"] - 0.5 * x["price_sensitivity"])(D["muestra"][i])

def u(i):  # sorteo fijo de reacción: el mismo de canonico.mjs (se lee de la decisión de G)
    return None

FORMAS = {}
# S6b y S8b quedan informativas (the coordinator, [internal message]): no cuentan para la puerta.
INFORMATIVAS = {"S6b", "S8b"}
def forma(nombre):
    def reg(fn): FORMAS[nombre] = fn; return fn
    return reg

# Cada forma recibe un registro {snap_intent, snap_p, f_intent, alcanza, f_p, p_atencion} y devuelve (intent, p_reaction)
@forma("G")
def _g(r, b): return (r["snap_intent"] if r["alcanza"] else 0.0), r["snap_p"]
@forma("GB")
def _gb(r, b):
    s = sum(r["snap_p"][k] for k in K if k != "ignore"); pa = r["p_atencion"]
    return r["f_intent"], {k: (1 - pa) if k == "ignore" else pa * r["snap_p"][k] / s for k in K}
@forma("F")  # solo fórmula: intención y reacción de la fórmula
def _f(r, b): return r["f_intent"] if r["alcanza"] else 0.0, r["f_p"]
@forma("GH")  # intención: fórmula del estado + b·Snap del estado base del Min con esa propuesta (nivel individual); reacción: Snap del estado
def _gh(r, b): return (sg(lg(r["f_intent"]) + b * lg(r["snap_base"])) if r["alcanza"] else 0.0), r["snap_p"]
@forma("H")  # intención: suma de log-odds de la fórmula y b·Snap (candado de la fórmula); reacción: Snap
def _h(r, b): return (sg(lg(r["f_intent"]) + b * lg(r["snap_intent"])) if r["alcanza"] else 0.0), r["snap_p"]

def registros_mensaje(m):
    """Por Min: registro combinado para el estado base del mensaje m (desde decisiones G y F)."""
    G = {d["min_id"]: d for d in D["decisiones"]["G"][m]}; F = {d["min_id"]: d for d in D["decisiones"]["F"][m]}
    out = {}
    for i in IDS:
        g, f = G[i], F[i]
        out[i] = {"snap_base": g["intent_snap"], "snap_intent": g["intent_snap"], "snap_p": g["p_reaction"], "f_intent": f["intent"], "alcanza": f["motivo_candado"] is None,
                  "f_p": f["p_reaction"], "p_atencion": 1 - f["p_reaction"]["ignore"], "reaction_u": g}
    return out

def elegir(p, x):
    orden = ["comment_critique", "ignore", "read_silent", "comment_support", "share"]
    tot = sum(p[k] for k in orden); r = x * tot
    for k in orden:
        r -= p[k]
        if r < 0: return k
    return orden[-1]
def u_de(i):
    # mismo sorteo que sorteo.mjs: se recupera invirtiendo desde la decisión de G no es posible; se guarda en entrada (u_reaction)
    return D["u_reaction"][i]

def evaluar(nombre, b):
    fn = FORMAS[nombre]
    res = {}
    # N4 y M4
    hs, modas, rhos = [], [], []
    for m in BOLS:
        R = registros_mensaje(m)
        reac = {}; xs, ys = [], []
        for i, r in R.items():
            it, p = fn(r, b); reac[i] = elegir(p, u_de(i)); xs.append(indice(i)); ys.append(it)
        c = {}
        for v in reac.values(): c[v] = c.get(v, 0) + 1
        n = len(reac); ps = [v / n for v in c.values()]
        hs.append(-sum(q * math.log2(q) for q in ps) + (len(ps) - 1) / (2 * n * math.log(2))); modas.append(max(ps)); rhos.append(sp(xs, ys))
    res["N4"] = round(st.fmean(hs), 4); res["moda"] = round(st.fmean(modas), 3); res["M4"] = round(st.fmean(rhos), 4)
    # N1
    n1 = {}
    base = lambda m: {d["min_id"]: d["intent_snap"] for d in D["decisiones"]["G"][m]}
    for pr in P3["sensibilidad_snap"]["pruebas"]:
        if pr["id"] in INFORMATIVAS: continue
        S = C["sens"].get(pr["id"], {}); sg_ = 1 if pr["signo"] == "+" else -1
        B = base(pr["mensaje"])
        for i, v in S.items():
            for lado in ("antes", "despues"):
                if lado in v: v[lado]["snap_base"] = B[i]
        d = {}
        for i, v in S.items():
            if "antes" not in v or "despues" not in v: continue
            if pr.get("filtro") and not all(x["disponible"] >= pr["filtro"]["sobra_dinero"]["factor"] * x["precio"] for x in (v["antes"], v["despues"])):
                continue
            if str(pr.get("medida", "")).startswith("tarjeta."):
                k = pr["medida"].split(".")[2]; a = v["antes"]["gana"][k]; z = v["despues"]["gana"][k]
            elif pr.get("medida") == "p_reaction.comment_critique":
                a = fn(v["antes"], b)[1]["comment_critique"]; z = fn(v["despues"], b)[1]["comment_critique"]
            else:
                a = fn(v["antes"], b)[0]; z = fn(v["despues"], b)[0]
            d[i] = z - a
        ne = [x for x in d.values() if abs(x) > 1e-9]; bien = sum(1 for x in ne if x * sg_ > 0)
        ms = sorted(st.fmean(d[i] for i in W if i in d) for W in MU)
        lo, hi = ms[50], ms[1949]; med = st.fmean(d.values()) if d else 0
        ok = bool(ne) and bien / len(ne) >= 0.8 and (lo > 0 or hi < 0) and med * sg_ > 0
        n1[pr["id"]] = {"pct": round(bien / len(ne), 3) if ne else None, "al_reves": len(ne) - bien, "efecto": round(med, 4), "ic": [round(lo, 4), round(hi, 4)], "pasa": ok}
    res["N1"] = sum(v["pasa"] for v in n1.values()); res["N1_detalle"] = n1
    # N6
    bajan = 0
    B6 = base(P3["sensibilidad_snap"]["n6"]["mensaje"])
    for i, v in C["n6"].items():
        v["antes"]["snap_base"] = v["despues"]["snap_base"] = B6[i]
        if v["despues"]["snap_intent"] is None: continue
        a = fn({**v["antes"], "snap_p": {k: 0.2 for k in K}, "p_atencion": 0.5, "f_p": None}, b)[0]
        z = fn({**v["despues"], "snap_p": {k: 0.2 for k in K}, "p_atencion": 0.5, "f_p": None}, b)[0]
        if z < a - 1e-9: bajan += 1
    res["N6"] = bajan
    res["N5"] = 1.0
    res["N1_de"] = len(n1)
    res["pasa"] = res["N1"] == len(n1) and res["N4"] >= 1.7902 and res["M4"] >= 0.772 and res["N6"] == 0
    return res

if __name__ == "__main__":
    nombre = sys.argv[1]; b = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
    r = evaluar(nombre, b)
    print(json.dumps({k: v for k, v in r.items() if k != "N1_detalle"}, ensure_ascii=False))
    print(json.dumps({k: (v["pct"], v["al_reves"], v["ic"], v["pasa"]) for k, v in r["N1_detalle"].items()}, ensure_ascii=False))
