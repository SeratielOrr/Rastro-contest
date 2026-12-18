// Etapa «canonico» de la fase 3: decisiones.jsonl por forma y mensaje desde mins/raw/ (sin red), con sorteo fijo y candado.
// También F (fórmula) y la tabla de sensibilidad y lote en corridas/fase-3/entrada-analisis.json. Uso: node mins/scripts/canonico.mjs
import { existsSync, readFileSync } from "node:fs";
import { CORRIDAS, escribirJSON, escribirJSONL, leerJSON, leerJSONL } from "./comun.mjs";
import { P3, PLANTILLA, genotipos, mensaje, rutaRaw } from "./estado.mjs";
const SUF = PLANTILLA === "G" ? "" : `@${PLANTILLA}`;
const DIR3 = PLANTILLA === "G" ? "fase-3" : `fase-3/ciclo-${PLANTILLA}`;
import { fenotipo } from "./fenotipo.mjs";
import { tarjeta } from "./lectura.mjs";
import { decidirFormula } from "./decidir-formula.mjs";
import { ORDEN, REACCIONES, elegir, u } from "./sorteo.mjs";
import { aplicarCambio, ids, trabajosE, trabajosG, trabajosLote, trabajosN6, trabajosSens } from "./trabajos-snap.mjs";

const porId = Object.fromEntries(genotipos.map((g) => [g.id, g]));
const muestra = Object.fromEntries(leerJSON("experimento/muestra.json").mins.map((m) => [m.min_id, m]));
const leerRaw = (h) => (existsSync(rutaRaw(h)) ? JSON.parse(readFileSync(rutaRaw(h), "utf8")) : null);
const persona = (id) => porId[id].person;
function decision(id, probs, extra) {
	const p_sent = extra.p_sentiment ?? null;
	return { min_id: id, ...extra, p_reaction: probs, reaction: elegir(probs, ORDEN, u(persona(id), "reaction")), reaction_moda: REACCIONES.reduce((a, b) => (probs[b] > probs[a] ? b : a)),
		would_share: extra.p_would_share !== null ? u(persona(id), "would_share") < extra.p_would_share : null,
		sentiment: p_sent ? Number(elegir(p_sent, ["-2", "-1", "0", "1", "2"], u(persona(id), "sentiment"))) : null };
}
function desdeSnap(t, g, M) {
	const r = leerRaw(t.huella);
	if (!r || r.estado_final !== "ok") return { min_id: t.min, estado: r?.estado_final ?? "sin_respuesta", huella: t.huella };
	const a = r.answers, f = fenotipo(g), tj = tarjeta(g, f, M.prop);
	const p_sentiment = Object.fromEntries(["0", "1", "2", "3", "4"].map((k) => [String(Number(k) - 2), a.sentiment.probabilities[k]]));
	return decision(t.min, Object.fromEntries(REACCIONES.map((k) => [k, a.reaction.probabilities[k]])), { estado: "ok", huella: t.huella,
		intent_snap: a.intent.noul, intent: tj.le_alcanza ? a.intent.noul : 0, motivo_candado: tj.le_alcanza ? null : "no_le_alcanza",
		p_would_share: a.would_share.noul, p_sentiment, sentiment_esperado: a.sentiment.score - 2 });
}
const dec = { G: {}, G2: {}, F: {}, E_nueva: {}, GB: {} };
// Plan B (§3.4): la fórmula pone la atención y la intención; Snap reparte el tipo de reacción entre quienes atienden.
function planB(pSnap, t) {
	const resto = ["share", "comment_support", "comment_critique", "read_silent"], s = resto.reduce((n, k) => n + pSnap[k], 0);
	return Object.fromEntries(REACCIONES.map((k) => [k, k === "ignore" ? 1 - t.p_atencion : t.p_atencion * (pSnap[k] / s)]));
}
for (const m of P3.mensajes) {
	const M = mensaje(m.id);
	dec.F[m.id] = ids.map((id) => { const g = porId[id], f = fenotipo(g), t = tarjeta(g, f, M.prop), d = decidirFormula(f, t);
		return decision(id, d.p_reaction, { estado: "ok", intent: d.intent, motivo_candado: t.le_alcanza ? null : "no_le_alcanza", p_would_share: d.p_would_share, sentiment_esperado: d.sentiment_esperado }); });
}
for (const [forma, lista] of [["G", trabajosG(1)], ["G2", trabajosG(2)], ["E_nueva", trabajosE()]]) for (const t of lista) {
	const M = mensaje(t.mensaje);
	(dec[forma][t.mensaje] ??= []).push(desdeSnap(t, porId[t.min], M));
}
for (const m of P3.mensajes) {
	const M = mensaje(m.id);
	dec.GB[m.id] = dec.G[m.id].map((d) => { if (d.estado !== "ok") return d; const g = porId[d.min_id], t = tarjeta(g, fenotipo(g), M.prop);
		return decision(d.min_id, planB(d.p_reaction, t), { estado: "ok", huella: d.huella, intent: t.p_intencion, motivo_candado: t.le_alcanza ? null : "no_le_alcanza", p_would_share: d.p_would_share, p_sentiment: d.p_sentiment, sentiment_esperado: d.sentiment_esperado }); });
}
for (const [forma, porM] of Object.entries(dec)) for (const [mid, filas] of Object.entries(porM)) escribirJSONL(`${CORRIDAS}/muestra-100/${P3.mensajes.find((m) => m.id === mid).propuesta}/${mid}/decisiones-${forma}${SUF}.jsonl`, filas);
// E del experimento 235 en Bolsillo (corrida 1), leída sin volver a correr.
const E235 = leerJSONL("experimento/registros.jsonl").filter((r) => r.condicion === "E" && r.estado_decision === "ok");
// Sensibilidad: antes y después por prueba y forma.
const sens = {}, crudo = {};
for (const t of trabajosSens()) {
	const forma = t.forma_prueba ?? "G", key = `${t.prueba}|${forma}`;
	const pr = P3.sensibilidad_snap.pruebas.find((p) => p.id === t.prueba);
	const M = mensaje(t.mensaje), g = aplicarCambio(porId[t.min], pr, t.lado);
	let valor = null, valorB = null;
	const r = leerRaw(t.huella);
	if (r?.estado_final === "ok") {
		if (pr.medida?.startsWith("tarjeta.")) valor = tarjeta(g, fenotipo(g), M.prop).gana[pr.medida.split(".")[2]];
		else if (pr.medida === "p_reaction.comment_critique") valor = r.answers.reaction.probabilities.comment_critique;
		else if (forma === "E") valor = r.answers.intent.noul;
		else { const tj = tarjeta(g, fenotipo(g), M.prop); valor = tj.le_alcanza ? r.answers.intent.noul : 0; }
		if (forma === "G") { const f0 = fenotipo(g), tj0 = tarjeta(g, f0, M.prop), dF = decidirFormula(f0, tj0);
			((crudo[t.prueba] ??= {})[t.min] ??= {})[t.lado] = { snap_intent: r.answers.intent.noul, snap_p: r.answers.reaction.probabilities, f_intent: tj0.p_intencion, alcanza: tj0.le_alcanza, f_p: dF.p_reaction, p_atencion: tj0.p_atencion,
				gana: tj0.gana, disponible: f0.disponibleMXN, precio: M.prop.pide.dineroMXN };
		}
		if (forma === "G") { const tj = tarjeta(g, fenotipo(g), M.prop);
			valorB = pr.medida?.startsWith("tarjeta.") ? tj.gana[pr.medida.split(".")[2]] : pr.medida === "p_reaction.comment_critique" ? planB(r.answers.reaction.probabilities, tj).comment_critique : tj.p_intencion;
			((sens[`${t.prueba}|GB`] ??= {})[t.min] ??= {})[t.lado] = valorB; }
	}
	((sens[key] ??= {})[t.min] ??= {})[t.lado] = valor;
	if (pr.filtro) { const ok = fenotipo(g).disponibleMXN >= pr.filtro.sobra_dinero.factor * M.prop.pide.dineroMXN; (sens[key][t.min].sobra ??= []).push(ok); if (forma === "G") (sens[`${t.prueba}|GB`][t.min].sobra ??= []).push(ok); }
}
// Sensibilidad de F con las mismas pruebas.
for (const pr of P3.sensibilidad_snap.pruebas) {
	const M = mensaje(pr.mensaje);
	for (const id of ids) for (const lado of ["antes", "despues"]) {
		const g = aplicarCambio(porId[id], pr, lado), f = fenotipo(g), t = tarjeta(g, f, M.prop), d = decidirFormula(f, t);
		((sens[`${pr.id}|F`] ??= {})[id] ??= {})[lado] = pr.medida?.startsWith("tarjeta.") ? t.gana[pr.medida.split(".")[2]] : pr.medida === "p_reaction.comment_critique" ? d.p_reaction.comment_critique : d.intent;
		if (pr.filtro) ((sens[`${pr.id}|F`][id]).sobra ??= []).push(f.disponibleMXN >= pr.filtro.sobra_dinero.factor * M.prop.pide.dineroMXN);
	}
}
// N6: precio −25 %.
const n6 = {};
const MN6 = mensaje(P3.sensibilidad_snap.n6.mensaje), base = Math.round(MN6.oferta.precioMXN * 0.75), MN6b = mensaje(P3.sensibilidad_snap.n6.mensaje, { precioMXN: base });
const G1 = Object.fromEntries(dec.G[MN6.id].map((d) => [d.min_id, d]));
for (const t of trabajosN6()) { const r = leerRaw(t.huella); const g = porId[t.min], tj = tarjeta(g, fenotipo(g), MN6b.prop);
	const t0 = tarjeta(g, fenotipo(g), MN6.prop);
	n6[t.min] = { antes: G1[t.min]?.intent ?? null, despues: r?.estado_final === "ok" ? (tj.le_alcanza ? r.answers.intent.noul : 0) : null, antes_B: t0.p_intencion, despues_B: tj.p_intencion }; }
