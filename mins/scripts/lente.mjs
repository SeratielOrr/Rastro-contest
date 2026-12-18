// Lente: ver los resultados de un grupo de Mins sin cambiar a nadie. Uso: MINS_REGLAS=0.3 node mins/scripts/lente.mjs <id> --corrida bolsillo-10000
import { CORRIDAS, leerJSONL, r3, reglas as R } from "./comun.mjs";
import { cargar, filtrar } from "./extensiones.mjs";
import { lectura } from "./fenotipo.mjs";
const id = process.argv[2], caso = process.argv.includes("--corrida") ? process.argv[process.argv.indexOf("--corrida") + 1] : "bolsillo-10000";
const e = cargar().find((x) => x.id === id);
if (!e || e.tipo !== "lente") { console.error(`lente desconocida: ${id}`); process.exit(2); }
const gs = leerJSONL(`${CORRIDAS}/${caso}/genotipos.jsonl`), fs = new Map(leerJSONL(`${CORRIDAS}/${caso}/fenotipos.jsonl`).map((f) => [f.id, f]));
const hog = new Map(); for (const h of leerJSONL(`${CORRIDAS}/bolsillo-10000/hogares.jsonl`)) for (const i of h.integrantes) hog.set(i.min_id, { ...h, rol: i.relacion });
const acceso = (g) => (c) => { const [cap, k] = c.includes(".") ? c.split(".") : ["genotipo", c]; if (cap === "genotipo") return g[k]; if (cap === "fenotipo") return fs.get(g.id)[k]; if (cap === "hogar") return hog.get(g.id)?.[k]; };
const dentro = gs.filter((g) => filtrar(e.filtro, acceso(g))), fuera = gs.filter((g) => !filtrar(e.filtro, acceso(g)));
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const fila = (lista, p) => { const L = lista.map((g) => lectura({ ...g, a_cargo: fs.get(g.id).a_cargo }, fs.get(g.id), R.propuestas_prueba[p])); return [r3(media(L.map((l) => l.p_atencion))), r3(media(L.map((l) => l.p_intencion))), r3(media(L.map((l) => l.postura)))]; };
console.log(`lente ${id} · ${caso}: ${dentro.length} Mins dentro, ${fuera.length} fuera (reacciones de la fórmula; Snap llega en la fase 3)`);
console.log("| Propuesta | Atención dentro / fuera | Intención dentro / fuera | Interés dentro / fuera |");
console.log("|---|---|---|---|");
for (const p of Object.keys(R.propuestas_prueba)) { const a = fila(dentro, p), b = fila(fuera, p); console.log(`| ${p} | ${a[0]} / ${b[0]} | ${a[1]} / ${b[1]} | ${a[2]} / ${b[2]} |`); }
