"""Análisis del protocolo 235-v2. Lee solo registros.jsonl, llamadas.jsonl y protocolo.json; escribe numeros.json.
Reproducible y sin red:  python -I experimento/scripts/analizar.py
Solo biblioteca estándar. Bootstrap por Min y permutaciones con semilla del protocolo."""
import json, math, random, re, statistics as st
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
PROT = json.loads((BASE / "protocolo.json").read_text(encoding="utf-8"))
REG = [json.loads(l) for l in (BASE / "registros.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
LLA = [json.loads(l) for l in (BASE / "llamadas.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
MUESTRA = {m["min_id"]: m for m in json.loads((BASE / "muestra.json").read_text(encoding="utf-8"))["mins"]}
K = ["share", "comment_support", "comment_critique", "ignore", "read_silent"]
CONDS = [c for c in ["A", "B", "C", "D", "E"] if any(r["condicion"] == c for r in REG)]
MENS = PROT["fijos"]["mensajes"]["ids"]
CORR = PROT["analisis"]["corridas_para_comparar_condiciones"]
BOOT = PROT["analisis"]["bootstrap"]
NB, SEMILLA = BOOT["B"], BOOT["semilla"]
METR = {m["id"]: m for m in PROT["metricas"]}
PRIM = [c["par"] for c in PROT["comparaciones"]["primarias"]]
SECU = [c["par"] for c in PROT["comparaciones"]["secundarias"]]
IDS = sorted(MUESTRA)

ok = defaultdict(dict)  # (c, m, r) -> {min: reg}
for r in REG:
    if r["estado_decision"] == "ok":
        ok[(r["condicion"], r["mensaje"], r["corrida"])][r["min_id"]] = r


def r4(x):
    return None if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x))) else round(x, 4)


def media(xs):
    xs = [x for x in xs if x is not None and not (isinstance(x, float) and math.isnan(x))]
    return st.fmean(xs) if xs else float("nan")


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
    if len(x) < 3:
        return float("nan")
    mx, my = st.fmean(x), st.fmean(y)
    sx = math.sqrt(sum((a - mx) ** 2 for a in x)); sy = math.sqrt(sum((b - my) ** 2 for b in y))
    return float("nan") if sx == 0 or sy == 0 else sum((a - mx) * (b - my) for a, b in zip(x, y)) / (sx * sy)


def spearman(x, y):
    return pearson(rank(x), rank(y))


def kappa(a, b):
    n = len(a)
    if not n:
        return float("nan")
    po = sum(x == y for x, y in zip(a, b)) / n
    ca, cb = Counter(a), Counter(b)
    pe = sum(ca[k] * cb[k] for k in set(ca) | set(cb)) / (n * n)
    return float("nan") if pe == 1 else (po - pe) / (1 - pe)


def multiset(ids):
    """El bootstrap remuestrea Mins: cada Min elegido aporta todos sus mensajes y corridas con su peso."""
    return Counter(ids)


# ---------- primitivas ponderadas por Min ----------
def reparto(c, m, r, W):
    cnt, n = Counter(), 0
    for i, w in W.items():
        x = ok[(c, m, r)].get(i)
        if x:
            cnt[x["reaction"]] += w; n += w
    return {k: cnt[k] / n for k in K} if n else None


def tvd(p, q):
    return 0.5 * sum(abs(p[k] - q[k]) for k in K) if p and q else float("nan")


def m1_delta(f, g, W):
    entre = media(tvd(reparto(f, m, r, W), reparto(g, m, s, W)) for m in MENS for r in CORR for s in CORR)
    rf = media(tvd(reparto(f, m, 1, W), reparto(f, m, 2, W)) for m in MENS)
    rg = media(tvd(reparto(g, m, 1, W), reparto(g, m, 2, W)) for m in MENS)
    return entre, (rf + rg) / 2, entre - (rf + rg) / 2


def pares(f, r, g, s, m, W):
    A, B = ok[(f, m, r)], ok[(g, m, s)]
    return [(A[i], B[i], w) for i, w in W.items() if i in A and i in B]


def acuerdo(f, r, g, s, W, campo="reaction"):
    num = den = 0
    for m in MENS:
        for a, b, w in pares(f, r, g, s, m, W):
            num += w * (a[campo] == b[campo]); den += w
    return num / den if den else float("nan")


def difabs(f, r, g, s, W, campo):
    num = den = 0
    for m in MENS:
        for a, b, w in pares(f, r, g, s, m, W):
            num += w * abs(a[campo] - b[campo]); den += w
    return num / den if den else float("nan")


def combos(f, g):
    return [(1, 2)] if f == g else [(r, s) for r in CORR for s in CORR]


def m2(f, g, W, campo="reaction", fn=acuerdo):
    entre = media(fn(f, r, g, s, W, campo) for r, s in combos(f, g))
    rf, rg = fn(f, 1, f, 2, W, campo), fn(g, 1, g, 2, W, campo)
    return entre, (rf + rg) / 2, entre - (rf + rg) / 2


def entropia_mm(c, m, r, W):
    cnt, n = Counter(), 0
    for i, w in W.items():
        x = ok[(c, m, r)].get(i)
        if x:
            cnt[x["reaction"]] += w; n += w
    if not n:
        return float("nan"), float("nan")
    p = [v / n for v in cnt.values() if v]
    h = -sum(q * math.log2(q) for q in p) + (len(p) - 1) / (2 * n * math.log(2))
    return h, max(p)


def m3(c, W):
    hs, ms = zip(*[entropia_mm(c, m, r, W) for m in MENS for r in CORR])
    return media(hs), media(ms)


def puntaje(x):
    return x["match"] + x["readiness"] + x["apertura"] - x["escepticismo"] - 0.5 * x["price_sensitivity"]


def m4(c, W, campo="intent", rasgo=None):
    vals = []
    for m in MENS:
        for r in CORR:
            xs, ys = [], []
            for i, w in W.items():
                x = ok[(c, m, r)].get(i)
                if x and x[campo] is not None:
                    v = MUESTRA[i][rasgo] if rasgo else puntaje(MUESTRA[i])
                    xs += [v] * w; ys += [x[campo]] * w
            vals.append(spearman(xs, ys))
    return media(vals)


# ---------- bootstrap ----------
rng = random.Random(SEMILLA)
MUESTRAS = [multiset(rng.choice(IDS) for _ in IDS) for _ in range(NB)]
W0 = multiset(IDS)


def boot(fn):
    d0 = fn(W0)
    ds = [fn(W) for W in MUESTRAS]
    ds = [d for d in ds if not math.isnan(d)]
    if not ds or math.isnan(d0):
        return {"valor": r4(d0), "ic95": None, "p": None}
    ds.sort()
    lo, hi = ds[int(0.025 * len(ds))], ds[int(0.975 * len(ds)) - 1]
    p = min(1.0, 2 * min(sum(d <= 0 for d in ds) / len(ds), sum(d >= 0 for d in ds) / len(ds)))
    return {"valor": r4(d0), "ic95": [r4(lo), r4(hi)], "p": r4(p)}


def holm(ps):
    idx = sorted((p, k) for k, p in ps.items() if p is not None)
    out, m, mx = {}, len(idx), 0
    for j, (p, k) in enumerate(idx):
        mx = max(mx, min(1, (m - j) * p))
        out[k] = mx
    return out


def veredicto(padj, efecto, umbral):
    if padj is None or efecto is None:
        return "sin datos"
    if padj < 0.05 and abs(efecto) >= umbral:
        return "diferencia real"
    if padj < 0.05:
        return "diferencia pequeña"
    return "no distinguible del ruido"


TODOS = [f"{a}-{b}" for a, b in combinations(CONDS, 2)]
num = {"protocolo": PROT["protocolo"], "condiciones": CONDS, "registros": len(REG), "llamadas": len(LLA),
       "bootstrap": {"B": NB, "semilla": SEMILLA}, "primarias": PRIM, "secundarias": SECU}

# ---------- M7 formato ----------
m7 = {}
for c in CONDS:
    rs = [r for r in REG if r["condicion"] == c and r["corrida"] in CORR]
    ls = [l for l in LLA if l["condicion"] == c and l["etapa"] == "decision" and l["corrida"] in CORR]
    lt = [l for l in LLA if l["condicion"] == c and l["etapa"] == "razon"]
    e = Counter(r["estado_decision"] for r in rs)
    m7[c] = {"esperados": len(rs), "validos": e["ok"], "tasa_fallo": r4(1 - e["ok"] / len(rs)) if rs else None,
             "por_estado": dict(e), "motivos_invalido": dict(Counter(r["error_decision"] for r in rs if r["estado_decision"] == "invalido")),
             "llamadas": len(ls), "llamadas_con_reintento": sum(len(l["intentos"]) > 1 for l in ls),
             "llamadas_fallo_final": sum(l["estado_final"] == "fallo_llamada" for l in ls),
             "llamadas_truncadas": sum(any(i.get("finish_reason") == "length" for i in l["intentos"]) for l in ls)}
    if c == "D":
        et = Counter(r["estado_texto"] for r in rs)
        m7[c]["texto"] = {"por_estado": dict(et), "llamadas_razon": len(lt), "con_reintento": sum(len(l["intentos"]) > 1 for l in lt)}
num["M7_formato"] = m7

# ---------- M1 ----------
m1 = {"reparto": {}, "medias": {}, "comparaciones": {}}
for c in CONDS:
    labs = [r["reaction"] for (cc, m, rr), d in ok.items() if cc == c and rr in CORR for r in d.values()]
    n = len(labs) or 1
    m1["reparto"][c] = {k: r4(labs.count(k) / n) for k in K} | {"n": len(labs)}
    m1["medias"][c] = {}
    for m in MENS:
        its = [x for r in CORR for x in ok[(c, m, r)].values()]
        m1["medias"][c][m] = {"intent": r4(media(x["intent"] for x in its)), "sentiment": r4(media(x["sentiment"] for x in its)),
                              "would_share": r4(media(float(x["would_share"]) for x in its)), "n": len(its)}
for par in TODOS:
    f, g = par.split("-")
    e, rr, _ = m1_delta(f, g, W0)
    m1["comparaciones"][par] = {"tvd_entre": r4(e), "tvd_ruido": r4(rr), "delta": boot(lambda W: m1_delta(f, g, W)[2])}
num["M1_reparto"] = m1

# ---------- M2 ----------
m2o = {"ruido": {}, "comparaciones": {}}
for c in CONDS:
    m2o["ruido"][c] = {"acuerdo_reaction": r4(acuerdo(c, 1, c, 2, W0)), "acuerdo_would_share": r4(acuerdo(c, 1, c, 2, W0, "would_share")),
                       "intent_dif_abs": r4(difabs(c, 1, c, 2, W0, "intent")), "sentiment_dif_abs": r4(difabs(c, 1, c, 2, W0, "sentiment"))}
for par in TODOS:
    f, g = par.split("-")
    e, rr, _ = m2(f, g, W0)
    ks = [kappa([a["reaction"] for a, b, w in pares(f, r, g, s, m, W0)], [b["reaction"] for a, b, w in pares(f, r, g, s, m, W0)]) for m in MENS for r, s in combos(f, g)]
    sp = [spearman([a["intent"] for a, b, w in pares(f, r, g, s, m, W0)], [b["intent"] for a, b, w in pares(f, r, g, s, m, W0)]) for m in MENS for r, s in combos(f, g)]
    m2o["comparaciones"][par] = {
        "acuerdo_entre": r4(e), "acuerdo_ruido": r4(rr), "kappa": r4(media(ks)), "intent_spearman": r4(media(sp)),
        "delta_acuerdo": boot(lambda W: m2(f, g, W)[2]),
        "delta_would_share": boot(lambda W: m2(f, g, W, "would_share")[2]),
        "delta_intent_dif_abs": boot(lambda W: m2(f, g, W, "intent", difabs)[2]),
        "delta_sentiment_dif_abs": boot(lambda W: m2(f, g, W, "sentiment", difabs)[2]),
    }
# acuerdo esperado exacto para Snap (Σ p·q)
esp = {}
for c in [x for x in CONDS if x in ("D", "E")]:
    vals = []
    for m in MENS:
        A, B = ok[(c, m, 1)], ok[(c, m, 2)]
        for i in A:
            if i in B and A[i]["p_reaction"] and B[i]["p_reaction"]:
                vals.append(sum(A[i]["p_reaction"][k] * B[i]["p_reaction"][k] for k in K))
    esp[c] = {"acuerdo_esperado_r1_r2": r4(media(vals)), "acuerdo_observado_r1_r2": m2o["ruido"][c]["acuerdo_reaction"]}
for par in TODOS:
    f, g = par.split("-")
    if f in ("D", "E") and g in ("D", "E"):
        vals = []
        for m in MENS:
            for r, s in combos(f, g):
                A, B = ok[(f, m, r)], ok[(g, m, s)]
                vals += [sum(A[i]["p_reaction"][k] * B[i]["p_reaction"][k] for k in K) for i in A if i in B]
        esp[par] = {"acuerdo_esperado": r4(media(vals))}
m2o["snap_acuerdo_esperado"] = esp
num["M2_coincidencia"] = m2o

# ---------- M3 ----------
def textos(c, m, r):
    return [x["reason"] for x in ok[(c, m, r)].values() if x.get("reason")]


def jac(rs):
    S = [set(re.findall(r"[a-záéíóúñü]{4,}", x.lower())) for x in rs]
    ps = list(combinations(range(len(S)), 2))
    return media((len(S[i] & S[j]) / len(S[i] | S[j])) if S[i] | S[j] else 1 for i, j in ps) if ps else float("nan")


m3o = {"por_condicion": {}, "comparaciones": {}}
for c in CONDS:
    h, mo = m3(c, W0)
    fil = []
    for m in MENS:
        for r in CORR:
            its = list(ok[(c, m, r)].values())
            rs = textos(c, m, r)
            fil.append({"sd_sent": st.pstdev([x["sentiment"] for x in its]) if len(its) > 1 else float("nan"),
                        "sd_int": st.pstdev([x["intent"] for x in its]) if len(its) > 1 else float("nan"),
                        "razones_distintas": len({x.strip().lower() for x in rs}) / len(rs) if rs else None,
                        "inicios_distintos": len({" ".join(x.lower().split()[:4]) for x in rs}) / len(rs) if rs else None,
                        "jaccard": jac(rs) if rs else None})
    hr = [entropia_mm(c, m, 1, W0)[0] - entropia_mm(c, m, 2, W0)[0] for m in MENS]
    m3o["por_condicion"][c] = {"entropia_mm_bits": r4(h), "peso_moda": r4(mo), "sd_sentiment": r4(media(x["sd_sent"] for x in fil)),
                               "sd_intent": r4(media(x["sd_int"] for x in fil)),
                               "razones_distintas_frac": r4(media(x["razones_distintas"] for x in fil)),
                               "inicios_distintos_frac": r4(media(x["inicios_distintos"] for x in fil)),
                               "jaccard_razones": r4(media(x["jaccard"] for x in fil)),
                               "dif_entropia_entre_corridas": r4(media(abs(x) for x in hr))}
for par in TODOS:
    f, g = par.split("-")
    m3o["comparaciones"][par] = {"dif_entropia": boot(lambda W: m3(f, W)[0] - m3(g, W)[0]), "dif_moda": boot(lambda W: m3(f, W)[1] - m3(g, W)[1])}
num["M3_diversidad"] = m3o

# ---------- M4 ----------
RASG = ["match", "readiness", "apertura", "curiosidad", "escepticismo", "price_sensitivity", "availableMXN", "presion_social"]
SIGNO = {"match": 1, "readiness": 1, "apertura": 1, "curiosidad": 1, "escepticismo": -1, "price_sensitivity": -1}
m4o = {"por_condicion": {}, "comparaciones": {}}
for c in CONDS:
    rs = {k: r4(m4(c, W0, "intent", k)) for k in RASG}
    m4o["por_condicion"][c] = {"rho_indice_intent": r4(m4(c, W0)), "rho_indice_sentiment": r4(m4(c, W0, "sentiment")),
                               "rho_rasgo_intent": rs, "signos_esperados": f"{sum(1 for k, s in SIGNO.items() if (rs[k] or 0) * s > 0)}/{len(SIGNO)}"}
for par in TODOS:
    f, g = par.split("-")
    m4o["comparaciones"][par] = {"dif_rho": boot(lambda W: m4(f, W) - m4(g, W))}
num["M4_ficha"] = m4o

# ---------- M5 calibración contra A ----------
def calib(c, W):
    br, brb, ll, brw, brwb = [], [], [], [], []
    pairs = []
    for m in MENS:
        obs = [ok[("A", m, r)] for r in CORR]
        cnt = Counter(x["reaction"] for o in obs for x in o.values())
        tot = sum(cnt.values()) or 1
        base = {k: cnt[k] / tot for k in K}
        wsb = media(float(x["would_share"]) for o in obs for x in o.values())
        for i, w in W.items():
            for r in CORR:
                d = ok[(c, m, r)].get(i)
                if not d or not d["p_reaction"]:
                    continue
                for o in obs:
                    if i not in o:
                        continue
                    y = o[i]["reaction"]
                    br += [sum((d["p_reaction"][k] - (k == y)) ** 2 for k in K)] * w
                    brb += [sum((base[k] - (k == y)) ** 2 for k in K)] * w
                    ll += [-math.log(max(d["p_reaction"][y], 1e-6))] * w
                    yw = float(o[i]["would_share"])
                    brw += [(d["p_would_share"] - yw) ** 2] * w
                    brwb += [(wsb - yw) ** 2] * w
                    pairs += [(d["p_reaction"][k], int(k == y)) for k in K] * w
    return br, brb, ll, brw, brwb, pairs


m5 = {}
for c in [x for x in CONDS if x in ("D", "E")]:
    br, brb, ll, brw, brwb, pairs = calib(c, W0)
    cortes = [0, .1, .2, .4, .6, .8, 1.0001]
    bins = []
    for lo, hi in zip(cortes, cortes[1:]):
        s = [(p, y) for p, y in pairs if lo <= p < hi]
        if s:
            bins.append({"rango": f"{lo:g}-{min(hi, 1):g}", "n": len(s), "p_media": r4(media(p for p, _ in s)), "frecuencia_A": r4(media(y for _, y in s))})
    ece = sum(b["n"] * abs(b["p_media"] - b["frecuencia_A"]) for b in bins) / (len(pairs) or 1)

    def bss(W, c=c):
        b, bb, *_ = calib(c, W)
        return 1 - media(b) / media(bb) if b else float("nan")
    m5[c] = {"brier": r4(media(br)), "brier_base_reparto_A": r4(media(brb)), "BSS": boot(bss), "logloss": r4(media(ll)), "ece": r4(ece),
             "bins": bins, "brier_would_share": r4(media(brw)), "brier_would_share_base": r4(media(brwb)),
             "BSS_would_share": r4(1 - media(brw) / media(brwb)) if brw else None}
num["M5_calibracion"] = m5

# ---------- M6 posición (B y C) ----------
def llamadas_pos(c, rs):
    by = defaultdict(list)
    for (cc, m, r), d in ok.items():
        if cc == c and r in rs:
            for x in d.values():
                if x["posicion"] is not None:
                    by[x["llamada_id"]].append(x)
    return by


def stats_pos(grupos):
    out = {"intent": [], "sentiment": [], "palabras": [], "tvd_tercios": []}
    for xs in grupos.values():
        if len(xs) < 3:
            continue
        n = max(x["n_en_llamada"] for x in xs)
        q = [x["posicion"] / (n - 1) for x in xs]
        out["intent"].append(spearman(q, [x["intent"] for x in xs]))
        out["sentiment"].append(spearman(q, [x["sentiment"] for x in xs]))
        out["palabras"].append(spearman(q, [len(x["reason"].split()) for x in xs]))
        t1 = [x for x in xs if x["posicion"] < n / 3]; t3 = [x for x in xs if x["posicion"] >= 2 * n / 3]
        if t1 and t3:
            p1 = {k: sum(x["reaction"] == k for x in t1) / len(t1) for k in K}; p3 = {k: sum(x["reaction"] == k for x in t3) / len(t3) for k in K}
            out["tvd_tercios"].append(tvd(p1, p3))
    return {k: media(v) for k, v in out.items()}


rngp = random.Random(SEMILLA)
m6 = {}
for c in [x for x in CONDS if x in ("B", "C")]:
    g = llamadas_pos(c, CORR)
    obs = stats_pos(g)
    NP = 10000 if c == "B" else 2000
    perm = {k: [] for k in obs}
    for _ in range(NP):
        gp = {}
        for lid, xs in g.items():
            pos = [x["posicion"] for x in xs]; rngp.shuffle(pos)
            gp[lid] = [dict(x, posicion=p) for x, p in zip(xs, pos)]
        sp = stats_pos(gp)
        for k in obs:
            perm[k].append(sp[k])
    pv = {k: r4(sum(abs(v) >= abs(obs[k]) - 1e-12 for v in perm[k] if not math.isnan(v)) / max(1, sum(not math.isnan(v) for v in perm[k]))) for k in obs}

    def orden_puro(W, c=c):
        return acuerdo(c, 1, c, 3, W) - acuerdo(c, 1, c, 2, W)
    m6[c] = {"spearman_pos_intent": r4(obs["intent"]), "spearman_pos_sentiment": r4(obs["sentiment"]), "spearman_pos_palabras": r4(obs["palabras"]),
             "tvd_primer_vs_ultimo_tercio": r4(obs["tvd_tercios"]), "p_permutacion": pv, "permutaciones": NP,
             "acuerdo_r1_r3_mismo_orden": r4(acuerdo(c, 1, c, 3, W0)), "acuerdo_r1_r2_otro_orden": r4(acuerdo(c, 1, c, 2, W0)),
             "orden_puro": boot(orden_puro)}
num["M6_posicion"] = m6

# ---------- M8 costo ----------
TAR = (0.10, 0.01, 0.50)
m8 = {}
for c in CONDS:
    ls = [l for l in LLA if l["condicion"] == c and l["corrida"] in CORR]
    tot = Counter()
    seg = []
    for l in ls:
        for k, v in (l.get("usage_suma_intentos") or {}).items():
            if isinstance(v, (int, float)):
                tot[k] += v
        seg.append(l["segundos_suma"])
    nmins = len([r for r in REG if r["condicion"] == c and r["corrida"] in CORR]) or 1
    pt, ct, comp, rt = tot["prompt_tokens"], tot["cached_tokens"], tot["completion_tokens"], tot["reasoning_tokens"]
    usd = (TAR[0] * (pt - ct) + TAR[1] * ct + TAR[2] * comp) / 1e6
    seg.sort()
    dec = [l for l in ls if l["etapa"] == "decision"]
    sd = sorted(l["segundos_suma"] for l in dec)
    m8[c] = {"llamadas": len(ls), "por_etapa": dict(Counter(l["etapa"] for l in ls)),
             "prompt_tokens": pt, "cached_tokens": ct, "completion_tokens": comp, "reasoning_tokens": rt, "snap_input_tokens": tot["input_tokens"],
             "tokens_savant_por_min": r4((pt + comp) / nmins), "snap_input_por_min": r4(tot["input_tokens"] / nmins),
             "usd_savant_tarifa_post_promo": r4(usd), "usd_savant_por_min": round(usd / nmins, 7), "usd_snap": None,
             "segundos_suma": r4(sum(seg)), "segundos_por_min": r4(sum(seg) / nmins),
             "mediana_s_llamada_decision": r4(st.median(sd)) if sd else None, "p95_s_llamada_decision": r4(sd[int(0.95 * (len(sd) - 1))]) if sd else None}
num["M8_costo"] = m8
num["M8_nota"] = "USD Savant = (0.10·(prompt−cached) + 0.01·cached + 0.50·completion)/1e6 (tarifa tras la promoción); completion ya incluye reasoning. Snap sin tarifa documentada (null). D incluye fenotipos (corrida 1 y 2), decisión y razón."

# ---------- veredictos de primarias (Holm por métrica) ----------
U = {k: METR[k]["umbral_practico"] for k in METR}
metricas_prim = {
    "M1_tvd": (lambda p: num["M1_reparto"]["comparaciones"][p]["delta"], U["M1_reparto"]),
    "M2_acuerdo_reaction": (lambda p: num["M2_coincidencia"]["comparaciones"][p]["delta_acuerdo"], U["M2_coincidencia"]["acuerdo_reaction"]),
    "M2_intent_dif_abs": (lambda p: num["M2_coincidencia"]["comparaciones"][p]["delta_intent_dif_abs"], U["M2_coincidencia"]["intent_dif_abs"]),
    "M2_sentiment_dif_abs": (lambda p: num["M2_coincidencia"]["comparaciones"][p]["delta_sentiment_dif_abs"], U["M2_coincidencia"]["sentiment_dif_abs"]),
    "M3_entropia": (lambda p: num["M3_diversidad"]["comparaciones"][p]["dif_entropia"], U["M3_diversidad"]["entropia_bits"]),
    "M3_moda": (lambda p: num["M3_diversidad"]["comparaciones"][p]["dif_moda"], U["M3_diversidad"]["moda"]),
    "M4_rho": (lambda p: num["M4_ficha"]["comparaciones"][p]["dif_rho"], U["M4_ficha"]),
}
ver = {}
for nom, (get, umb) in metricas_prim.items():
    prs = [p for p in PRIM if p in TODOS]
    ps = {p: get(p)["p"] for p in prs}
    adj = holm(ps)
    ver[nom] = {p: {"efecto": get(p)["valor"], "ic95": get(p)["ic95"], "p": ps[p], "p_holm": r4(adj.get(p)), "umbral": umb,
                    "veredicto": veredicto(adj.get(p), get(p)["valor"], umb)} for p in prs}
num["veredictos_primarias"] = ver
num["nota_secundarias"] = "Las comparaciones secundarias se reportan solo como descripción (protocolo.comparaciones.regla)."

(BASE / "numeros.json").write_text(json.dumps(num, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(json.dumps({"registros": len(REG), "llamadas": len(LLA), "condiciones": CONDS}))