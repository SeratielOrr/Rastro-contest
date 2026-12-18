// Forma GH, plan B híbrido (puerta de la fase 3, ciclo 8): intención = log-odds de la fórmula + b × log-odds de Snap en el estado
// base del Min con ese mensaje (plantilla P1); reacción visible = la de Snap con P1. Sin red: lee mins/raw/.
// Uso: MINS_PLANTILLA=P1 node mins/scripts/decidir-gh.mjs  → corridas/muestra-100/<propuesta>/<mensaje>/decisiones-GH.jsonl
import { existsSync, readFileSync } from "node:fs";
import { CORRIDAS, escribirJSONL, leerJSON } from "./comun.mjs";
import { P3, PLANTILLA, genotipos, mensaje, rutaRaw } from "./estado.mjs";
import { fenotipo } from "./fenotipo.mjs";
import { tarjeta } from "./lectura.mjs";
import { ORDEN, REACCIONES, elegir, u } from "./sorteo.mjs";
import { trabajosG } from "./trabajos-snap.mjs";
if (PLANTILLA !== "P1") throw Error("GH usa la plantilla P1 (MINS_PLANTILLA=P1)");
export const B = 3;
const lg = (p) => { const q = Math.min(1 - 1e-4, Math.max(1e-4, p)); return Math.log(q / (1 - q)); };
const sg = (z) => 1 / (1 + Math.exp(-z));
export function intencionGH(fIntent, snapIntent, alcanza) { return alcanza ? sg(lg(fIntent) + B * lg(snapIntent)) : 0; }
const porId = Object.fromEntries(genotipos.map((g) => [g.id, g]));
const porM = {};
for (const t of trabajosG(1)) (porM[t.mensaje] ??= []).push(t);
for (const [mid, ts] of Object.entries(porM)) {
	const M = mensaje(mid);
	const filas = ts.map((t) => {
		const r = existsSync(rutaRaw(t.huella)) ? JSON.parse(readFileSync(rutaRaw(t.huella), "utf8")) : null;
		if (!r || r.estado_final !== "ok") return { min_id: t.min, estado: r?.estado_final ?? "sin_respuesta" };
		const g = porId[t.min], tj = tarjeta(g, fenotipo(g), M.prop), a = r.answers;
		const p = Object.fromEntries(REACCIONES.map((k) => [k, a.reaction.probabilities[k]]));
		const p_sentiment = Object.fromEntries(["0", "1", "2", "3", "4"].map((k) => [String(Number(k) - 2), a.sentiment.probabilities[k]]));
		return { min_id: t.min, estado: "ok", forma: "GH", plantilla: "P1", b: B, huella: t.huella, p_reaction: p, reaction: elegir(p, ORDEN, u(g.person, "reaction")),
			intent: intencionGH(tj.p_intencion, a.intent.noul, tj.le_alcanza), intent_snap: a.intent.noul, intent_formula: tj.p_intencion, motivo_candado: tj.le_alcanza ? null : "no_le_alcanza",
			p_would_share: a.would_share.noul, would_share: u(g.person, "would_share") < a.would_share.noul, p_sentiment, sentiment: Number(elegir(p_sentiment, ["-2", "-1", "0", "1", "2"], u(g.person, "sentiment"))), sentiment_esperado: a.sentiment.score - 2 };
	});
	escribirJSONL(`${CORRIDAS}/muestra-100/${P3.mensajes.find((m) => m.id === mid).propuesta}/${mid}/decisiones-GH.jsonl`, filas);
	console.log(`GH ${mid}: ${filas.filter((f) => f.estado === "ok").length} decisiones`);
}
