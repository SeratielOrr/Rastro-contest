// Forma F: la fórmula decide sola (plan §3.4). Sin red. Pesos en reglas-0.2.json → decision_formula.
import { reglas } from "./comun.mjs";
import { REACCIONES } from "./sorteo.mjs";
export function decidirFormula(f, t) {
	const D = reglas.decision_formula;
	const pos = Math.max(0, t.interes), neg = Math.max(0, -t.interes);
	const w = { comment_critique: D.critica * f.propension.criticar * neg, comment_support: D.apoyo * f.propension.apoyar * pos, share: D.comparte * f.propension.compartir * pos, read_silent: D.lee_base };
	const s = Object.values(w).reduce((a, b) => a + b, 0);
	const p = { ignore: 1 - t.p_atencion };
	for (const k of Object.keys(w)) p[k] = t.p_atencion * (w[k] / s);
	return { p_reaction: Object.fromEntries(REACCIONES.map((k) => [k, p[k]])), intent: t.p_intencion, p_would_share: t.p_atencion * f.propension.compartir * pos, sentiment_esperado: 2 * t.interes };
}
