"""Reconstruye una raíz nueva a partir de los lotes verificados sin modificar otras."""
import argparse
from hashlib import sha256
from pathlib import Path
import subprocess as sp
import json
import shutil

parser = argparse.ArgumentParser(description="Crea y contrasta el grafo local de Rastro")
folder = Path(__file__).resolve().parent
plan = folder.parent
parser.add_argument("--cli", default="omnigraph", help="Ruta al ejecutable oficial")
parser.add_argument("--destino", type=Path, default=folder/"rastro.omni")
parser.add_argument("--ejecucion", type=Path, help="Carpeta de una ejecución de npm run demo")
args = parser.parse_args()
exe = shutil.which(args.cli)
if not exe:
    raise SystemExit("Instala la CLI o indica su ruta mediante --cli")
target = args.destino.resolve()
if target.exists():
    raise SystemExit("El destino ya existe. Indica una carpeta nueva con --destino")
target.parent.mkdir(parents=True,exist_ok=True)
uri = target.as_posix()

def run(*cmd, raw=False):
    data = sp.run([exe, *cmd, *([] if raw else ["--json"])],cwd=plan,
                  text=True,capture_output=True,encoding="utf8")
    if data.returncode:
        raise SystemExit(data.stderr + data.stdout)
    return {} if raw else json.loads(data.stdout)

def load(path,branch="main"):
    for extra in (["--check"],[]):
        result = run("load","--target",uri,"--branch",branch,"--data",str(path),
                     "--mode","append",*extra)
        if result["status"] != ("checked" if extra else "published") or (
            bool(extra) != (result.get("commit") is None)
        ):
            raise SystemExit("Carga incompleta en "+str(path))
    print(Path(path).name, result["status"])

def query(name,branch="main"):
    return run("query",name,"--target",uri,"--branch",branch,
               "--query","./omnigraph/consultas.gq")["rows"]

def verify(path):
    manifest = json.loads((path/"manifest.json").read_text(encoding="utf8"))
    if manifest["state"] != "complete-local":
        raise SystemExit("Ejecución incompleta")
    src = path/"graph.jsonl"
    if sha256(src.read_bytes()).hexdigest() != manifest["hashes"]["graph.jsonl"]:
        raise SystemExit("La huella del grafo no coincide")
    return src, manifest["run"]

if args.ejecucion:
    source, run_id = verify(args.ejecucion.resolve())
print("CLI",run("version")["version"])
lint = run("lint","--schema","./omnigraph/rastro.pg","--query","./omnigraph/consultas.gq")
if lint["errors"]:
    raise SystemExit("Consultas inválidas")
run("init","--schema","./omnigraph/rastro.pg",uri,raw=True)
load("./omnigraph/diseno.jsonl")
load("./omnigraph/mesa.jsonl")
n = len(json.loads((plan/"tareas/backlog.json").read_text(encoding="utf8")))
if query("total_tareas") != [{"total":n}] or query("total_eventos") != [{"total":40}]:
    raise SystemExit("No coinciden las filas iniciales")
print("Tareas", n, "· Ejercicio manual",query("mundos"))
if args.ejecucion:
    branch = "nimbo419" if run_id.startswith("n419-") else "simulacion"
    run("branch","create",branch,"--target",uri)
    load(source,branch)
    rows = [r for r in query("mundos",branch) if r["corrida"]==run_id]
    if {r["variante"] for r in rows}!={"A","B"} or query("total_eventos") != [{"total":40}]:
        raise SystemExit("La pareja está incompleta o el origen perdió su aislamiento")
    print("Rama",branch,rows)
print("Grafo verificado",target)
