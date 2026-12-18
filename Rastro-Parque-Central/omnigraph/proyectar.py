"""Genera, o verifica con --check, los dos lotes de diseño de esta edición."""
import argparse
from hashlib import sha256
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parent
PLAN = ROOT.parent
MES = PLAN / "ejemplos" / "mesa"
CHECK = argparse.ArgumentParser()
CHECK.add_argument("--check", action="store_true")
VERIFY_ONLY = CHECK.parse_args().check
nodes, links, ids = [], [], set()
def read(path):
    return json.loads(path.read_text(encoding="utf8"))
def sha(path):
    return sha256(path.read_bytes()).hexdigest()
def node(kind, key, **attrs):
    assert (kind, key) not in ids, (kind, key)
    ids.add((kind, key))
    nodes.append({"type": kind, "data": {"slug": key, **attrs}})
def edge(kind, src, dst, **attrs):
    links.append({"edge": kind, "from": src, "to": dst, "data": attrs})
def save(name):
    path = ROOT / (name + ".jsonl")
    body = "".join(json.dumps(r, ensure_ascii=False, separators=(",",":"))+"\n"
                   for r in nodes + links).encode("utf8")
    if VERIFY_ONLY:
        if path.read_bytes() != body:
            raise SystemExit("Desactualizado: " + path.name)
    else:
        path.write_bytes(body)
    print(name, len(nodes), "nodos", len(links), "aristas")
    nodes.clear()
    links.clear()

tasks = read(PLAN / "tareas/backlog.json")
catalog = {t["id"]: t for t in tasks}
assert len(tasks) == len(catalog)
resolved = set()
while len(resolved) < len(tasks):
    ready = {key for key, t in catalog.items() if set(t["depends"]) <= resolved}
    assert ready - resolved, "Ciclo o referencia ausente"
    resolved |= ready

parts = [
    ("base", "Contratos y audiencia", "El caso manual fija el significado de cada métrica.", "02-arquitectura", "conteo", "Separar impresiones y personas. Proteger la identidad de A y B.", "R01 R02 R07 R10"),
    ("sociedad", "Población y motor", "La semilla y la exposición se fijan antes de comparar.", "03-sociedad", "simetria", "Mismos vecinos, mismos destinatarios y memorias independientes.", "R04 R05 R06 R13 R14 R15 R17 R19 R20"),
    ("voces", "Lenguaje y colas", "Solo se redactan acciones ya decididas.", "04-subq", "cupo", "Nunca crear acciones por haber solicitado una frase.", "R03 R08 R16 S01"),
    ("critica", "Evaluación y crítica", "Separar al autor de quien busca la refutación.", "09-elephant-goldfish", "citas", "Descartar afirmaciones sin recorrido público. Conservar la objeción.", "H01 H02 R11 R12 R18 R22"),
    ("grafo", "Instantáneas y relaciones", "Un escritor por versión y lectura coherente de la ronda.", "10-omnigraph", "version", "Todo resultado tiene mundo, corte y origen comprobables.", "G01 G02 G03"),
    ("camara", "Cámara y visibilidad", "Solo se dibuja el espacio visible. Una ficha no escribe eventos.", "11-parque-central", "conservacion", "Mantener identidad y recuentos aunque se agreguen figuras.", "R09 V01 V02 V03 V05 R21"),
    ("campana", "Promoción e intervención", "Una campaña tiene identidad y presupuesto propios.", "08-mundo-visual", "origen", "Nunca sumar una exposición pagada al alcance orgánico.", "V04"),
]
mapping = {}
for key, title, memo, chapter, rule, condition, affected in parts:
    node("Component", key, label=title)
    node("Decision", "d-"+key, rationale=memo, source="plan/"+chapter+".md")
    node("Rule", rule, criterion=condition)
    edge("Governs", "d-"+key, key)
    edge("Enforces", key, rule)
    for task in affected.split():
        assert task not in mapping
        mapping[task] = key
