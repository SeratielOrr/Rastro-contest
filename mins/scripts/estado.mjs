// Estado de cada Min para Snap (plan §3.2): bloque común primero (oferta y mensaje) y el Min al final.
// G: ficha completa con los 14 rasgos, inclinaciones, recursos y tarjeta de porqué. E: la ficha del experimento 235 tal cual.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, CORRIDAS, leerJSON, leerJSONL, sha256 } from "./comun.mjs";
import { fenotipo } from "./fenotipo.mjs";
import { tarjeta } from "./lectura.mjs";
import { aplanar } from "./propuesta.mjs";
import { bloqueContexto, bloqueFichas } from "../../experimento/scripts/protocolo.mjs";

export const P3 = leerJSON("mins/protocolo.json");
const E235 = leerJSON("experimento/protocolo.json");
const { campana: C235, mensajes: M235 } = leerJSON("experimento/mensajes.json");
export const muestra = leerJSON("experimento/muestra.json").mins;
const porMin = Object.fromEntries(muestra.map((m) => [m.min_id, m]));
export const genotipos = leerJSONL(`${CORRIDAS}/muestra-100/genotipos.jsonl`);
export const PREG = { decision_v1: E235.preguntas_snap.decision_v1, decision_236: P3.preguntas.decision_236 };

