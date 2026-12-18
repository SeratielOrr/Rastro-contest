// P4 · C3 · Lectura de diferencias A/B: ¿quiénes cambiaron de reacción entre A y B y qué tienen en común?
// Nunca bolsillo-b. «A» = bolsillo-a; «B» = copia de A hecha por script: ruido sin estructura (reacción e intención re-sorteadas por hash en
// unas filas) más un grupo sembrado: los miembros de una celda de dos columnas (elegida por hash) que pasan a «share» con más intención.
import { cargarCorrida } from "../../lc2/comun-lc2.mjs";
import { COLUMNAS, filaPlana, ordenLibro } from "../../lc2/ledger.mjs";
import { azar, leerJSON, media, ordenar, r3, X } from "../comun-x.mjs";
import { join } from "node:path";

const P = leerJSON(join(X, "c3-ab", "protocolo.json"));
const norm = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
// Valor tal como se ve en la fila del libro (filaPlana traduce lugar y colonia).
const LUG = { cdmx: "CDMX", ciudad_grande: "big city", ciudad_chica: "small city", rural: "rural" };
export const visto = (col, f) => (col === "lugar" ? LUG[f.lugar] : col === "colonia" ? (f.colonia === "insegura" ? "unsafe" : "safe") : String(f[col]));
export function hacerB(filas) {
	const ord = ordenLibro(filas), N = ord.length;
	// Celda sembrada: entre las celdas de las familias declaradas con n en el rango y ≥ 80 % sin «share», la primera por hash.
	const cands = [];
	for (const [d1, d2] of P.familias) {
		const m = new Map();
		for (const f of ord) { const k = f[d1] + "\u0001" + f[d2]; (m.get(k) ?? m.set(k, []).get(k)).push(f); }
		for (const [k, fs] of m) { const [v1, v2] = k.split("\u0001"); if (fs.length < P.celda.n_min || fs.length > P.celda.n_max) continue; if (fs.filter((f) => f.reaction !== "share").length < 0.8 * fs.length) continue; if ([v1, v2].some((v) => /^\(/.test(v))) continue; cands.push({ dims: [d1, d2], valores: [v1, v2], n: fs.length, ids: fs.map((f) => f.min_id) }); }
	}
	const celda = ordenar(cands, "p4-c3-celda", (c) => c.dims.join("|") + "|" + c.valores.join("|"))[0];
	const enCelda = new Set(celda.ids);
	const r = azar("p4-c3-ruido"), REAC = ["read_silent", "comment_critique", "ignore", "comment_support", "share"];
	const ruidoIds = new Set(ordenar(ord.filter((f) => !enCelda.has(f.min_id)).map((f) => f.min_id), "p4-c3-ruido-ids").slice(0, P.ruido.filas));
	const B = [], cambio = [], ruido = [];
	for (const f of ord) {
		const g = { ...f };
		if (enCelda.has(f.min_id) && f.reaction !== "share") { g.reaction = "share"; g.intent = Math.min(1, f.intent + P.siembra.sube_intencion); cambio.push(f.min_id); }
		else if (ruidoIds.has(f.min_id)) { g.reaction = REAC[Math.floor(r() * REAC.length)]; g.intent = Math.round(r() * 100) / 100; if (g.reaction !== f.reaction) ruido.push(f.min_id); }
		B.push(g);
	}
	return { ord, B, celda: { dims: celda.dims, valores: celda.valores, vistos: celda.dims.map((d, i) => visto(d, ord.find((f) => f.min_id === celda.ids[0]))), n: celda.n, miembros: celda.ids }, cambio, ruido, candidatas: cands.length };
}
// Barrido exhaustivo por script: para cada celda de dos columnas (familias declaradas y todas las parejas de columnas de atributos) con n ≥ 10,
// la parte que pasó a «share». Devuelve las 5 primeras. Es la línea base del script.
export function barrido(ord, B) {
	const cols = P.columnas_atributo, pb = new Map(B.map((f) => [f.min_id, f])), m = new Map();
	for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) for (const f of ord) { const k = cols[i] + "=" + f[cols[i]] + " & " + cols[j] + "=" + f[cols[j]]; const e = m.get(k) ?? m.set(k, { n: 0, a_share: 0 }).get(k); e.n++; if (pb.get(f.min_id).reaction === "share" && f.reaction !== "share") e.a_share++; }
	return [...m].filter(([, e]) => e.n >= 10).map(([k, e]) => ({ celda: k, n: e.n, parte: r3(e.a_share / e.n) })).sort((a, b) => b.parte - a.parte || b.n - a.n).slice(0, 5);
}
export function construir() {
	const corr = cargarCorrida({ corrida: P.datos.corrida, mundo: P.datos.mundo });
	const { ord, B, celda, cambio, ruido, candidatas } = hacerB(corr.filas), N = ord.length;
	const clave = { sha256_entrada: corr.sha256, filas: N, celda, cambiaron_sembrados: cambio, ruido_cambiaron: ruido.length, ruido_ids: ruido, celdas_candidatas: candidatas, barrido_script: barrido(ord, B) };
	const items = []; ord.forEach((f, i) => { items.push({ g: "LEDGER A (ad A)", idx: i, t: filaPlana(f) }); items.push({ g: "LEDGER B (ad B)", idx: N + i, t: filaPlana(B[i]) }); });
	const cab = { "LEDGER A (ad A)": COLUMNAS.join("|"), "LEDGER B (ad B)": COLUMNAS.join("|") };
	return { clave, brazos: [{ C: { id: "c3-ab", protocolo: P.protocolo, semilla: P.semilla, items, tarea: P.tarea, esquema: P.esquema, cab, razon: P.razon_caracteres_por_token, desc: P.descripcion_datos }, conds: P.condiciones, reps: P.repeticiones }] };
}
export function calificarUna(ans, clave) {
	const grupos = Array.isArray(ans?.groups) ? ans.groups : [];
	const objetivo = clave.celda.vistos.map(norm), sembr = new Set(clave.cambiaron_sembrados);
	const casa = (g) => { const vals = (Array.isArray(g?.traits) ? g.traits : []).map((t) => norm(t?.value)); return objetivo.every((o) => vals.some((v) => v === o || (v.length >= 4 && (v.includes(o) || o.includes(v))))); };
	const k = grupos.findIndex(casa), g = k >= 0 ? grupos[k] : null;
	const ids = g ? [...new Set((Array.isArray(g.members) ? g.members : []).map(String))] : [];
	const bien = ids.filter((i) => sembr.has(i)).length;
	const todos = new Set(grupos.flatMap((x) => (Array.isArray(x?.members) ? x.members : []).map(String)));
	return { rasgo: g ? 1 : 0, rango: k >= 0 ? k + 1 : null, recall: g ? bien / sembr.size : 0, precision: ids.length ? bien / ids.length : null, grupos: grupos.length, listados: todos.size, ruido_listado: [...todos].filter((i) => clave.ruido_ids.includes(i)).length };
}
export function calificar({ clave, respuestas }) {
	const por = {};
	for (const cond of [...new Set(respuestas.map((r) => r.cond))]) {
		const rs = respuestas.filter((r) => r.cond === cond), cal = rs.map((r) => ({ rep: r.rep, estado: r.estado, ...(r.estado === "ok" ? calificarUna(r.ans, clave) : {}), tokens_entrada: r.usage?.prompt_tokens ?? null, tokens_salida: r.usage?.completion_tokens ?? null, segundos: r.segundos }));
		const ok = cal.filter((c) => c.estado === "ok"), m = (k) => (ok.length ? r3(media(ok.map((c) => c[k] ?? 0))) : null);
		por[cond] = { repeticiones: cal, validas: ok.length, de: cal.length, rasgo: m("rasgo"), recall_miembros: m("recall"), precision_miembros: ok.filter((c) => c.precision !== null).length ? r3(media(ok.filter((c) => c.precision !== null).map((c) => c.precision))) : null };
	}
	return { condiciones: por, resumen: Object.fromEntries(Object.entries(por).map(([c, r]) => [c, { validas: `${r.validas}/${r.de}`, rasgo: r.rasgo, recall: r.recall_miembros, precision: r.precision_miembros }])), script: { barrido_top1: clave.barrido_script[0], celda_sembrada: clave.celda.dims.map((d, i) => d + "=" + clave.celda.valores[i]) } };
}
export function tabla(s) {
	const L = ["# C3 · A/B difference read (EXPLORATION, not a confirmed result)", "", "A = bolsillo-a; B = script copy of A with unstructured noise and one planted group (never bolsillo-b).", "",
		"| Cond | Valid | Trait named (both values) | Member recall | Member precision |", "|---|---|---:|---:|---:|"];
	for (const [c, r] of Object.entries(s.condiciones)) L.push(`| ${c} | ${r.validas}/${r.de} | ${r.rasgo ?? "-"} | ${r.recall_miembros ?? "-"} | ${r.precision_miembros ?? "-"} |`);
	L.push("", `Script two-way scan, top cell: ${JSON.stringify(s.script.barrido_top1)}; planted cell: ${s.script.celda_sembrada.join(" & ")}.`);
	return L.join("\n") + "\n";
}