// Lote.
const lote = {};
for (const t of trabajosLote()) { const r = leerRaw(t.huella);
	for (const id of t.grupo) lote[`${t.tam}|${id}`] = r?.estado_final === "ok" ? r.answers[`r_${id}`]?.probabilities ?? null : null; }
const uno = {};
for (const t of trabajosG(1).filter((t) => t.mensaje === P3.lote.mensaje)) { const r = leerRaw(t.huella); uno[t.min] = r?.estado_final === "ok" ? r.answers.reaction.probabilities : null; }
// Recursos para M4 y N3.
const recursos = Object.fromEntries(ids.map((id) => { const g = porId[id], f = fenotipo(g); return [id, { edad: g.edad, dinero: f.dinero, tiempo: f.tiempo, energia: f.energia }]; }));
// Tokens.
const usage = {};
for (const lista of [trabajosG(1), trabajosG(2), trabajosE()]) for (const t of lista) { const r = leerRaw(t.huella); const k = t.forma; usage[k] ??= { llamadas: 0, input_tokens: 0, segundos: 0 };
	if (r) { usage[k].llamadas++; usage[k].input_tokens += r.usage?.input_tokens ?? 0; usage[k].segundos += r.intentos.at(-1).segundos; } }
// N6 crudo
const n6crudo = {};
for (const t of trabajosN6()) { const r = leerRaw(t.huella); const g = porId[t.min];
	const t0 = tarjeta(g, fenotipo(g), MN6.prop), t1 = tarjeta(g, fenotipo(g), MN6b.prop), g1 = G1[t.min];
	n6crudo[t.min] = { antes: { snap_intent: g1?.intent_snap, f_intent: t0.p_intencion, alcanza: t0.le_alcanza }, despues: { snap_intent: r?.answers?.intent?.noul, f_intent: t1.p_intencion, alcanza: t1.le_alcanza } }; }
escribirJSON(`${CORRIDAS}/${DIR3}/crudo-bucle.json`, { sens: crudo, n6: n6crudo });
escribirJSON(`${CORRIDAS}/${DIR3}/entrada-analisis.json`, { protocolo: P3.protocolo, mensajes: P3.mensajes.map((m) => m.id), decisiones: dec, E_235: E235, sensibilidad: sens, n6, lote, uno, recursos, muestra, usage, u_reaction: Object.fromEntries(ids.map((id) => [id, u(persona(id), "reaction")])) });
console.log("canonico: listo");