// Mensajes del protocolo: oferta, mensaje visible, propuesta plana y preguntas.
export function mensaje(id, cambios = {}) {
	const d = P3.mensajes.find((m) => m.id === id);
	const prop = aplanar(leerJSON(`mins/propuestas/${d.propuesta}.json`));
	let oferta, msg;
	if (d.fuente) { oferta = C235; msg = M235.find((m) => m.id === id); }
	else { oferta = d.oferta; msg = d.mensaje; }
	oferta = { ...oferta }; msg = { ...msg };
	if (cambios.precioMXN !== undefined) {
		const antes = oferta.precioMXN;
		oferta.precioMXN = cambios.precioMXN; prop.pide.dineroMXN = cambios.precioMXN;
		msg.texto = msg.texto.replaceAll(`${antes} MXN`, `${cambios.precioMXN} MXN`);
	}
	return { id, oferta, msg, prop, preguntas: PREG[d.preguntas] };
}
const n2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const nivel = (x) => (x < 0.34 ? "poco" : x < 0.67 ? "medio" : "mucho");
const OCUP = { estudia: "estudia", empleo: "empleo", independiente: "trabaja por su cuenta", hogar: "se dedica al hogar", sin_empleo: "sin empleo", retiro: "retirado", patron: "es patrón o empleador", limitacion: "no trabaja por una limitación u otra situación" };
export function fichaG(g, f, t, info = null) {
	const m = info ?? porMin[g.id];
	return [
		`min_id: ${g.id}`,
		`Nombre: ${m.alias}. Edad: ${g.edad} años. Ocupación: ${OCUP[g.ocupacion]}. Personas a su cargo: ${g.a_cargo}.`,
		`Segmento: ${m.segment_name} (${m.segment}). ${m.segment_description}`,
		`Intereses: ${g.intereses.join(", ")}. Valores: ${g.valores.join(", ")}.`,
		`Disposición: ${g.mindset} (readiness ${n2(g.readiness)}, afinidad con la oferta ${n2(g.afinidad)}).`,
		`Curiosidad ${n2(g.curiosidad)}, apertura ${n2(g.apertura)}, escepticismo ${n2(g.escepticismo)}, presión social ${n2(g.presion_social)}, sensibilidad al precio ${n2(g.sensibilidad_precio)} (escala 0-1).`,
		`Rasgos (10-100): ${Object.entries(g.rasgos).map(([k, v]) => `${k} ${v}`).join(", ")}.`,
		`Inclinaciones (0-1): a criticar ${n2(f.propension.criticar)}, a compartir ${n2(f.propension.compartir)}, a apoyar ${n2(f.propension.apoyar)}, al placer inmediato ${n2(f.vale.inmediato)}, a lo novedoso ${n2(f.vale.novedad)}, freno ante lo impulsivo ${n2(f.freno_impulso)}, peso que da al estatus ${n2(f.peso_estatus)} (0.5-1.5).`,
		`RECURSOS: tiempo ${n2(f.tiempo)} (${nivel(f.tiempo)}), dinero ${n2(f.dinero)} (${nivel(f.dinero)}), energía ${n2(f.energia)} (${nivel(f.energia)}). Ingreso mensual ${f.ingresoMXN} MXN; disponible para gastos opcionales ${f.disponibleMXN} MXN.`,
		`PARA ESTA PROPUESTA: gana dinero ${n2(t.gana.dinero)}, tiempo ${n2(t.gana.tiempo)}, energía ${n2(t.gana.energia)}, estatus ${n2(t.gana.estatus)}; le cuesta dinero ${n2(t.cuesta.dinero)}, tiempo ${n2(t.cuesta.tiempo)}, energía ${n2(t.cuesta.energia)}, riesgo ${n2(t.cuesta.riesgo)}. Gancho: ${t.gancho}. Freno: ${t.freno}. Le alcanza: ${t.le_alcanza ? "sí" : "no"}.`,
	].join("\n");
}
// Plantilla del estado (bucle de la fase 3). Sin variable de entorno, la del protocolo congelado (G).
export const PLANTILLA = process.env.MINS_PLANTILLA ?? "G";
const OCUP2 = { estudia: "estudia", empleo: "empleo", independiente: "trabaja por su cuenta", hogar: "se dedica al hogar", sin_empleo: "sin empleo", retiro: "retirado", patron: "es patrón o empleador", limitacion: "no trabaja por una limitación u otra situación" };
const lineaRecursos = (f) => `RECURSOS: tiempo ${n2(f.tiempo)} (${nivel(f.tiempo)}), dinero ${n2(f.dinero)} (${nivel(f.dinero)}), energía ${n2(f.energia)} (${nivel(f.energia)}). Ingreso mensual ${f.ingresoMXN} MXN; disponible para gastos opcionales ${f.disponibleMXN} MXN.`;
const lineaTarjeta = (t) => `PARA ESTA PROPUESTA: gana dinero ${n2(t.gana.dinero)}, tiempo ${n2(t.gana.tiempo)}, energía ${n2(t.gana.energia)}, estatus ${n2(t.gana.estatus)}; le cuesta dinero ${n2(t.cuesta.dinero)}, tiempo ${n2(t.cuesta.tiempo)}, energía ${n2(t.cuesta.energia)}, riesgo ${n2(t.cuesta.riesgo)}. Gancho: ${t.gancho}. Freno: ${t.freno}. Le alcanza: ${t.le_alcanza ? "sí" : "no"}.`;
// P1: la ficha del 235 (con los números de este Min) + ocupación + recursos + tarjeta. Sin la lista de 14 rasgos ni las inclinaciones.
function fichaP1(g, f, t, info) {
	const m = info ?? porMin[g.id];
	return [`min_id: ${g.id}`, `Nombre: ${m.alias}. Edad: ${g.edad} años. Ocupación: ${OCUP2[g.ocupacion]}. Personas a su cargo: ${g.a_cargo}.`,
		`Segmento: ${m.segment_name} (${m.segment}). ${m.segment_description}`, `Intereses: ${g.intereses.join(", ")}. Valores: ${g.valores.join(", ")}.`,
		`Disposición: ${g.mindset} (readiness ${n2(g.readiness)}, afinidad con la oferta ${n2(g.afinidad)}).`,
		`Curiosidad ${n2(g.curiosidad)}, apertura ${n2(g.apertura)}, escepticismo ${n2(g.escepticismo)}, presión social ${n2(g.presion_social)}, sensibilidad al precio ${n2(g.sensibilidad_precio)} (escala 0-1).`,
		`Rasgos dominantes: ${Object.entries(g.rasgos).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([k]) => k).join(", ")}; más bajos: ${Object.entries(g.rasgos).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(-2).map(([k]) => k).join(", ")}.`,
		lineaRecursos(f), lineaTarjeta(t)].join("\n");
}
export const FICHAS = { G: (g, f, t, info) => fichaG(g, f, t, info), P1: fichaP1 };
export function estadoG(g, M, { info = null, t = null, red = null, lineaHogar = null } = {}) {
	const f = g.f03 ?? fenotipo(g); t ??= tarjeta(g, f, M.prop);
	const ficha = FICHAS[PLANTILLA](g, f, t, info) + (lineaHogar ? `\n${lineaHogar}` : "") + (red ? `\nLO QUE VIO EN SU RED:\n${red}` : "");
	return { estado: `${bloqueContexto(M.oferta, M.msg)}\n\n${bloqueFichas([{ ficha }])}`, f, t };
}
const etiqueta = (r) => (r < 0.5 ? "Bajo" : r < 1 ? "Medio bajo" : r < 2 ? "Medio alto" : "Alto");
// E: ficha del 235. Con «cambio» se edita solo el número indicado en la ficha.
export function estadoE(minId, M, cambio = null) {
	const m = { ...porMin[minId] };
	let ficha = m.ficha;
	if (cambio?.campo_ficha === "ingreso") {
		const ing = m.incomeMXN * cambio.valor, disp = m.availableMXN * cambio.valor;
		ficha = ficha.replace(`Ingreso mensual ${m.incomeMXN} MXN (${m.wealth}); disponible para gastos opcionales ${m.availableMXN} MXN.`, `Ingreso mensual ${ing} MXN (${etiqueta(ing / 18000)}); disponible para gastos opcionales ${disp} MXN.`);
	}
	if (cambio?.campo_ficha === "edad") ficha = ficha.replace(`Edad: ${m.age} años.`, `Edad: ${cambio.valorEdad} años.`);
	if (cambio && ficha === m.ficha && !(cambio.campo_ficha === "edad" && cambio.valorEdad === m.age)) throw Error(`no se pudo editar la ficha de ${minId}`);
	return `${bloqueContexto(M.oferta, M.msg)}\n\n${bloqueFichas([{ ficha }])}`;
}
export function cuerpoSnap(estado, preguntas) { return { model: P3.modelos.snap.id, state: estado, questions: preguntas }; }
export const huella = (forma, corrida, cuerpo) => sha256(JSON.stringify([P3.protocolo, forma, corrida, cuerpo]));
export const rutaRaw = (h) => join(RAIZ, "mins/raw", `${h}.json`);