assert set(catalog) == set(mapping)
sample = read(PLAN / "ejemplos/escala.json")
assert sum(d["personas"] for d in sample["distritos"]) == 10000
assert sum(d["hilos"] for d in sample["distritos"]) == 144
assert sum(sample["parque"]["corrillos"]) == 240
focus = sample["foco"]
assert sample["parque"]["corrillos"][int(focus["corrillo"])-1] == 1+focus["oyentes"]+focus["pasan"]
previous = None
for level, (key, title, height, caption, sprites) in enumerate(sample["escalas"], 1):
    filename = "visual/"+key+".png"
    node("Scale", key, label=title, level=level, minPx=height, example=caption,
         visible=sprites, asset=filename, digest=sha(PLAN / filename))
    for rule in ["conservacion","version","conteo","origen"]:
        edge("Covers", rule, key)
    if level >= 2:
        for rule in ["cupo","citas","simetria"]:
            edge("Covers", rule, key)
    if previous:
        edge("Refines", key, previous)
    previous = key

for worker in sorted({t["role"] for t in tasks}):
    node("Worker", worker, label=worker)
for t in tasks:
    key = t["id"]
    closed = t["status"] == "verificada"
    assert not closed or all(catalog[k]["status"] == "verificada" for k in t["depends"])
    assert t["status"] != "lista" or all(catalog[k]["status"] == "verificada" for k in t["depends"])
    node("Task", key, title=t["title"], phase=t["phase"], state=t["status"],
         low=t["estimate_hours"][0], high=t["estimate_hours"][1], ticket=t["path"], goal=t["objective"])
    node("Deliverable", "out-"+key, area=t["scope"]+" · "+", ".join(t["write"]), evidence=t["evidence"])
    node("Review", "rev-"+key, state="verificada" if closed else "pendiente",
         proof=t.get("proof") or "pendiente", checks=t["accept"])
    edge("AssignedTo", key, t["role"])
    edge("Produces", key, "out-"+key)
    edge("Reviews", "rev-"+key, key)
    edge("Implements", key, mapping[key])
    for dep in t["depends"]:
        edge("DependsOn", key, dep)
save("diseno")

spec = read(MES / "experimento.json")
run = spec["id"]+str(spec["seeds"][0])
node("Run", run, seed=spec["seeds"][0], population=spec["population"], turns=spec["rounds"],
     digest=sha(MES / "personas.json"))
for task in ["R02","G01","H01"]:
    edge("TestsRun", "rev-"+task, run)
for f in spec["facts"]:
    node("Fact", f["id"], body=f["text"])
    edge("BasedOn", run, f["id"])
for c in read(MES / "comunidades.json"):
    node("Community", c["id"], label=c["name"], people=c["primary_count"])
for p in read(MES / "personas.json"):
    pairs = list(p["traits"].items())
    assert len(pairs) == 14 and sum(p["traits"].values()) == p["budget"]
    node("Person", p["id"], alias={"p1":"Teo","p3":"Lía","p5":"Rui"}.get(p["id"],p["id"]),
        names=[k for k,v in pairs], traits=[v for k,v in pairs], budget=p["budget"])
    edge("Home", p["id"], p["home"])
    for secondary in p["also"]:
        edge("AlsoIn", p["id"], secondary)
for link in read(MES / "aristas.json"):
    edge("CanReach", link["src"], link["dst"], weight=link["weight"])
for arm in ("A","B"):
    world = run+"-"+arm
    node("World", world, variant=arm, headline=spec["headlines"][arm])
    edge("VariantOf", world, run)
    thread = read(MES / f"hilo-{arm}.json")
    node("Thread", thread["id"], closed=thread["closed"])
    edge("BelongsTo", thread["id"], world)
    seen = set()
    for e in read(MES / f"eventos-{arm}.json"):
        key = e["id"]
        assert e["arm"] == arm and e["run"] == run and key not in seen
        assert not e["parent"] or e["parent"] in seen
        seen.add(key)
        node("Event", key, ordinal=e["seq"], turn=e["round"], action=e["action"],
            stage=e["stage"], body=e["text"], origin=e["origin"], stance=e["stance"],
            reason=e["reason"], posted=key in thread["posts"])
        for rel, dst in [("InWorld",world), ("ByPerson",e["person"]),("Located",e["community"]),
                         ("Parent",e["parent"]),("InThread",e["thread"])]:
            if dst is not None:
                edge(rel, key, dst)
for i, f in enumerate(read(MES / "lectura.json")["findings"],1):
    key = "manual-"+str(i)
    node("Finding", key, claim=f["claim"], alternative=f["alternative"],
        nextTest=f["next_test"], origin="fixture")
    edge("ChecksFact", key, f["fact_id"])
    for step, event in enumerate(f["path"],1):
        edge("Cites", key, event, position=step)
    for event in f["counterevidence"]:
        edge("Counters", key, event)
save("mesa")
