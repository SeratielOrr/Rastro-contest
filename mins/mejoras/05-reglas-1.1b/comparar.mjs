// P1 · 05 · Comparación 1.1 → 1.1b sin red: puerta (números de fase 3 y CA), reacciones de la muestra, medir-11 y escolaridad por edad.
// Uso: node mins/mejoras/05-reglas-1.1b/comparar.mjs <laboratorio con mins/corridas-1.1b> → comparacion.json, comparacion.md (en esta carpeta)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../.."), LAB = process.argv[2];
if (!LAB || !existsSync(join(LAB, "mins/corridas-1.1b"))) throw Error("uso: node comparar.mjs <laboratorio>");
const J = (b, p) => JSON.parse(readFileSync(join(b, p), "utf8")), L = (b, p) => readFileSync(join(b, p), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const V = { "1.1": [RAIZ, "mins/corridas-1.1"], "1.1b": [LAB, "mins/corridas-1.1b"] };
const r3 = (x) => Math.round(1000 * x) / 1000, r1 = (x) => Math.round(10 * x) / 10;
const res = { puerta: {}, reacciones: {}, poblacion: {} };
for (const [v, [b, d]] of Object.entries(V)) for (const [m, suf] of [["original", ""], ["replica", "-replica"]]) {
	const n = J(b, `${d}/fase-3/numeros-fase-3-reglas-0.3-P34-b2${suf}.json`), c = J(b, `${d}/fase-3/concordancia-A${suf}-P34b2.json`).formas["P34-b2"], ci = J(b, `${d}/fase-3/concordancia-A${suf}-P34b2.json`).indice_vs_A;
	const S = Object.entries(n.N1).filter(([k]) => /^S\d/.test(k));
	const pm = Object.values(n.M4c.por_mensaje);
	res.puerta[`${v}|${m}`] = { N1_S: `${S.filter(([, x]) => x.pasa).length} de ${S.length}`, F1: n.N1[Object.keys(n.N1).find((k) => k.startsWith("F1"))].pasa, N4: n.N4, N6: n.N6_bajan, M4c: n.M4c.M4c, umbral: n.M4c.umbral, K: Math.min(...pm.map((x) => x.K)), A: Math.min(...pm.map((x) => x.A)), CA: c.CA, indice: ci, CA_menos_indice_ic95: c.menos_indice_ic95,
		pasa: S.every(([, x]) => x.pasa) && n.N4 >= 1.7902 && n.N6_bajan === 0 && n.M4c.pasa && c.meta_CA };
}
for (const [m, dir] of [["original", "muestra-100"], ["replica", "replica"]]) {
	const f = (b, d) => new Map(L(b, `${d}/${dir}/bolsillo/m2_anuncioA/decisiones-GH-P34-b2.jsonl`).map((x) => [x.min_id, x]));
	const a = f(...V["1.1"]), b = f(...V["1.1b"]);
	let cambia = 0, dI = 0, n = 0; for (const [id, x] of a) { const y = b.get(id); if (!y) continue; n++; if (x.reaction !== y.reaction) cambia++; dI += Math.abs(x.intent_snap - y.intent_snap); }
	res.reacciones[m] = { mins: n, reaccion_cambia: cambia, snap_mueve_media: r3(dI / n) };
}
// Población de 10,000: escolaridad por edad, ingreso, zona
const ESC = ["sin_escolaridad", "primaria_incompleta", "primaria", "secundaria", "media_superior", "superior", "posgrado"];
const tramo = (e) => (e <= 19 ? "18-19" : e <= 21 ? "20-21" : e <= 24 ? "22-24" : e <= 29 ? "25-29" : e <= 44 ? "30-44" : e <= 59 ? "45-59" : "60+");
const ref = {}; for (const l of readFileSync(join(RAIZ, "mins/mejoras/02-consistencia/enigh2024_escolaridad_por_edad_lugar.csv"), "utf8").trim().split(/\r?\n/).slice(1)) { const [lg, t, e, , p] = l.split(","); if (lg === "nacional") (ref[t] ??= {})[e] = +p; }
for (const [v, [b, d]] of Object.entries(V)) {
	const G = L(b, `${d}/bolsillo-10000/genotipos.jsonl`), F = new Map(L(b, `${d}/bolsillo-10000/fenotipos.jsonl`).map((f) => [f.id, f])), H = L(b, `${d}/bolsillo-10000/hogares.jsonl`), Z = L(b, `${d}/bolsillo-10000/zona.jsonl`), M11 = J(b, `${d}/medir-11.json`).pruebas;
	let s = 0, k = 0; for (const t of Object.keys(ref)) { const g = G.filter((x) => tramo(x.edad) === t); for (const e of ESC) { s += Math.abs((100 * g.filter((x) => x.escolaridad === e).length) / g.length - (ref[t][e] ?? 0)); k++; } }
	const ing = G.map((g) => F.get(g.id).ingresoMXN).sort((a, b) => a - b), med = ing[Math.floor(ing.length / 2)];
	const zon = Object.fromEntries(["1_bajo", "2_medio_bajo", "3_medio_alto", "4_alto"].map((z) => [z, r1((100 * new Set(Z.filter((x) => x.zona === z).map((x) => x.hogar)).size) / H.length)]));
	res.poblacion[v] = { escolaridad_edad_mae: r1(s / k), posgrado_18_21: G.filter((g) => g.edad <= 21 && g.escolaridad === "posgrado").length, superior_o_mas_60: r1((100 * G.filter((g) => g.edad >= 60 && ["superior", "posgrado"].includes(g.escolaridad)).length) / G.filter((g) => g.edad >= 60).length),
		ingreso_mediano_min: Math.round(med), hogares_por_zona: zon, medir_11: `${M11.filter((p) => p.pasa).length} de ${M11.length}`, medir_11_fallan: M11.filter((p) => !p.pasa).map((p) => p.nombre.slice(0, 60) + " · " + p.detalle.slice(0, 90)) };
}
writeFileSync(join(AQUI, "comparacion.json"), JSON.stringify(res, null, 1) + "\n");
console.log(JSON.stringify(res, null, 1));