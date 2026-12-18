// Comparación antes (reglas 0.2) y después (reglas 0.3), forma GH (plan B híbrido). Sin red: lee lo guardado.
// Uso: node mins/scripts/comparar.mjs → mins/numeros-comparacion.json
import { readFileSync, writeFileSync } from "node:fs";
const L = (p) => readFileSync(p, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const J = (p) => JSON.parse(readFileSync(p, "utf8"));
const MENS = { m1_hb17: "bolsillo", m2_anuncioA: "bolsillo", m3_a22: "bolsillo", p_ahorra_tiempo: "ahorra_tiempo", p_sin_esfuerzo: "sin_esfuerzo", p_ingreso_extra: "ingreso_extra", p_curso_largo: "curso_largo" };
const REAC = ["ignore", "read_silent", "comment_support", "comment_critique", "share"];
const tramo = (e) => (e <= 29 ? "joven" : e <= 59 ? "adulto" : "mayor");
const r3 = (x) => Math.round(x * 1000) / 1000;
const out = { reparto: {}, rondas: {} };
for (const [mid, prop] of Object.entries(MENS)) {
	const d3 = L(`mins/corridas-0.3/muestra-100/${prop}/${mid}/decisiones-GH.jsonl`), info = new Map(d3.map((d) => [d.min_id, d]));
	const d2 = L(`mins/corridas/muestra-100/${prop}/${mid}/decisiones-GH.jsonl`).filter((d) => d.estado === "ok");
	const agrupa = (ds, fn) => { const o = {}; for (const d of ds) { const k = fn(d); const v = (o[k] ??= { n: 0, intent: 0, ...Object.fromEntries(REAC.map((r) => [r, 0])) }); v.n++; v[d.reaction]++; v.intent += d.intent; } for (const v of Object.values(o)) { for (const r of REAC) v[r] = r3(v[r] / v.n); v.intent = r3(v.intent / v.n); } return o; };
	// El estrato es de 0.3; en 0.2 se agrupa a los mismos Mins con el estrato que tienen en 0.3.
	out.reparto[mid] = { "0.2": { estrato: agrupa(d2, (d) => info.get(d.min_id).estrato), edad: agrupa(d2, (d) => tramo(info.get(d.min_id).edad)) },
		"0.3": { estrato: agrupa(d3, (d) => d.estrato), edad: agrupa(d3, (d) => tramo(d.edad)) } };
}
const f2 = J("mins/corridas/fase-5-rondas.json"), f3 = J("mins/corridas-0.3/fase-5-reglas-0.3.json");
const res = (x) => x && { contactos_por_min: x.contactos_por_min ?? 6, parada: x.parada, alcance: x.resumen.map((s) => s.alcanzados), publicaciones: x.resumen.map((s) => s.publicaciones), alcanzados_total: x.resumen.reduce((a, s) => a + s.alcanzados, 0) };
for (const modo of ["gh", "formula"]) out.rondas[modo] = { "0.2": res(f2[`bolsillo-1000|${modo}`]), "0.3 capas encendidas": res(f3[`bolsillo-1000|${modo}`]), "0.3 solo mundo": res(f3[`bolsillo-1000@mundo|${modo}`]) };
writeFileSync("mins/numeros-comparacion.json", JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out.rondas));
const s = (mid, v, k) => Object.entries(out.reparto[mid][v][k]).map(([a, b]) => `${a}:${b.n} i${b.intent} crit${b.comment_critique} ign${b.ignore}`).join(" | ");
for (const mid of ["m2_anuncioA", "p_ahorra_tiempo"]) for (const k of ["estrato", "edad"]) console.log(mid, k, "\n 0.2", s(mid, "0.2", k), "\n 0.3", s(mid, "0.3", k));
