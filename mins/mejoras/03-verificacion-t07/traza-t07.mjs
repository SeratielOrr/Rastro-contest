// P1 · 03 · Sección D: traza de cada fila de population.json de T07 → tabla de datos/mexico/tablas (recalculada aquí de forma
// independiente, sin usar country-pack.mjs ni medir-*) → publicación oficial (secciones A-C). Sin red. No edita los datos de T07.
// Uso: node mins/mejoras/03-verificacion-t07/traza-t07.mjs [--t07 <raíz del worktree de T07>] → traza-t07.json, traza-t07.md
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../..");
const i = process.argv.indexOf("--t07"), T07 = i > 0 ? process.argv[i + 1] : join(RAIZ, "../contest-t07");
// El worktree se guarda relativo al repo (la ruta de la máquina no va a los resultados).
const WORKTREE = relative(RAIZ, T07).replaceAll("\\", "/") || ".";
const PACK = join(T07, "rastro-app/runs/_country/mx-inegi-2024");
if (!existsSync(PACK)) { console.log("T07 no tiene population.json en " + PACK); process.exit(0); }
const TAB = (f) => join(RAIZ, "datos/mexico/tablas", f);
// CSV con comillas
function csv(f) { const t = readFileSync(TAB(f), "utf8"), filas = []; let fila = [], c = "", q = false;
	for (let k = 0; k < t.length; k++) { const ch = t[k]; if (q) { if (ch === '"') { if (t[k + 1] === '"') { c += '"'; k++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === ",") { fila.push(c); c = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[k + 1] === "\n") k++; fila.push(c); filas.push(fila); fila = []; c = ""; } else c += ch; }
	if (c !== "" || fila.length) { fila.push(c); filas.push(fila); }
	const [h, ...r] = filas.filter((x) => x.length > 1); return r.map((x) => Object.fromEntries(h.map((k, j) => [k, x[j]]))); }
const ancho = (f) => { const r = csv(f), k0 = Object.keys(r[0])[0]; return Object.fromEntries(r.map((x) => [x[k0], x])); };
const N = Number, LUG = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"];
const INPC = 148.176 / 136.013; // DOF 23-sep-2024 (ago-2024) y boletín INPC nov-2026; fuentes.md
// Referencias independientes por fila (id → [valor oficial esperado, tabla, columna o nota, publicación de la sección C si aplica])
const ref = {};
const put = (id, v, tabla, nota, pub = null, alt = null, altNota = null) => (ref[id] = { v, tabla, nota, pub, alt, altNota });
const DEFS = []; // diferencias de definición (no de dato) que la traza encontró y documenta
// Edad: Censo 2020 (pirámide de adultos de 18 a 75 en la calibración viene de censo2020_edad_sexo_por_lugar.csv)
{ const es = csv("censo2020_edad_sexo_por_lugar.csv").filter((x) => x.lugar !== "nacional"); const tot = {}; for (const x of es) tot[x.edad] = (tot[x.edad] ?? 0) + N(x.total);
	const g = (a, b) => { let s = 0; for (const [k, v] of Object.entries(tot)) { const [d, h] = k.includes("+") ? [N(k), 200] : k.split("-").map(N); const lo = Math.max(d, a), hi = Math.min(h, b); if (hi >= lo) s += (v * (hi - lo + 1)) / (h - d + 1); } return s; };
	const adultos = g(18, 200), a74 = g(18, 74); for (const [k, a, b] of [["18-29", 18, 29], ["30-59", 30, 59], ["60+", 60, 200]]) put(`age-${k}`, (100 * g(a, Math.min(b, 74))) / a74, "censo2020_edad_sexo_por_lugar.csv", "adultos de 18 a 74 (grupos 15-19 a 70-74, como la pirámide de la calibración; 15-19 → 18-19 con 2/5)", "Censo 2020 población 126,014,024", (100 * g(a, b)) / adultos, "con 76+: 18-29 " + ((100 * g(18, 29)) / adultos).toFixed(1) + ", 30-59 " + ((100 * g(30, 59)) / adultos).toFixed(1) + ", 60+ " + ((100 * g(60, 200)) / adultos).toFixed(1)); }
{ const p = ancho("censo2020_poblacion_por_lugar.csv"), tot = LUG.reduce((s, l) => s + N(p[l].adultos_18_mas), 0);
	// Lugar «dada la edad» (lo que muestra T07, de medir-07): Σ P(lugar | tramo) del Censo × parte de Mins del tramo. Tramos 18-29, 30-59, 60+; 15-19 → 2/5.
	const es = csv("censo2020_edad_sexo_por_lugar.csv"), ad = (l, a, b) => es.filter((x) => x.lugar === l).reduce((s, x) => { const [d, h] = x.edad.includes("+") ? [N(x.edad), 200] : x.edad.split("-").map(N); const lo = Math.max(d, a), hi = Math.min(h, b); return hi >= lo ? s + (N(x.total) * (hi - lo + 1)) / (h - d + 1) : s; }, 0);
	const TRL = [[18, 29], [30, 59], [60, 79]], pl = TRL.map(([a, b]) => { const t = LUG.reduce((s, l) => s + ad(l, a, b), 0); return Object.fromEntries(LUG.map((l) => [l, ad(l, a, b) / t])); });
	const vers = readdirSync(PACK).sort(), ult = vers.at(-1), G = readFileSync(join(RAIZ, `mins/corridas-${ult}/bolsillo-10000/genotipos.jsonl`), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l).edad);
	const parte = TRL.map(([a, b], i) => G.filter((e) => (i === 2 ? e >= a : e >= a && e <= b)).length / G.length);
	for (const l of LUG) put(`place-${l}`, 100 * TRL.reduce((s, _, i) => s + parte[i] * pl[i][l], 0), "censo2020_edad_sexo_por_lugar.csv", "P(lugar | tramo) del Censo (tramos 18-29, 30-59, 60-79 como calibracion-mx.mjs) × edades de los Mins (esperado dada la edad, como medir-07)", "Censo 2020", (100 * N(p[l].adultos_18_mas)) / tot, "adultos_18_mas / total, sin condicionar a la edad"); }
{ const h = ancho("enigh2024_tamano_hogar_por_lugar.csv"); for (const k of ["1", "2", "3", "4"]) put(`household-${k}`, N(h[k].nacional), "enigh2024_tamano_hogar_por_lugar.csv", "nacional"); put("household-5+", N(h["5"].nacional) + N(h["6"].nacional) + N(h["7+"].nacional), "enigh2024_tamano_hogar_por_lugar.csv", "5 + 6 + 7+"); }
{ const o = csv("enigh2024_ocupacion_por_tramo_mins.csv"), q = (t, k) => N(o.find((x) => x.tramo_mins === t && x.ocupacion === k).nacional);
	put("occupation-studies-18-24", q("18-24", "estudia"), "enigh2024_ocupacion_por_tramo_mins.csv", "18-24 estudia"); put("occupation-home-18-24", q("18-24", "hogar"), "enigh2024_ocupacion_por_tramo_mins.csv", "18-24 hogar");
	put("occupation-unemployed-25-59", q("25-59", "sin_empleo"), "enigh2024_ocupacion_por_tramo_mins.csv", "25-59 sin_empleo"); put("occupation-retired-67", q("67+", "retiro"), "enigh2024_ocupacion_por_tramo_mins.csv", "67+ retiro"); }
{ const d = csv("enigh2024_deciles_dentro_de_lugar.csv"); for (const x of d) if (LUG.includes(x.lugar)) {
	put(`income-${x.lugar}-${x.decil}`, N(x.ingreso_corriente_mes) * INPC, "enigh2024_deciles_dentro_de_lugar.csv", "ingreso_corriente_mes × INPC 148.176/136.013", "comunicado 112/25 (deciles nacionales I y X, sección C)");
	put(`margin-${x.lugar}-${x.decil}`, (N(x.ingreso_monetario_mes) - N(x.gasto_monetario_mes)) / N(x.ingreso_corriente_mes), "enigh2024_deciles_dentro_de_lugar.csv", "(ingreso_monetario − gasto_monetario) / ingreso_corriente (la columna margen_sobre_monetario divide entre el monetario)", null, N(x.margen_sobre_monetario), "margen_sobre_monetario"); } }
{ const h = ancho("enigh2024_ingreso_hogar_por_lugar.csv"), r = h.pct_hogares_gasto_mayor_ingreso_monetario; put("negative-national", N(r.nacional), "enigh2024_ingreso_hogar_por_lugar.csv", "pct_hogares_gasto_mayor_ingreso_monetario"); for (const l of LUG) put(`negative-${l}`, N(r[l]), "enigh2024_ingreso_hogar_por_lugar.csv", "pct_hogares_gasto_mayor_ingreso_monetario"); put("top1-enigh", N(h.pct_ingreso_top1_hogares.nacional), "enigh2024_ingreso_hogar_por_lugar.csv", "pct_ingreso_top1_hogares nacional"); }
{ const w = Object.fromEntries(csv("riqueza_publicada.csv").map((x) => [x.indicador, x])); put("top1-wid", N(w.ingreso_top1_pct_wid.valor), "riqueza_publicada.csv", "ingreso_top1_pct_wid", "WID 2026 p. 179 (fuentes.md)"); }
{ const v = ancho("enigh2024_vivienda_bienes_por_lugar.csv"); for (const l of LUG) put(`home-${l}`, N(v.vivienda_propia_pagada[l]) + N(v.vivienda_propia_pagandose[l]), "enigh2024_vivienda_bienes_por_lugar.csv", "propia pagada + pagándose"); }
{ const p = ancho("prep2024_dispersion_seccion_sheinbaum.csv"), m = { cdmx: "cdmx", ciudad_grande: "urbana", ciudad_chica: "urbana", rural: "no_urbana" }; for (const l of LUG) put(`politics-${l}`, N(p[m[l]].mean), "prep2024_dispersion_seccion_sheinbaum.csv", `media por sección (${m[l]})`); }
{ const e = csv("enigh2024_efectos_mins.csv").find((x) => x.grupo === "sm_ocupados" && x.valor === "nacional"); put("minwage-enigh", N(e.pct_hasta_1sm), "enigh2024_efectos_mins.csv", "sm_ocupados nacional pct_hasta_1sm"); }
// Salario mínimo ENOE: no está en datos/mexico/tablas; está en el boletín 703/26 (guardado en mins/datos-pais/mx-inegi-2024/originales/inegi-enoe-3t2026-boletin.pdf).
// P1 leyó el cuadro 2 el 13-dic-2026 (https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/enoe/enoe2026_11.pdf): «Hasta un salario mínimo … 45.6 45.2».
put("minwage-enoe", 45.2, "boletín ENOE 703/26, cuadro 2 (PDF en mins/datos-pais/mx-inegi-2024/originales/)", "Hasta un salario mínimo, 3T-2026", "boletín 703/26");
// Posición vs ENIGH (77.0 / 8.9 / 13.8): no es una tabla del repo; es un cálculo declarado en medir-10.mjs (texto fijo) y PREGUNTAS P18
// («ENIGH 2024 entre ocupados con pago, pesada con la población por tramo de la ENOE»). Se reconstruye aquí desde enigh2024_ocupacion_por_tramo_mins.csv
// (empleo / patrón / independiente nacional por tramo) pesado con la población por tramo de enoe2026t3_posicion_lugar.csv.
{ const o = csv("enigh2024_ocupacion_por_tramo_mins.csv"), e = csv("enoe2026t3_posicion_lugar.csv"), pob = {}; for (const x of e) pob[x.tramo] = (pob[x.tramo] ?? 0) + N(x.personas);
	const K = { asalariado: "empleo", empleador: "patron", por_su_cuenta: "independiente" }, s = {}; for (const [pos, k] of Object.entries(K)) s[pos] = Object.keys(pob).reduce((a, t) => a + pob[t] * N(o.find((x) => x.tramo_mins === t && x.ocupacion === k)?.nacional ?? 0), 0);
	const tot = Object.values(s).reduce((a, b) => a + b, 0); for (const pos of Object.keys(K)) put(`position-${pos}-enigh`, (100 * s[pos]) / tot, "enigh2024_ocupacion_por_tramo_mins.csv × enoe2026t3_posicion_lugar.csv", "ocupados con pago, pesados con la población por tramo de la ENOE (medir-10, PREGUNTAS P18)"); }
{ const pos = csv("enoe2026t3_posicion_lugar.csv"); /* nacional de la ENOE: tabla de origen */ const o = readFileSync(TAB("enoe2026t3_origen.txt"), "utf8").match(/posición %: (\{[^}]+\})/)[1].replace(/'/g, '"'); const P = JSON.parse(o);
	for (const k of ["asalariado", "empleador", "por_su_cuenta"]) put(`position-${k}-enoe`, P[k], "enoe2026t3_origen.txt", "posición % nacional", "boletín 703/26 (sección C)"); }
{ const s = csv("enoe2026t3_sector_posicion.csv"), tot = {}; let T = 0, T21 = 0; for (const x of s) { tot[x.scian] = (tot[x.scian] ?? 0) + N(x.ocupados); T21 += N(x.ocupados); if (N(x.scian) <= 20) T += N(x.ocupados); } for (const [k, v] of Object.entries(tot)) if (N(k) <= 20) put(`sector-${k}`, (100 * v) / T, "enoe2026t3_sector_posicion.csv", "ocupados por SCIAN / total sin «21 No especificado»", null, (100 * v) / T21, "con 21 en el total"); }
{ const e = ancho("envipe2026_inseguridad_por_lugar.csv"); for (const l of LUG) put(`unsafe-${l}`, N(e[l].ins_colonia), "envipe2026_inseguridad_por_lugar.csv", "ins_colonia"); const n = JSON.parse(readFileSync(TAB("envipe2026_origen.txt"), "utf8").match(/Nacional 2026: (\{[^}]+\})/)[1].replace(/'/g, '"'));
	for (const k of ["dejo_comprar_en_linea", "dejo_salir_noche", "dejo_efectivo"]) put(`habit-${k}`, n[k], "envipe2026_origen.txt", "Nacional 2026", "ENVIPE 2026 (sección C: 74.0 % entidad)"); }
{ const z = csv("enigh2024_zona_servicios.csv"); for (const x of z) if (LUG.includes(x.lugar)) put(`zone-${x.lugar}-${x.zona}`, N(x.pct_hogares), "enigh2024_zona_servicios.csv", "pct_hogares"); }
{ const z = csv("envipe2026_zona.csv"); for (const x of z) put(`unsafe-zone-${x.lugar}-${x.zona}`, N(x.ins_colonia), "envipe2026_zona.csv", "ins_colonia (filas lugar×zona)"); }
{ const c = csv("endutih2024_canales.csv").filter((x) => x.lugar === "nacional"); for (const x of c) for (const k of ["tv", "radio", "internet", "whatsapp", "facebook", "youtube", "tiktok", "instagram"]) put(`channel-${x.zona}-${x.tramo}-${k}`, N(x[k]), "endutih2024_canales.csv", "nacional zona × tramo"); }
// Comparar
const res = { worktree: WORKTREE, versiones: {} };
const TOL = (row) => (row.unit === "MXN" ? Math.max(1, 0.001 * Math.abs(row.official)) : row.unit === "ratio" || row.unit === "share" ? 0.0015 : 0.051);
for (const v of readdirSync(PACK).sort()) {
	const P = JSON.parse(readFileSync(join(PACK, v, "population.json"), "utf8")), rows = [...P.sections.who, ...(P.sections.safety ?? [])], srcIds = new Set(P.sources.map((s) => s.id));
	const out = { filas: rows.length, con_dato: 0, coinciden: 0, distintas: [], sin_referencia: [], sin_oficial: 0, fuente_huerfana: [], celdas_poco_fiables_bien_marcadas: true, n_menor_30: 0 };
	for (const r of rows) {
		if (!srcIds.has(r.source)) out.fuente_huerfana.push(r.id);
		if (r.n !== null && r.n < 30) { out.n_menor_30++; if (!r.unreliable) out.celdas_poco_fiables_bien_marcadas = false; }
		if (r.official === null || r.kind === "assumption") { out.sin_oficial++; continue; }
		const e = ref[r.id]; if (!e) { out.sin_referencia.push(r.id); continue; }
		out.con_dato++;
		const tol = TOL(r), d = r.official - e.v;
		if (Math.abs(d) <= tol) { out.coinciden++; if (e.alt !== null && Math.abs(r.official - e.alt) > tol) (out.definicion ??= {})[r.group] = (out.definicion?.[r.group] ?? 0) + 1; } else out.distintas.push({ id: r.id, population_json: r.official, tabla: Math.round(1000 * e.v) / 1000, diferencia: Math.round(1000 * d) / 1000, tabla_archivo: e.tabla, nota: e.nota, fuente_declarada: r.source });
	}
	res.versiones[v] = out;
}
writeFileSync(join(AQUI, "traza-t07.json"), JSON.stringify(res, null, 1) + "\n");
const L = ["# 03-D · T07 population.json traced to the tables (generated by traza-t07.mjs)", "", `Worktree: \`${WORKTREE}\`. Official value of each row recomputed here from \`datos/mexico/tablas\` without using \`country-pack.mjs\` or \`medir-*\`; tables → publications in sections A–C of \`tabla.md\`.`, "",
	"| Rules | Rows | With official value | Equal to table | Different | No independent reference | Assumptions / no official | Orphan source ids | n < 30 rows, all marked unreliable | Equal only under the pack's definition |", "|---|---:|---:|---:|---:|---:|---:|---:|---|---|",
	...Object.entries(res.versiones).map(([v, o]) => `| ${v} | ${o.filas} | ${o.con_dato} | ${o.coinciden} | ${o.distintas.length} | ${o.sin_referencia.length} | ${o.sin_oficial} | ${o.fuente_huerfana.length} | ${o.n_menor_30} rows · ${o.celdas_poco_fiables_bien_marcadas ? "yes" : "**no**"} | ${Object.entries(o.definicion ?? {}).map(([g, n]) => g + " " + n).join(", ") || "—"} |`), "",
	"## Mismatches (both values; data not edited)", "", "| Rules | Row | population.json | Table | Difference | Table file | Column | Declared source |", "|---|---|---:|---:|---:|---|---|---|",
	...Object.entries(res.versiones).flatMap(([v, o]) => o.distintas.map((x) => `| ${v} | ${x.id} | ${x.population_json} | ${x.tabla} | ${x.diferencia} | ${x.tabla_archivo} | ${x.nota} | ${x.fuente_declarada} |`)), "",
	"## Rows without an independent reference", "", ...Object.entries(res.versiones).map(([v, o]) => `- ${v}: ${o.sin_referencia.join(", ") || "none"}`), ""];
writeFileSync(join(AQUI, "traza-t07.md"), L.join("\n"));
console.log(L.join("\n"));