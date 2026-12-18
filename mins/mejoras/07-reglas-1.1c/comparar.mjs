// P1 · 07 · Comparación 1.1b → 1.1c sin red: puerta y reacciones de las dos muestras (anuncio A), mismo cálculo que 05/comparar.mjs.
// Uso: node mins/mejoras/07-reglas-1.1c/comparar.mjs <laboratorio con corridas-1.1b> <laboratorio con corridas-1.1c> → comparacion.json
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url));
const J = (b, p) => JSON.parse(readFileSync(join(b, p), "utf8")), L = (b, p) => readFileSync(join(b, p), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const V = { "1.1b": [process.argv[2], "mins/corridas-1.1b"], "1.1c": [process.argv[3], "mins/corridas-1.1c"] };
const r3 = (x) => Math.round(1000 * x) / 1000;
const res = { puerta: {}, reacciones: {} };
for (const [v, [b, d]] of Object.entries(V)) for (const [m, suf] of [["original", ""], ["replica", "-replica"]]) {
	const n = J(b, `${d}/fase-3/numeros-fase-3-reglas-0.3-P34-b2${suf}.json`), C = J(b, `${d}/fase-3/concordancia-A${suf}-P34b2.json`), c = C.formas["P34-b2"];
	const S = Object.entries(n.N1).filter(([k]) => /^S\d/.test(k)), pm = Object.values(n.M4c.por_mensaje);
	res.puerta[`${v}|${m}`] = { N1_S: `${S.filter(([, x]) => x.pasa).length} de ${S.length}`, N4: n.N4, N6: n.N6_bajan, M4c: n.M4c.M4c, umbral: n.M4c.umbral, K: Math.min(...pm.map((x) => x.K)), A: Math.min(...pm.map((x) => x.A)), CA: c.CA, indice: C.indice_vs_A, CA_menos_indice_ic95: c.menos_indice_ic95,
		pasa: S.every(([, x]) => x.pasa) && n.N4 >= 1.7902 && n.N6_bajan === 0 && n.M4c.pasa && c.meta_CA };
}
for (const [m, dir] of [["original", "muestra-100"], ["replica", "replica"]]) {
	const f = (b, d) => new Map(L(b, `${d}/${dir}/bolsillo/m2_anuncioA/decisiones-GH-P34-b2.jsonl`).map((x) => [x.min_id, x]));
	const a = f(...V["1.1b"]), b = f(...V["1.1c"]);
	let cambia = 0, dI = 0, n = 0; for (const [id, x] of a) { const y = b.get(id); if (!y) continue; n++; if (x.reaction !== y.reaction) cambia++; dI += Math.abs(x.intent_snap - y.intent_snap); }
	res.reacciones[m] = { mins: n, reaccion_cambia: cambia, snap_mueve_media: r3(dI / n) };
}
writeFileSync(join(AQUI, "comparacion.json"), JSON.stringify(res, null, 1) + "\n");
console.log(JSON.stringify(res, null, 1));