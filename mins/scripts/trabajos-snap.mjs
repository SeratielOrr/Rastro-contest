// Lista determinista de trabajos de Snap de la fase 3 (G, E-nueva, sensibilidad, N6, lote y ensayo). Sin red.
import { reglas } from "./comun.mjs";
import { P3, PREG, cuerpoSnap, estadoE, estadoG, genotipos, huella, mensaje, muestra } from "./estado.mjs";
import { fenotipo } from "./fenotipo.mjs";
import { tarjeta } from "./lectura.mjs";
import { bloqueContexto, bloqueFichas } from "../../experimento/scripts/protocolo.mjs";

const MENS = P3.mensajes.map((m) => m.id);
const porId = Object.fromEntries(genotipos.map((g) => [g.id, g]));
export const ids = muestra.map((m) => m.min_id);
import { PLANTILLA } from "./estado.mjs";
const T = (forma, mens, corrida, min, estado, preguntas, extra = {}) => { const cuerpo = cuerpoSnap(estado, preguntas); return { forma, mensaje: mens, corrida, min, cuerpo, huella: huella(PLANTILLA === "G" || !/^G/.test(forma) ? forma : `${forma}@${PLANTILLA}`, corrida, cuerpo), ...extra }; };
// Ciclo del bucle: base de los mensajes que miden N4/M4 y las pruebas, sin G2, E-nueva ni lote.
export function trabajosGH() { return trabajosG(1); }
export function trabajosCicloBolsillo() { return trabajosG(1, ["m1_hb17", "m2_anuncioA", "m3_a22"]); }
export function trabajosCiclo() {
	const vistos = new Set();
	return [...trabajosG(1, ["m1_hb17", "m2_anuncioA", "m3_a22", ...new Set(P3.sensibilidad_snap.pruebas.map((p) => p.mensaje))]), ...trabajosSens().filter((x) => !x.forma_prueba), ...trabajosN6()]
		.filter((x) => (vistos.has(x.huella) ? false : (vistos.add(x.huella), true)));
}

// El campo se toma del registro (reglas-0.2.json → variables[].campo), no del nombre de la variable.
export function aplicarCambio(g, pr, lado) {
	const h = structuredClone(g);
	const c = pr.cambio;
	const v = reglas.variables.find((x) => x.id === pr.variable);
	if (!v) throw Error(`variable sin registro: ${pr.variable}`);
	const ruta = v.campo.split("."), padre = ruta.slice(0, -1).reduce((o, k) => o[k], h), k = ruta.at(-1);
	if (typeof padre[k] === "undefined") throw Error(`campo inexistente en el genotipo: ${v.campo}`);
	const leer = () => padre[k];
	const poner = (x) => { padre[k] = x; };
	if (c.op === "fijar") poner(lado === "antes" ? c.desde : c.hasta);
	else if (lado === "despues") { let v = c.op === "sumar" ? leer() + c.valor : leer() * c.valor; if (c.max !== undefined) v = Math.min(c.max, v); poner(v); }
	return h;
}
export function trabajosG(corrida, mensajes = MENS) {
	const out = [];
	for (const mid of mensajes) { const M = mensaje(mid); for (const id of ids) out.push(T("G", mid, corrida, id, estadoG(porId[id], M).estado, M.preguntas)); }
	return out;
}
export function trabajosE() {
	const out = [];
	for (const mid of P3.formas.E_nueva.mensajes) { const M = mensaje(mid); for (const id of ids) out.push(T("E_nueva", mid, 1, id, estadoE(id, M), M.preguntas)); }
	return out;
}
export function trabajosSens() {
	const out = [];
	for (const pr of P3.sensibilidad_snap.pruebas) {
		const M = mensaje(pr.mensaje);
		for (const id of ids) for (const lado of ["antes", "despues"]) {
			const g = aplicarCambio(porId[id], pr, lado);
			// «antes» sin cambio = el mismo estado de G corrida 1 (misma huella, misma caché).
			const forma = lado === "antes" && pr.cambio.op !== "fijar" ? "G" : "G_sens";
			out.push(T(forma, pr.mensaje, 1, id, estadoG(g, M).estado, M.preguntas, { prueba: pr.id, lado }));
			if (pr.e_nueva) {
				const ce = pr.e_nueva;
				const cambio = lado === "antes" ? (ce.op === "fijar" ? { campo_ficha: "edad", valorEdad: ce.desde } : null) : ce.op === "fijar" ? { campo_ficha: "edad", valorEdad: ce.hasta } : ce;
				out.push(T(cambio ? "E_sens" : "E_nueva", pr.mensaje, 1, id, estadoE(id, M, cambio), M.preguntas, { prueba: pr.id, lado, forma_prueba: "E" }));
			}
		}
	}
	return out;
}
export function trabajosN6() {
	const n6 = P3.sensibilidad_snap.n6, base = mensaje(n6.mensaje), M = mensaje(n6.mensaje, { precioMXN: Math.round(base.oferta.precioMXN * 0.75) });
	return ids.map((id) => T("G_n6", n6.mensaje, 1, id, estadoG(porId[id], M).estado, M.preguntas, { prueba: "N6", lado: "despues" }));
}
// Lote: los 100 Mins en un estado; una pregunta «choice» por Min.
export function trabajosLote() {
	const L = P3.lote, M = mensaje(L.mensaje), out = [];
	for (const tam of L.tamanos) for (let k = 0; k < ids.length; k += tam) {
		const grupo = ids.slice(k, k + tam);
		const fichas = grupo.map((id) => { const g = porId[id], f = fenotipo(g), t = tarjeta(g, f, M.prop); return { ficha: estadoFicha(g, f, t) }; });
		const preguntas = Object.fromEntries(grupo.map((id) => [`r_${id}`, { ...PREG.decision_v1.reaction, instructions: `¿Cómo reacciona ${id} al ver el mensaje?` }]));
		out.push(T(`lote_${tam}`, L.mensaje, 1, grupo.join(","), `${bloqueContexto(M.oferta, M.msg)}\n\n${bloqueFichas(fichas)}`, preguntas, { grupo, tam }));
	}
	return out;
}
import { fichaG as estadoFicha } from "./estado.mjs";
export function trabajosEnsayo() {
	const E = P3.ensayo, M = mensaje(E.mensaje), sel = ids.slice(0, E.mins);
	return ["a", "b"].flatMap((r) => sel.map((id) => T(`ensayo_${r}`, E.mensaje, 1, id, estadoG(porId[id], M).estado, M.preguntas)));
}
export function trabajosMasivos() {
	const todos = [...trabajosG(1), ...trabajosG(2), ...trabajosE(), ...trabajosSens(), ...trabajosN6(), ...trabajosLote()];
	const vistos = new Set();
	return todos.filter((t) => (vistos.has(t.huella) ? false : (vistos.add(t.huella), true)));
}
