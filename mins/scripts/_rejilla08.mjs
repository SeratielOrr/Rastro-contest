// Rejilla sin red de reglas_08 (hogares y negativos). Mutan R en memoria; no escriben corridas.
import { leerJSONL, reglas as R, calib } from "./comun.mjs";
import { genotipo } from "./genotipo.mjs";
import { armarHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";
const mundo = leerJSONL("mins/corridas-0.8/mundo/mundo.jsonl");
const E = calib.tamano_hogar.nacional, obj = { 1: E["1"], 2: E["2"], 3: E["3"], 4: E["4"], 5: E["5"] + E["6"] + E["7+"] };
const tam = (hs) => { const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; for (const h of hs) c[Math.min(5, h.miembros.length + h.menores)]++; for (const k in c) c[k] /= hs.length; return c; };
const res = [];
const p0s = [0.45, 0.6, 0.75, 0.9], ss = [1, 0.85, 0.7, 0.55];
for (const s of ss) for (const p0 of p0s) {
	R.hogar.rol.escala_solo = s; const resto = 1 - p0; R.hogar.menores_extra.p = { "0": p0, "1": Math.round(1e4 * resto * 7 / 11) / 1e4, "2": Math.round(1e4 * resto * 4 / 11) / 1e4 };
	const gs = mundo.map(genotipo), { hogares } = armarHogares(gs), t = tam(hogares);
	const err = Object.keys(obj).reduce((n, k) => n + Math.abs(t[k] - obj[k]), 0);
	res.push({ s, p0, err: +err.toFixed(4), t: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, +(100 * v).toFixed(1)])) });
}
res.sort((a, b) => a.err - b.err);
const best = res[0];
R.hogar.rol.escala_solo = best.s; { const resto = 1 - best.p0; R.hogar.menores_extra.p = { "0": best.p0, "1": Math.round(1e4 * resto * 7 / 11) / 1e4, "2": Math.round(1e4 * resto * 4 / 11) / 1e4 }; }
const gs = mundo.map(genotipo), { hogares } = armarHogares(gs);
const neg = [];
for (const k of [1, 1.5, 2, 2.5, 3, 3.5, 4, 5]) { R.ingreso_pais.dispersion_margen.k = k; let n = 0; const porL = {};
	for (const h of hogares) { const d = procesar(h).reduce((s, z) => s + z.f.disponibleMXN, 0); if (d < 0) n++; (porL[h.lugar] ??= [0, 0])[0] += d < 0; porL[h.lugar][1]++; }
	neg.push({ k, pct: +(100 * n / hogares.length).toFixed(1), porL: Object.fromEntries(Object.entries(porL).map(([l, [a, b]]) => [l, +(100 * a / b).toFixed(1)])) }); }
console.log(JSON.stringify({ obj: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, +(100 * v).toFixed(1)])), top: res.slice(0, 5), neg, p: R.hogar.menores_extra.p }));
