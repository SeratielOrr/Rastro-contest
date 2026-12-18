// P1 ronda 1 · ¿Las tres pruebas de medir-11 que fallan son calibración o ruido de muestreo?
// Vuelve a sortear la capa de zona (zona, colonia, canales) con otras semillas sobre los mismos hogares de corridas-1.1
// (solo lectura) y mide los tres estadísticos de medir-11 con su misma fórmula. Sin red. Semillas fijas.
// Uso: node mins/mejoras/01-tolerancias-1.1/run.mjs  → resultados.json y tabla.md en esta carpeta
process.env.MINS_REGLAS = "1.1";
import { writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const AQUI = dirname(fileURLToPath(import.meta.url));
const { RAIZ, importar, leerJSONL, triUnif, campana } = await import("../../scripts/comun.mjs");
const { CZ, ZR, razonZona } = await import("../../scripts/zona.mjs");
const { leerHogares } = await import("../../scripts/hogares.mjs");
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const R11 = JSON.parse(readFileSync(join(RAIZ, "mins/reglas-1.1.json"), "utf8"));
const CT = JSON.parse(readFileSync(join(RAIZ, R11.trabajo.calibracion), "utf8"));
const SO = R11.trabajo.sorteos;
const G = leerJSONL("mins/corridas-1.1/bolsillo-10000/genotipos.jsonl");
const HS = leerHogares(G);
const tramo3 = (e) => (e <= 29 ? "18-29" : e <= 59 ? "30-59" : "60+");
const LUG = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"], ZON = CZ.zonas;
function elegir(P, x) { const ks = Object.keys(P).sort(); const t = ks.reduce((n, k) => n + P[k], 0); let r = x * t; for (const k of ks) { r -= P[k]; if (r < 0) return k; } return ks.at(-1); }
function elegirPesos(pares, x) { const t = pares.reduce((n, [, w]) => n + w, 0); let r = x * t; for (const [k, w] of pares) { r -= w; if (r < 0) return k; } return pares.at(-1)[0]; }
// CDF exacta de c·U1 + (1−c)·U2 (trapezoidal); triUnif de comun.mjs solo es exacta con c = 0.5.
export function trapUnif(s, c) {
	const a = Math.min(c, 1 - c), b = Math.max(c, 1 - c);
	if (a <= 0) return s;
	if (s <= a) return (s * s) / (2 * a * b);
	if (s <= b) return (2 * s - a) / (2 * b);
	return 1 - ((1 - s) * (1 - s)) / (2 * a * b);
}
// Una construcción de la capa con semilla S y agrupación c (c = 0.7 es la de 1.1).
function capa(S, c, exacta = false) {
	const u = (k, e) => worldDraw(S, k, e), SZ = ZR.sorteos, zona = new Map(), col = new Map(), filas = [];
	for (const h of HS) {
		const k = (h.grupo ?? h.id) + "|" + h.lugar, sm = c * u(k, SZ.zona + ".cuadra") + (1 - c) * u(h.id, SZ.zona + ".hogar"), x = exacta ? trapUnif(sm, c) : triUnif(sm);
		const z = elegir(CZ.zona_por_decil[h.lugar][String(h.decil_lugar ?? 5)], x); zona.set(h.id, z);
		const e = elegirPesos(Object.entries(CT.entidades.por_lugar[h.lugar]).sort(), u(h.id, SO.entidad));
		const p = CT.seguridad.colonia_insegura[h.lugar][e] ?? CT.seguridad.colonia_insegura[h.lugar]._lugar;
		col.set(h.id, u(h.id, SO.colonia) < Math.min(0.98, p * razonZona(h.lugar, z, "ins_colonia")) ? "insegura" : "segura");
		for (const mm of h.miembros) {
			const g = mm.g, C = CZ.canales[h.lugar][z][tramo3(g.edad)], can = {};
			const internet = u(g.person, SZ.canales + ".internet") < C.internet;
			for (const ch of ["tv", "radio"]) can[ch] = u(h.id, SZ.canales + "." + ch) < C[ch];
			for (const ch of ["whatsapp", "facebook", "youtube", "tiktok", "instagram"]) can[ch] = internet && u(g.person, SZ.canales + "." + ch) < Math.min(1, C[ch] / Math.max(C.internet, 1e-6));
			filas.push({ lugar: h.lugar, edad: g.edad, zona: z, colonia: col.get(h.id), internet, canales: can });
		}
	}
	return { zona, filas };
}
// Los tres estadísticos de medir-11, misma fórmula.
function medir({ zona, filas }) {
	const err = [];
	for (const l of LUG) for (const [d0, d1] of [[1, 3], [4, 7], [8, 10]]) {
		const hs = HS.filter((h) => h.lugar === l && h.decil_lugar >= d0 && h.decil_lugar <= d1); if (hs.length < 50) continue;
		for (const z of ZON) { let s = 0; for (let d = d0; d <= d1; d++) s += CZ.zona_por_decil[l][d][z]; const ref = s / (d1 - d0 + 1); err.push(Math.abs(hs.filter((h) => zona.get(h.id) === z).length / hs.length - ref)); }
	}
	const zonaMAE = (100 * err.reduce((a, b) => a + b, 0)) / err.length;
	let insMax = 0;
	for (const l of LUG) for (const z of ZON) { const c = CZ.seguridad_zona[l][z], g = filas.filter((x) => x.lugar === l && x.zona === z); if (g.length < 60 || c.fuente !== "lugar×zona") continue; insMax = Math.max(insMax, 100 * Math.abs(g.filter((x) => x.colonia === "insegura").length / g.length - c.ins_colonia)); }
	let canMax = 0, canSum = 0, canN = 0;
	for (const z of ZON) for (const t of ["18-29", "30-59", "60+"]) { const g = filas.filter((x) => x.zona === z && tramo3(x.edad) === t); if (g.length < 100) continue; const ref = CZ.canales.nacional[z][t];
		for (const k of ["tv", "radio", "internet", "whatsapp", "facebook", "youtube", "tiktok", "instagram"]) { const e = 100 * Math.abs(g.filter((x) => (k === "internet" ? x.internet : x.canales[k])).length / g.length - ref[k]); canMax = Math.max(canMax, e); canSum += e; canN++; } }
	return { zonaMAE, insMax, canMax, canMAE: canSum / canN };
}
const r1 = (x) => Math.round(10 * x) / 10;
const SEMILLAS = Array.from({ length: 40 }, (_, i) => 100000 + i);
const resumen = (v) => { const s = [...v].sort((a, b) => a - b); return { p10: r1(s[Math.floor(0.1 * (s.length - 1))]), mediana: r1(s[Math.floor(0.5 * (s.length - 1))]), p90: r1(s[Math.floor(0.9 * (s.length - 1))]) }; };
const base = medir(capa(campana.seed, ZR.mezcla_cuadra));
const baseExacta = medir(capa(campana.seed, ZR.mezcla_cuadra, true));
const res = { semilla_oficial: campana.seed, base: Object.fromEntries(Object.entries(base).map(([k, v]) => [k, r1(v)])), base_cdf_exacta: Object.fromEntries(Object.entries(baseExacta).map(([k, v]) => [k, r1(v)])), condiciones: {} };
// Sesgo esperado (muestra infinita) de la parte de cada zona por celda lugar × decil con triUnif y c = 0.7.
const sesgo = (() => { const N = 2000, cuant = Array.from({ length: N }, (_, i) => (i + 0.5) / N); let peor = { d: 0 }, suma = 0, n = 0;
	// distribución de triUnif(c·U1+(1−c)·U2): P(x < q) = P(S < triUnif⁻¹(q)) por la CDF trapezoidal
	const inv = (q) => (q <= 0.5 ? Math.sqrt(q / 2) : 1 - Math.sqrt((1 - q) / 2));
	for (const l of LUG) for (let d = 1; d <= 10; d++) { const P = CZ.zona_por_decil[l][String(d)], ks = Object.keys(P).sort(), t = ks.reduce((a, k) => a + P[k], 0); let acc = 0, prev = 0;
		for (const k of ks) { acc += P[k] / t; const real = trapUnif(inv(Math.min(1, acc)), ZR.mezcla_cuadra), parte = real - prev; prev = real; const dlt = 100 * Math.abs(parte - P[k] / t); suma += dlt; n++; if (dlt > peor.d) peor = { d: Math.round(10 * dlt) / 10, l, decil: d, zona: k, ref: Math.round(1000 * P[k] / t) / 10, simulada: Math.round(1000 * parte) / 10 }; } }
	return { error_medio_puntos: Math.round(100 * suma / n) / 100, peor }; })();
res.sesgo_triUnif_c07 = sesgo;
// Mismo sesgo en los hábitos de trabajo.mjs (mezcla_miedo = 0.6; capa 1.0, entra en la puerta): sesgo esperado por celda habitos_por_grupo.
res.sesgo_habitos_m06 = (() => { const m = R11.trabajo.seguridad.mezcla_miedo, inv = (q) => (q <= 0.5 ? Math.sqrt(q / 2) : 1 - Math.sqrt((1 - q) / 2)); let suma = 0, n = 0, peor = { d: 0 };
	for (const [celda, P] of Object.entries(CT.seguridad.habitos_por_grupo)) for (const hb of CT.seguridad.habitos) { const p = Math.min(0.98, P[hb] ?? 0); if (!(p > 0)) continue; const d = 100 * (trapUnif(inv(p), m) - p); suma += Math.abs(d); n++; if (Math.abs(d) > Math.abs(peor.d)) peor = { d: Math.round(100 * d) / 100, celda, habito: hb, ref: Math.round(1000 * p) / 10 }; }
	return { mezcla: m, celdas: n, error_medio_puntos: Math.round(100 * suma / n) / 100, peor }; })();
for (const [nombre, c, ex] of [["c0.7 (1.1)", ZR.mezcla_cuadra, false], ["c0.7 CDF exacta", ZR.mezcla_cuadra, true], ["c0 (sin agrupar)", 0, false], ["c0 CDF exacta", 0, true]]) {
	const M = SEMILLAS.map((s) => medir(capa(s, c, ex)));
	res.condiciones[nombre] = { semillas: SEMILLAS.length,
		zonaMAE: { ...resumen(M.map((m) => m.zonaMAE)), pasa_pct: Math.round((100 * M.filter((m) => m.zonaMAE < 3).length) / M.length) },
		insMax: { ...resumen(M.map((m) => m.insMax)), pasa_pct: Math.round((100 * M.filter((m) => m.insMax <= 6).length) / M.length) },
		canMax: { ...resumen(M.map((m) => m.canMax)), pasa_pct: Math.round((100 * M.filter((m) => m.canMax <= 5).length) / M.length) },
		canMAE: resumen(M.map((m) => m.canMAE)),
		pasan_las_tres_pct: Math.round((100 * M.filter((m) => m.zonaMAE < 3 && m.insMax <= 6 && m.canMax <= 5).length) / M.length) };
}
// Reparto nacional de hogares por zona (ENIGH 2024: 15.58 / 46.35 / 24.3 / 13.77 %), semilla oficial.
const reparto = (zona) => Object.fromEntries(ZON.map((z) => [z, r1((100 * HS.filter((h) => zona.get(h.id) === z).length) / HS.length)]));
res.hogares_por_zona = { enigh: Object.fromEntries(ZON.map((z) => [z, CZ.servicios.nacional[z].pct_hogares])), actual_1_1: reparto(capa(campana.seed, ZR.mezcla_cuadra).zona), cdf_exacta: reparto(capa(campana.seed, ZR.mezcla_cuadra, true).zona) };
const C = res.condiciones, fila = (n) => `| ${n} | ${C[n].zonaMAE.mediana} [${C[n].zonaMAE.p10}–${C[n].zonaMAE.p90}] · ${C[n].zonaMAE.pasa_pct} % | ${C[n].insMax.mediana} [${C[n].insMax.p10}–${C[n].insMax.p90}] · ${C[n].insMax.pasa_pct} % | ${C[n].canMax.mediana} [${C[n].canMax.p10}–${C[n].canMax.p90}] · ${C[n].canMax.pasa_pct} % | ${C[n].pasan_las_tres_pct} % |`;
writeFileSync(join(AQUI, "tabla.md"), [
	"# 01 · The three 1.1 checks outside tolerance (generated by run.mjs)", "",
	`Official seed ${campana.seed}: zone MAE ${res.base.zonaMAE} (tol < 3) · worst insecurity cell ${res.base.insMax} (tol ≤ 6) · worst channel cell ${res.base.canMax} (tol ≤ 5).`,
	`Same seed with the exact CDF: ${res.base_cdf_exacta.zonaMAE} · ${res.base_cdf_exacta.insMax} · ${res.base_cdf_exacta.canMax}.`, "",
	`Expected bias of triUnif with c = ${ZR.mezcla_cuadra} (infinite sample): mean ${sesgo.error_medio_puntos} points per cell; worst ${sesgo.peor.l} decile ${sesgo.peor.decil} ${sesgo.peor.zona}: ${sesgo.peor.simulada} % vs ENIGH ${sesgo.peor.ref} %.`, "",
	`Across ${SEMILLAS.length} seeds (median [p10–p90] · share of seeds that pass):`, "",
	"| Condition | Zone MAE | Worst insecurity cell | Worst channel cell | All three pass |", "|---|---|---|---|---|",
	...Object.keys(C).map(fila), "",
	"Households by zone, official seed: ENIGH " + JSON.stringify(res.hogares_por_zona.enigh) + " · 1.1 " + JSON.stringify(res.hogares_por_zona.actual_1_1) + " · exact " + JSON.stringify(res.hogares_por_zona.cdf_exacta), ""].join("\n"));
writeFileSync(join(AQUI, "resultados.json"), JSON.stringify(res, null, 1) + "\n");
console.log(JSON.stringify(res, null, 1));