// P4 · C1 · Lectura de calibración: tabla del país (ENDUTIH 2024, canales por zona × edad) + regla de la prueba + las filas de los Mins en una petición
// → ¿en qué celdas se apartan los Mins del país? Clave por script con la misma regla que mins/scripts/medir-11.mjs (±5 puntos, celdas con 100+ Mins),
// sobre una COPIA de la tabla con 6 derivas sembradas (la referencia de 6 celdas se mueve 12 a 20 puntos).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, X, leerJSON, leerJSONL, media, ordenar, r3, sha } from "../comun-x.mjs";

const P = leerJSON(join(X, "c1-calibracion", "protocolo.json"));
const tramo = (e) => (e <= 29 ? "18-29" : e <= 59 ? "30-59" : "60+");
const usa = (z, k) => (k === "internet" ? z.internet : z.canales[k]);
export function construir() {
	const cal = JSON.parse(readFileSync(join(RAIZ, P.datos.tabla), "utf8")), Z = leerJSONL(join(RAIZ, P.datos.zona));
	const ref0 = cal.canales.nacional, ref = JSON.parse(JSON.stringify(ref0));
	const celdas = [];
	for (const z of P.zonas) for (const t of P.tramos) { const g = Z.filter((x) => x.zona === z && tramo(x.edad) === t); if (g.length < P.n_min) continue; for (const k of P.canales) celdas.push({ id: `${z}|${t}|${k}`, zona: z, tramo: t, canal: k, n: g.length, mins: g.filter((x) => usa(x, k)).length / g.length }); }
	// Siembra: 6 celdas por hash, entre las que hoy están a ≤ 2 puntos; su referencia se mueve ±(12..20) puntos, dentro de [0.02, 0.98].
	const cerca = celdas.filter((c) => Math.abs(c.mins - ref0[c.zona][c.tramo][c.canal]) <= 0.02);
	const siembra = ordenar(cerca, "p4-c1-siembra", (c) => c.id).slice(0, P.siembra.n).map((c, j) => {
		const d = P.siembra.desplazamientos[j], o = ref0[c.zona][c.tramo][c.canal]; let nuevo = o + d; if (nuevo > 0.98 || nuevo < 0.02) nuevo = o - d;
		ref[c.zona][c.tramo][c.canal] = Math.round(nuevo * 1000) / 1000; return { id: c.id, original: r3(o), sembrado: ref[c.zona][c.tramo][c.canal], mins: r3(c.mins) }; });
	const evalua = (R) => celdas.map((c) => ({ ...c, ref: R[c.zona][c.tramo][c.canal], err: Math.abs(c.mins - R[c.zona][c.tramo][c.canal]) }));
	const fuera = evalua(ref).filter((c) => c.err > P.tolerancia).map((c) => ({ id: c.id, n: c.n, mins: r3(c.mins), pais: r3(c.ref), puntos: r3(100 * c.err) }));
	const casi = evalua(ref).filter((c) => c.err > P.casi && c.err <= P.tolerancia).map((c) => c.id);
	const reales = evalua(ref0).filter((c) => c.err > P.tolerancia).map((c) => c.id);
	const clave = { sha256: { tabla: sha(readFileSync(join(RAIZ, P.datos.tabla))), zona: sha(readFileSync(join(RAIZ, P.datos.zona))) }, celdas: celdas.length, siembra, fuera, casi, reales_sin_siembra: reales };
	// Ítems: la tabla del país (copia sembrada), la regla, y una fila por Min.
	const items = []; let idx = 0;
	items.push({ g: "COUNTRY TABLE (ENDUTIH 2024, share of adults using each channel, by zone and age band; national)", idx: idx++, t: "zone|age band|" + P.canales.join("|") });
	for (const z of P.zonas) for (const t of P.tramos) items.push({ g: "COUNTRY TABLE (ENDUTIH 2024, share of adults using each channel, by zone and age band; national)", idx: idx++, t: [z, t, ...P.canales.map((k) => ref[z][t][k].toFixed(3))].join("|") });
	items.push({ g: "CHECK RULE", idx: idx++, t: P.regla_texto });
	const cols = ["min_id", "age", "zone", "place", ...P.canales.map((k) => k + " (1=uses)")];
	for (const x of ordenar(Z, "lc2-orden", (x) => x.id)) items.push({ g: "MINS (one row per Min)", idx: idx++, t: [x.id, x.edad, x.zona, x.lugar, ...P.canales.map((k) => (usa(x, k) ? 1 : 0))].join("|") });
	return { clave, brazos: [{ C: { id: "c1-calibracion", protocolo: P.protocolo, semilla: P.semilla, items, tarea: P.tarea, esquema: P.esquema, cab: { "MINS (one row per Min)": cols.join("|") }, razon: P.razon_caracteres_por_token, desc: P.descripcion_datos }, conds: P.condiciones, reps: P.repeticiones }] };
}
const norm = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, "").replace(/años|years|yrs/g, "");
export function idDe(x) {
	const z = P.zonas.find((z) => norm(x?.zone).includes(norm(z)) || norm(z).includes(norm(x?.zone)) && norm(x?.zone).length >= 3);
	const t = P.tramos.find((t) => norm(x?.age_band).replace(/–|—/g, "-").includes(norm(t)));
	const k = P.canales.find((k) => norm(x?.channel) === k);
	return z && t && k ? `${z}|${t}|${k}` : null;
}
export function calificarUna(ans, clave) {
	const dadas = (Array.isArray(ans?.cells) ? ans.cells : []).map(idDe), validas = dadas.filter(Boolean), unicas = new Set(validas);
	const fuera = new Set(clave.fuera.map((c) => c.id)), sembr = new Set(clave.siembra.map((s) => s.id));
	const ok = [...unicas].filter((i) => fuera.has(i));
	return { recall: ok.length / fuera.size, recall_sembradas: [...sembr].filter((i) => unicas.has(i)).length / sembr.size, precision: unicas.size ? ok.length / unicas.size : null, dadas: dadas.length, sin_id: dadas.length - validas.length };
}
export function calificar({ clave, respuestas }) {
	const por = {};
	for (const cond of [...new Set(respuestas.map((r) => r.cond))]) {
		const cal = respuestas.filter((r) => r.cond === cond).map((r) => ({ rep: r.rep, estado: r.estado, ...(r.estado === "ok" ? calificarUna(r.ans, clave) : {}), tokens_entrada: r.usage?.prompt_tokens ?? null, tokens_salida: r.usage?.completion_tokens ?? null, segundos: r.segundos }));
		const ok = cal.filter((c) => c.estado === "ok"), m = (k) => (ok.filter((c) => c[k] !== null && c[k] !== undefined).length ? r3(media(ok.filter((c) => c[k] !== null && c[k] !== undefined).map((c) => c[k]))) : null);
		por[cond] = { repeticiones: cal, validas: ok.length, de: cal.length, recall: m("recall"), recall_sembradas: m("recall_sembradas"), precision: m("precision") };
	}
	return { condiciones: por, resumen: Object.fromEntries(Object.entries(por).map(([c, r]) => [c, { validas: `${r.validas}/${r.de}`, recall: r.recall, recall_sembradas: r.recall_sembradas, precision: r.precision }])), clave_n: clave.fuera.length };
}
export function tabla(s) {
	const L = ["# C1 · Calibration read (EXPLORATION, not a confirmed result)", "", `Country channel table (copy with 6 planted drifts) + 10,000 Mins' channel rows. Key: ${s.clave_n} cells outside ±5 points (script, same rule as medir-11).`, "",
		"| Cond | Valid | Recall | Recall planted | Precision |", "|---|---|---:|---:|---:|"];
	for (const [c, r] of Object.entries(s.condiciones)) L.push(`| ${c} | ${r.validas}/${r.de} | ${r.recall ?? "-"} | ${r.recall_sembradas ?? "-"} | ${r.precision ?? "-"} |`);
	L.push("", "medir-11 computes this list exactly; the reader's value would only be naming drifts nobody wrote a check for.");
	return L.join("\n") + "\n";
}
