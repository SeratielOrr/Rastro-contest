// Diagnóstico sin red (ciclo 2 del bucle): por qué S6 y S8 van al revés también en la fórmula.
import { P3, genotipos, mensaje } from "./estado.mjs";
import { fenotipo } from "./fenotipo.mjs";
import { tarjeta } from "./lectura.mjs";
import { aplicarCambio } from "./trabajos-snap.mjs";
const out = {};
for (const id of ["S6", "S8"]) {
	const pr = P3.sensibilidad_snap.pruebas.find((p) => p.id === id), M = mensaje(pr.mensaje);
	const c = { n: 0, sube: 0, baja: 0, bloqueados_nuevos: 0, gana_sube: 0, cuesta_dinero_sube: 0, d_gana: 0, d_cuesta_dinero: 0, d_cuesta_otros: 0, d_interes: 0 };
	for (const g0 of genotipos) {
		const a = aplicarCambio(g0, pr, "antes"), b = aplicarCambio(g0, pr, "despues");
		const ta = tarjeta(a, fenotipo(a), M.prop), tb = tarjeta(b, fenotipo(b), M.prop);
		const s = (o) => Object.values(o).reduce((x, y) => x + y, 0);
		c.n++; if (tb.p_intencion > ta.p_intencion + 1e-9) c.sube++; else if (tb.p_intencion < ta.p_intencion - 1e-9) c.baja++;
		if (ta.le_alcanza && !tb.le_alcanza) c.bloqueados_nuevos++;
		c.d_gana += s(tb.gana) - s(ta.gana); c.d_cuesta_dinero += tb.cuesta.dinero - ta.cuesta.dinero; c.d_cuesta_otros += tb.cuesta.tiempo + tb.cuesta.energia + tb.cuesta.riesgo - ta.cuesta.tiempo - ta.cuesta.energia - ta.cuesta.riesgo; c.d_interes += tb.interes - ta.interes;
	}
	for (const k of ["d_gana", "d_cuesta_dinero", "d_cuesta_otros", "d_interes"]) c[k] = Math.round((1000 * c[k]) / c.n) / 1000;
	out[id] = c;
}
console.log(JSON.stringify(out, null, 1));
