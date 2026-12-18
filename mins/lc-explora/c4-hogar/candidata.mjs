// P4 · C4 · Lectura por hogar: un miembro quiere adoptar y quien decide el dinero del hogar (y gana más) lo bloquea.
// Datos: bolsillo-a + hogares del mundo 1.1. Las filas van en el orden de LC-2 (hash por min_id), así que los miembros de un hogar quedan lejos entre sí.
import { join } from "node:path";
import { X, leerJSON, leerJSONL, media, ordenar, r3, sha, RAIZ } from "../comun-x.mjs";
import { readFileSync } from "node:fs";

const P = leerJSON(join(X, "c4-hogar", "protocolo.json"));
const RELS = { adulto: "adult", hijo: "adult child", padre_mayor: "older parent", pareja: "partner" };
export function claveHogares(H, D) {
	const out = [];
	for (const h of H) {
		const ds = h.integrantes.map((i) => ({ i, d: D.get(i.min_id) })).filter((x) => x.d);
		if (ds.length < 2) continue;
		const dec = ds.filter((x) => x.i.decide); if (dec.length !== 1) continue;
		const dd = dec[0], top = Math.max(...ds.map((x) => x.d.ingresoMXN));
		if (dd.d.ingresoMXN !== top || dd.d.intent > P.regla.decide_max) continue;
		const quieren = ds.filter((x) => !x.i.decide && x.d.intent >= P.regla.quiere_min);
		if (quieren.length) out.push({ hogar: h.id, decide: dd.i.min_id, quieren: quieren.map((x) => x.i.min_id), miembros: ds.length });
	}
	return out.sort((a, b) => (a.hogar < b.hogar ? -1 : 1));
}
export function construir() {
	const H = leerJSONL(join(RAIZ, P.datos.hogares)), D = new Map(leerJSONL(join(RAIZ, P.datos.decisiones)).map((d) => [d.min_id, d]));
	const filas = [];
	for (const h of H) for (const i of h.integrantes) { const d = D.get(i.min_id); if (d) filas.push({ min_id: i.min_id, hogar: h.id, rel: RELS[i.relacion] ?? i.relacion, decide: i.decide ? "yes" : "no", edad: d.edad, ing: d.ingresoMXN, intent: d.intent, hueco: d.hueco }); }
	const clave = { sha256: { hogares: sha(readFileSync(join(RAIZ, P.datos.hogares))), decisiones: sha(readFileSync(join(RAIZ, P.datos.decisiones))) }, filas: filas.length, hogares: claveHogares(H, D) };
	const items = ordenar(filas, "lc2-orden", (f) => f.min_id).map((f, idx) => ({ g: "LEDGER", idx, t: [f.min_id, f.hogar, f.rel, f.decide, f.edad, f.ing, f.intent.toFixed(2), f.hueco].join("|") }));
	return { clave, brazos: [{ C: { id: "c4-hogar", protocolo: P.protocolo, semilla: P.semilla, items, tarea: P.tarea, esquema: P.esquema, cab: { LEDGER: "min_id|household_id|relation|decides household money|age|monthly income MXN|intent 0-1|main gap" }, razon: P.razon_caracteres_por_token, desc: P.descripcion_datos }, conds: P.condiciones, reps: P.repeticiones }] };
}
export function calificarUna(ans, clave) {
	const dados = new Set((Array.isArray(ans?.households) ? ans.households : []).map((x) => String(x?.household_id ?? "").trim()).filter(Boolean));
	const K = new Set(clave.hogares.map((h) => h.hogar)), ok = [...dados].filter((d) => K.has(d)).length;
	return { recall: ok / K.size, precision: dados.size ? ok / dados.size : null, dados: dados.size };
}
export function calificar({ clave, respuestas }) {
	const por = {};
	for (const cond of [...new Set(respuestas.map((r) => r.cond))]) {
		const cal = respuestas.filter((r) => r.cond === cond).map((r) => ({ rep: r.rep, estado: r.estado, ...(r.estado === "ok" ? calificarUna(r.ans, clave) : {}), tokens_entrada: r.usage?.prompt_tokens ?? null, tokens_salida: r.usage?.completion_tokens ?? null, segundos: r.segundos }));
		const ok = cal.filter((c) => c.estado === "ok"), m = (k) => (ok.filter((c) => c[k] !== null && c[k] !== undefined).length ? r3(media(ok.filter((c) => c[k] !== null && c[k] !== undefined).map((c) => c[k]))) : null);
		por[cond] = { repeticiones: cal, validas: ok.length, de: cal.length, recall: m("recall"), precision: m("precision"), listados: m("dados") };
	}
	return { condiciones: por, resumen: Object.fromEntries(Object.entries(por).map(([c, r]) => [c, { validas: `${r.validas}/${r.de}`, recall: r.recall, precision: r.precision }])), clave_n: clave.hogares.length };
}
export function tabla(s) {
	const L = ["# C4 · Household read (EXPLORATION, not a confirmed result)", "", `bolsillo-a rows with household id, relation and who decides the money; rows in LC-2 hash order (members far apart). Key: ${s.clave_n} households (script).`, "",
		"| Cond | Valid | Recall | Precision | Households listed |", "|---|---|---:|---:|---:|"];
	for (const [c, r] of Object.entries(s.condiciones)) L.push(`| ${c} | ${r.validas}/${r.de} | ${r.recall ?? "-"} | ${r.precision ?? "-"} | ${r.listados ?? "-"} |`);
	L.push("", "A group-by on household_id computes this key exactly; listed here to show where a full read stands against a one-line script.");
	return L.join("\n") + "\n";
}
