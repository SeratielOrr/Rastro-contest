// Diagnóstico sin red (ciclo 3 del bucle): qué coeficiente de la fórmula hace que S6 y S8 vayan en el sentido declarado
// sin romper las otras pruebas de F. Modifica las reglas solo en memoria; no escribe nada.
import { reglas } from "./comun.mjs";
import { P3, genotipos, mensaje } from "./estado.mjs";
import { fenotipo } from "./fenotipo.mjs";
import { tarjeta } from "./lectura.mjs";
import { decidirFormula } from "./decidir-formula.mjs";
import { aplicarCambio } from "./trabajos-snap.mjs";
const base = structuredClone(reglas);
function evaluar() {
	const r = {};
	for (const pr of P3.sensibilidad_snap.pruebas) {
		const M = mensaje(pr.mensaje); let bien = 0, mal = 0;
		for (const g0 of genotipos) {
			const v = (g) => { const f = fenotipo(g), t = tarjeta(g, f, M.prop); return pr.medida ? decidirFormula(f, t).p_reaction.comment_critique : t.p_intencion; };
			const d = v(aplicarCambio(g0, pr, "despues")) - v(aplicarCambio(g0, pr, "antes"));
			if (Math.abs(d) > 1e-9) { if ((d > 0) === (pr.signo === "+")) bien++; else mal++; }
		}
		r[pr.id] = bien + mal ? Math.round((100 * bien) / (bien + mal)) : null;
	}
	return r;
}
const set = (ruta, v) => { const p = ruta.split("."); let o = reglas; for (const k of p.slice(0, -1)) o = o[k]; o[p.at(-1)] = v; };
const reset = () => { for (const k of Object.keys(base)) reglas[k] = structuredClone(base[k]); };
const pruebas = [["base", []], ["dolor_precio 0", [["lectura.intencion.dolor_precio", 0]]], ["a_cargo.margen 0", [["a_cargo.margen", 0]]], ["escasez.pendiente 1.2", [["escasez.pendiente", 1.2]]], ["escasez.piso 0.05", [["escasez.piso", 0.05]]],
	["postura.utilidad 3", [["lectura.postura.utilidad", 3]]], ["dolor 0 + margen 0", [["lectura.intencion.dolor_precio", 0], ["a_cargo.margen", 0]]], ["minutos_libres 300", [["lectura.minutos_libres_semana", 300]]]];
for (const [n, cambios] of pruebas) { reset(); for (const [k, v] of cambios) set(k, v); console.log(n.padEnd(26), JSON.stringify(evaluar())); }
