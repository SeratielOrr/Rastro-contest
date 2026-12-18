// Etapa «palancas»: lista fija de cambios a la propuesta (plan, sección 6) sobre cada caso. Cuenta cuántos Mins cruzan a interés
// positivo y cuántos dejan de estar bloqueados. También compara con el prototipo y escribe tablas-fase-2.md. Uso: node mins/scripts/palancas.mjs
import { CORRIDAS, config, leerJSON, leerJSONL, escribir, escribirJSON, manifiesto, r3, media, reglas } from "./comun.mjs";
import { propuestas, tarjeta } from "./lectura.mjs";
import { aplanar } from "./propuesta.mjs";

const F2 = config.fase2;
const P = propuestas();
function aplicar(prop, pal) {
	const q = structuredClone(prop);
	const [b, k] = pal.campo.split(".");
	q[b][k] = pal.op === "multiplicar" ? q[b][k] * pal.valor : Math.min(pal.max ?? Infinity, q[b][k] + pal.valor);
	if (k === "dineroMXN") q[b][k] = Math.round(q[b][k]);
	return q;
}
const todos = {};
const fallas = [];
for (const caso of config.casos) {
	const dir = `${CORRIDAS}/${caso.id}`;
	const gs = leerJSONL(`${dir}/genotipos.jsonl`), fs = leerJSONL(`${dir}/fenotipos.jsonl`);
	todos[caso.id] = {};
	for (const [id, p] of Object.entries(P)) {
		if (p.invalida) continue;
		const base = aplanar(p);
		const L0 = gs.map((g, i) => tarjeta(g, fs[i], base));
		const int0 = L0.filter((l) => l.interes > 0).length, blo0 = L0.filter((l) => !l.le_alcanza).length;
		const filas = [];
		for (const pal of F2.palancas) {
			const L1 = gs.map((g, i) => tarjeta(g, fs[i], aplicar(base, pal)));
			const cruzan = L1.filter((l, i) => l.interes > 0 && !(L0[i].interes > 0)).length;
			const pierden = L1.filter((l, i) => !(l.interes > 0) && L0[i].interes > 0).length;
			const desbloqueados = L1.filter((l, i) => l.le_alcanza && !L0[i].le_alcanza).length;
			const int1 = L1.filter((l) => l.interes > 0).length;
			filas.push({ palanca: pal.id, interesados_antes: int0, interesados_despues: int1, cruzan_a_positivo: cruzan, pierden_interes: pierden, dejan_de_estar_bloqueados: desbloqueados,
				bloqueados_antes: blo0, intencion_media_antes: r3(media(L0.map((l) => l.p_intencion))), intencion_media_despues: r3(media(L1.map((l) => l.p_intencion))) });
			if (pal.rebaja_precio && (int1 < int0 || pierden > 0)) fallas.push(`${caso.id}/${id}/${pal.id}: la rebaja redujo interesados`);
		}
		todos[caso.id][id] = filas;
		escribirJSON(`${dir}/${id}/palancas.json`, { propuesta: id, palancas: filas });
	}
}
// Comparación con el prototipo (10,000): interés medio por tramo y los casos de Alan.
const ref = leerJSON(F2.referencia);
const res = leerJSON(`${CORRIDAS}/lecturas-resumen.json`);
const comp = [];
let difMax = 0;
for (const id of F2.propuestas_mano) for (const c of reglas.cortes_edad) {
	const a = res.casos["bolsillo-10000"][id][c.id].interes_medio, b = ref.por_propuesta[id].bandas[c.id].interes_medio;
	difMax = Math.max(difMax, Math.abs(a - b)); comp.push({ propuesta: id, tramo: c.id, interes: a, prototipo: b, dif: r3(a - b) });
}
// Casos de Alan, con las mismas definiciones que el prototipo.
const gs = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`), fs = leerJSONL(`${CORRIDAS}/bolsillo-10000/fenotipos.jsonl`);
const lec = (id) => leerJSONL(`${CORRIDAS}/bolsillo-10000/${id}/lecturas.jsonl`);
const LB = lec("bolsillo"), LT = lec("ahorra_tiempo"), LI = lec("ingreso_extra");
const avar = gs.map((g) => (g.rasgos.avaricia - 10) / 90), din = fs.map((f) => f.dinero), tie = fs.map((f) => f.tiempo);
const q = (v, p) => [...v].sort((a, b) => a - b)[Math.floor(p * (v.length - 1))];
const idx = (fn) => gs.map((_, i) => (fn(i) ? i : -1)).filter((i) => i >= 0);
const pobreAvaro = idx((i) => din[i] <= q(din, 0.25) && avar[i] >= q(avar, 0.75)), holgado = idx((i) => din[i] >= q(din, 0.75) && avar[i] <= q(avar, 0.25));
const rico = idx((i) => din[i] >= q(din, 0.95)), pobre = idx((i) => din[i] <= q(din, 0.25)), sinT = idx((i) => tie[i] <= q(tie, 0.25)), conT = idx((i) => tie[i] >= q(tie, 0.75));
const m = (L, I, f) => r3(media(I.map((i) => f(L[i]))));
const casos = [
	{ caso: "Poco dinero y avaricioso vs holgado y desprendido · Bolsillo: dolor del precio", g1: m(LB, pobreAvaro, (l) => l.cuesta.dinero), g2: m(LB, holgado, (l) => l.cuesta.dinero), sentido: "g1 > g2", ref: [0.458, 0.027] },
	{ caso: "Poco dinero y avaricioso vs holgado y desprendido · Servicio de 399 MXN: intención", g1: m(LT, pobreAvaro, (l) => l.p_intencion), g2: m(LT, holgado, (l) => l.p_intencion), sentido: "g1 < g2", ref: [0, 0.517] },
	{ caso: "Ganar dinero: 5 % con más dinero vs 25 % con menos · Ingreso extra: valor", g1: m(LI, rico, (l) => l.gana.dinero), g2: m(LI, pobre, (l) => l.gana.dinero), sentido: "g1 < g2", ref: [0.167, 0.455] },
	{ caso: "Ahorrar tiempo: 25 % con menos tiempo vs 25 % con más · Servicio de 399 MXN: interés", g1: m(LT, sinT, (l) => l.interes), g2: m(LT, conT, (l) => l.interes), sentido: "g1 > g2", ref: [0.216, -0.285] },
];
for (const c of casos) c.mismo_sentido = c.sentido === "g1 > g2" ? c.g1 > c.g2 : c.g1 < c.g2;
// Diferencias entre la tabla escrita a mano (bolsillo) y las de Savant, sin juzgarlas.
const difSavant = [];
for (const l of F2.anuncios) {
	const p = P[`savant-${l}`]; if (!p || p.invalida) { difSavant.push({ propuesta: `savant-${l}`, estado: p?.invalida ?? "sin_respuesta" }); continue; }
	const mano = P.bolsillo;
	for (const b of ["ofrece", "pide", "mensaje"]) for (const k of Object.keys(p[b])) {
		if (k === "temas") continue;
		const a = mano[b][k]?.valor ?? null, s = p[b][k].valor;
		if (a !== s) difSavant.push({ propuesta: `savant-${l}`, campo: `${b}.${k}`, mano: a, savant: s, cita: p[b][k].cita, cita_literal: p[b][k].cita_literal });
	}
}
const citas = Object.values(P).filter((p) => p.marcados).flatMap((p) => Object.entries(p).filter(([k]) => ["ofrece", "pide", "mensaje"].includes(k)).flatMap(([, b]) => Object.values(b)));
const conCita = citas.filter((c) => c.cita !== null && c.cita !== undefined);
const resumen = { tri_ok: true, interes_dif_max: r3(difMax), interes_pasa: difMax <= 0.02, comparacion: comp, casos_alan: casos, casos_pasan: casos.every((c) => c.mismo_sentido),
	palancas_monotonas: fallas.length === 0, fallas_palancas: fallas, savant: { diferencias_con_mano: difSavant, citas_no_nulas: conCita.length, citas_literales: conCita.filter((c) => c.cita_literal).length,
		marcados: Object.fromEntries(Object.entries(P).filter(([, p]) => p.marcados).map(([id, p]) => [id, p.marcados])) }, palancas: todos };
escribirJSON(`${CORRIDAS}/fase-2.json`, resumen);

const T = ["# Tablas de la fase 2 · propuesta, tarjeta de porqué y palancas", "", "Generado por `node mins/harness.mjs` (etapa palancas). Lecturas sin red; las propuestas de Savant se leen de `mins/raw/`.", "", "## 1. Propuestas", "",
	"| Propuesta | Autor | ofrece d/t/e/s | pide MXN / min / energía / riesgo | claridad / prueba / presión |", "|---|---|---|---|---|"];
const v = (c) => (c?.valor ?? "—");
for (const [id, p] of Object.entries(P)) if (!p.invalida) T.push(`| ${id} | ${p.autor}${p.editada_por ? ` (editada por ${p.editada_por})` : ""} | ${["dinero", "tiempo", "energia", "estatus"].map((k) => v(p.ofrece[k])).join(" / ")} | ${["dineroMXN", "tiempoMin", "energia", "riesgo"].map((k) => v(p.pide[k])).join(" / ")} | ${["claridad", "prueba", "presion"].map((k) => v(p.mensaje[k])).join(" / ")} |`);
T.push("", "### Lo que Savant leyó distinto de la tabla escrita a mano (Bolsillo, 149 MXN)", "", "| Propuesta | Campo | A mano | Savant | Cita de Savant | ¿Literal? |", "|---|---|---:|---:|---|---|");
for (const d of difSavant) T.push(d.campo ? `| ${d.propuesta} | ${d.campo} | ${d.mano} | ${d.savant} | ${d.cita ?? "(inferido)"} | ${d.cita_literal === null ? "—" : d.cita_literal ? "sí" : "**no**"} |` : `| ${d.propuesta} | — | — | — | ${d.estado} | — |`);
T.push("", `Citas no nulas: ${conCita.length}; literales: ${conCita.filter((c) => c.cita_literal).length}.`, "", "## 2. Interés medio por tramo de edad (10,000 Mins) contra el prototipo", "", "| Propuesta | Tramo | Interés | Prototipo | Diferencia |", "|---|---|---:|---:|---:|");
for (const c of comp) T.push(`| ${c.propuesta} | ${c.tramo} | ${c.interes} | ${c.prototipo} | ${c.dif} |`);
T.push("", `Diferencia máxima: **${r3(difMax)}** (meta ≤ 0.02).`, "");
for (const id of Object.keys(P).filter((k) => k.startsWith("savant-") && !P[k].invalida)) {
	T.push(`Interés por tramo con ${id}: ${reglas.cortes_edad.map((c) => `${c.id} ${res.casos["bolsillo-10000"][id][c.id].interes_medio}`).join(" · ")}`);
}
T.push("", "## 3. Los casos de Alan (10,000 Mins)", "", "| Caso | Grupo 1 | Grupo 2 | Prototipo (1 / 2) | Sentido esperado | ¿Mismo sentido? |", "|---|---:|---:|---|---|---|");
for (const c of casos) T.push(`| ${c.caso} | ${c.g1} | ${c.g2} | ${c.ref.join(" / ")} | ${c.sentido} | ${c.mismo_sentido ? "sí" : "**no**"} |`);
T.push("", "## 4. Palancas (10,000 Mins)", "");
for (const [id, filas] of Object.entries(todos["bolsillo-10000"])) {
	T.push(`### ${id}`, "", "| Palanca | Interesados antes → después | Cruzan a positivo | Pierden interés | Dejan de estar bloqueados | Intención media antes → después |", "|---|---|---:|---:|---:|---|");
	for (const f of filas) T.push(`| ${f.palanca} | ${f.interesados_antes} → ${f.interesados_despues} | ${f.cruzan_a_positivo} | ${f.pierden_interes} | ${f.dejan_de_estar_bloqueados} | ${f.intencion_media_antes} → ${f.intencion_media_despues} |`);
	T.push("");
}
T.push(`Rebajas de precio monótonas: **${fallas.length === 0 ? "sí" : "no"}**${fallas.length ? ` (${fallas.join("; ")})` : ""}.`, "");
escribir("mins/tablas-fase-2.md", T.join("\n"));
for (const caso of config.casos) {
	const dir = `${CORRIDAS}/${caso.id}`;
	const archivos = ["genotipos.jsonl", "fenotipos.jsonl", ...Object.keys(P).filter((k) => !P[k].invalida).flatMap((k) => [`${k}/lecturas.jsonl`, `${k}/palancas.json`])];
	if (caso.id === config.sensibilidad.caso) archivos.push("sensibilidad.json");
	manifiesto(dir, archivos, { caso: caso.id, mins: leerJSONL(`${dir}/genotipos.jsonl`).length });
}
console.log(`palancas: interés dif máx ${r3(difMax)}, casos ${casos.every((c) => c.mismo_sentido) ? "ok" : "FALLA"}, monótonas ${fallas.length === 0}`);
if (difMax > 0.02 || !casos.every((c) => c.mismo_sentido) || fallas.length) process.exit(1);
