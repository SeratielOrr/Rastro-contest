// Receta: mundo variante con nombre propio en corridas-0.3/<caso>@<receta>/. Nunca pisa la base.
// Uso: MINS_REGLAS=0.3 node mins/scripts/receta.mjs <id>
import { mkdirSync } from "node:fs";
import { CORRIDAS, escribirJSON, escribirJSONL, leerJSONL, manifiesto, r3, reglas as R, sha256 } from "./comun.mjs";
import { cargar, filtrar } from "./extensiones.mjs";
import { leerHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";
import { armarGrupos, estratos } from "./grupos.mjs";
import { readFileSync } from "node:fs";
const id = process.argv[2];
const e = cargar().find((x) => x.id === id && x.tipo === "receta");
if (!e) { console.error(`receta desconocida: ${id}`); process.exit(2); }
const gs = leerJSONL(`${CORRIDAS}/${e.base}/genotipos.jsonl`);
const reglasV = structuredClone(R);
let factor = null;
for (const c of e.cambios) {
	if (c.fijar) { const p = c.fijar.split("."); let o = reglasV; for (const k of p.slice(0, -1)) o = o[k]; o[p.at(-1)] = c.valor; }
	if (c.factor_ingreso) factor = c;
}
// Las fórmulas leen «reglas» del módulo común; la variante solo cambia homofilia (grupos) y el ingreso (factorIngreso). Nada más se toca.
const hogares = leerHogares(gs);
const fen = new Map(), fenBase = new Map();
const x = (g) => (c) => g[c.replace(/^genotipo\./, "")];
for (const h of hogares) {
	for (const z of procesar(h)) fenBase.set(z.g.id, z.f);
	for (const z of procesar(h, { factorIngreso: (mm) => (factor && filtrar(factor.filtro, x(mm.g)) ? factor.factor_ingreso : 1) })) fen.set(z.g.id, { id: z.g.id, ...z.f });
}
estratos(hogares, fen);
const hom = reglasV.grupos.homofilia;
const { aristas } = armarGrupos(hogares, hom);
const est = new Map(); for (const h of hogares) for (const mm of h.miembros) est.set(mm.g.person, h.estrato);
const dir = `${CORRIDAS}/${e.base}@${id}`;
escribirJSONL(`${dir}/fenotipos.jsonl`, gs.map((g) => fen.get(g.id)));
escribirJSONL(`${dir}/grupos.jsonl`, aristas);
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const mismo = (as) => as.filter((a) => est.get(a.src) === est.get(a.dst)).length / as.length;
const baseAr = armarGrupos(hogares, R.grupos.homofilia).aristas;
const sel = gs.filter((g) => g.u_ingreso >= 0.8);
const pruebas = [{ nombre: e.pruebas[0].nombre, base: r3(mismo(baseAr)), variante: r3(mismo(aristas)) }, { nombre: e.pruebas[1].nombre, base: r3(media(sel.map((g) => fenBase.get(g.id).dinero))), variante: r3(media(sel.map((g) => fen.get(g.id).dinero))) }];
for (const p of pruebas) p.pasa = p.variante > p.base;
escribirJSON(`${dir}/pruebas.json`, pruebas);
manifiesto(dir, ["fenotipos.jsonl", "grupos.jsonl", "pruebas.json"], { receta: id, extensiones: [{ archivo: `${id}.json`, sha256: sha256(readFileSync(`mins/extensiones/${id}.json`)) }] });
console.log(JSON.stringify(pruebas));
