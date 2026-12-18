// T03 · Sustituto de Snap para 1 M (estimación, nunca resultado). Sin red y sin llamadas: usa las decisiones ya guardadas de los 10,000
// (mins/corridas-<v>/diez-mil/m2_anuncioA/decisiones.jsonl, respuestas de Snap en caché) y mide cuánto reproduce una tabla de búsqueda
// por campos del perfil. Partición fija por sha256: 8,000 para ajustar, 2,000 apartados para medir.
// Uso: MINS_REGLAS=1.0 node mins/escala/sustituto.mjs  → mins/escala/medidas/sustituto.json
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CORRIDAS, leerJSONL, sha256 } from "../scripts/comun.mjs";
import { leerTrabajo } from "../scripts/trabajo.mjs";
const AQUI = dirname(fileURLToPath(import.meta.url));
const MID = "m2_anuncioA", D = leerJSONL(`${CORRIDAS}/diez-mil/${MID}/decisiones.jsonl`), T = leerTrabajo();
const apartado = (id) => parseInt(sha256("t03-sustituto|" + id).slice(0, 8), 16) % 5 === 0;
const tr = (e) => (e <= 29 ? "18-29" : e <= 44 ? "30-44" : e <= 59 ? "45-59" : "60+");
const qi = (x, cortes) => cortes.filter((c) => x > c).length;
const ingr = D.map((d) => d.ingresoMXN).sort((a, b) => a - b), cortes = [0.2, 0.4, 0.6, 0.8].map((q) => ingr[Math.floor(q * ingr.length)]);
// Claves de la más fina a la más gruesa (respaldo jerárquico cuando una celda tiene menos de MIN casos).
const NIVELES = [
	(d, t) => [d.le_alcanza, d.estrato, tr(d.edad), d.tipo_hogar, t.posicion, t.colonia, qi(d.ingresoMXN, cortes)].join("|"),
	(d, t) => [d.le_alcanza, d.estrato, tr(d.edad), t.posicion, qi(d.ingresoMXN, cortes)].join("|"),
	(d, t) => [d.le_alcanza, d.estrato, tr(d.edad)].join("|"),
	(d) => String(d.le_alcanza),
	() => "todo",
];
const MIN = 15;
const train = D.filter((d) => !apartado(d.min_id)), test = D.filter((d) => apartado(d.min_id));
const tabla = NIVELES.map(() => new Map());
for (const d of train) { const t = T.get(d.min_id); NIVELES.forEach((k, i) => { const key = k(d, t), o = tabla[i].get(key) ?? { n: 0, reac: {}, hueco: {}, cambio: {}, intent: 0, snap: 0, rec: 0 }; o.n++; o.reac[d.reaction] = (o.reac[d.reaction] ?? 0) + 1; o.hueco[d.hueco] = (o.hueco[d.hueco] ?? 0) + 1; o.cambio[d.cambio] = (o.cambio[d.cambio] ?? 0) + 1; o.intent += d.intent; o.snap += d.intent_snap; o.rec += d.recomienda ? 1 : 0; tabla[i].set(key, o); }); }
const moda = (o) => Object.entries(o).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
const predecir = (d) => { const t = T.get(d.min_id); for (let i = 0; i < NIVELES.length; i++) { const o = tabla[i].get(NIVELES[i](d, t)); if (o && o.n >= MIN) return { nivel: i, reaction: moda(o.reac), hueco: moda(o.hueco), cambio: moda(o.cambio), intent: o.intent / o.n, snap: o.snap / o.n, rec: o.rec / o.n }; } };
const base = tabla[NIVELES.length - 1].get("todo");
let ac = { reaction: 0, hueco: 0, cambio: 0 }, acBase = { reaction: 0, hueco: 0, cambio: 0 }, maeI = 0, maeIBase = 0, maeS = 0, niveles = {};
const sumaReal = {}, sumaPred = {};
for (const d of test) {
	const p = predecir(d); niveles[p.nivel] = (niveles[p.nivel] ?? 0) + 1;
	for (const k of ["reaction", "hueco", "cambio"]) { if (p[k] === d[k]) ac[k]++; if (moda(base[k === "reaction" ? "reac" : k]) === d[k]) acBase[k]++; }
	maeI += Math.abs(p.intent - d.intent); maeIBase += Math.abs(base.intent / base.n - d.intent); maeS += Math.abs(p.snap - d.intent_snap);
	sumaReal[d.estrato] = (sumaReal[d.estrato] ?? 0) + d.intent; sumaPred[d.estrato] = (sumaPred[d.estrato] ?? 0) + p.intent;
}
const n = test.length, r3 = (x) => Math.round(x * 1000) / 1000;
const porEstrato = Object.fromEntries(Object.keys(sumaReal).sort().map((e) => { const m = test.filter((d) => String(d.estrato) === e).length; return [e, { n: m, adopcion_real: r3(sumaReal[e] / m), adopcion_sustituto: r3(sumaPred[e] / m) }]; }));
const res = { advertencia: "Estimación, nunca resultado. Mide cuánto de la respuesta de Snap reproduce una tabla por campos del perfil, en 2,000 Mins apartados.",
	mensaje: MID, corrida: CORRIDAS, ajuste: train.length, apartados: n, minimo_por_celda: MIN, niveles_usados: niveles,
	acierto: Object.fromEntries(Object.entries(ac).map(([k, v]) => [k, r3(v / n)])), acierto_linea_base_moda_global: Object.fromEntries(Object.entries(acBase).map(([k, v]) => [k, r3(v / n)])),
	MAE_intencion: r3(maeI / n), MAE_intencion_linea_base: r3(maeIBase / n), MAE_intent_snap: r3(maeS / n), adopcion_por_estrato: porEstrato,
	adopcion_total: { real: r3(test.reduce((s, d) => s + d.intent, 0) / n), sustituto: r3(test.reduce((s, d) => s + predecir(d).intent, 0) / n) } };
mkdirSync(join(AQUI, "medidas"), { recursive: true });
writeFileSync(join(AQUI, "medidas", "sustituto.json"), JSON.stringify(res, null, 1) + "\n");
console.log(JSON.stringify(res, null, 1));