// Comparación 0.2 (GH, P1, b = 3) → 0.4 (GH-P34, b = 2): reparto de reacciones por estrato y edad en los mismos 100 Mins, voz y rondas.
// Sin red. Uso: node mins/scripts/comparar-04.mjs → mins/corridas-0.4/comparacion-0.2-0.4.json y mins/COMPARACION-0.2-0.4.md
import { readFileSync, writeFileSync } from "node:fs";
const L = (p) => readFileSync(p, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const J = (p) => JSON.parse(readFileSync(p, "utf8"));
const MENS = { m2_anuncioA: "bolsillo", p_ahorra_tiempo: "ahorra_tiempo" };
const REAC = ["ignore", "read_silent", "comment_support", "comment_critique", "share"];
const tramo = (e) => (e <= 29 ? "joven" : e <= 59 ? "adulto" : "mayor");
const r3 = (x) => Math.round(x * 1000) / 1000;
const out = { reparto: {} };
for (const [mid, prop] of Object.entries(MENS)) {
	const d4 = L(`mins/corridas-0.4/muestra-100/${prop}/${mid}/decisiones-GH-P34-b2.jsonl`), info = new Map(d4.map((d) => [d.min_id, d]));
	const d2 = L(`mins/corridas/muestra-100/${prop}/${mid}/decisiones-GH.jsonl`).filter((d) => d.estado === "ok");
	const ag = (ds, fn) => { const o = {}; for (const d of ds) { const k = fn(d); const v = (o[k] ??= { n: 0, intent: 0, alcanza: 0, ...Object.fromEntries(REAC.map((r) => [r, 0])) }); v.n++; v[d.reaction]++; v.intent += d.intent; v.alcanza += d.motivo_candado ? 0 : 1; } for (const v of Object.values(o)) { for (const r of REAC) v[r] = r3(v[r] / v.n); v.intent = r3(v.intent / v.n); v.alcanza = r3(v.alcanza / v.n); } return o; };
	out.reparto[mid] = { estrato: { "0.2": ag(d2, (d) => info.get(d.min_id).estrato), "0.4": ag(d4, (d) => d.estrato) }, edad: { "0.2": ag(d2, (d) => tramo(info.get(d.min_id).edad)), "0.4": ag(d4, (d) => tramo(d.edad)) } };
}
const f2 = J("mins/corridas/fase-5-rondas.json"), f4 = J("mins/corridas-0.4/fase-5-reglas-0.4.json");
const res = (x) => x && x.resumen && { contactos_por_min: x.contactos_por_min ?? 6, parada: `${x.parada.regla} (ronda ${x.parada.ronda})`, alcance: x.resumen.map((s) => s.alcanzados), publicaciones: x.resumen.map((s) => s.publicaciones), total: x.resumen.reduce((a, s) => a + s.alcanzados, 0) };
out.rondas = { "0.2 · GH": res(f2["bolsillo-1000|gh"]), "0.4 · GH-P34": res(f4["bolsillo-1000|gh34"]), "0.2 · fórmula": res(f2["bolsillo-1000|formula"]), "0.4 · fórmula, 3 capas": res(f4["bolsillo-1000|formula"]), "0.4 · fórmula, solo mundo": res(f4["bolsillo-1000@mundo|formula"]) };
out.n9 = f4.N9; out.n10 = f4.N10; out.mesa_familia = res(f4["mesa-familia|gh34"]);
writeFileSync("mins/corridas-0.4/comparacion-0.2-0.4.json", JSON.stringify(out, null, 1) + "\n");
console.log("ok");
