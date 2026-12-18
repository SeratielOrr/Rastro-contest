// Mins 1.0 (item 242) · Los 10,000 Mins frente a una propuesta, con la forma oficial (GH-P34, b = 2) y la capa 1.0, más su crítica.
// Por Min: reacción (Snap, ficha P4 1.0), intención = σ(logit(fórmula) + 2 · logit(Snap con P3 1.0)) con candado, y crítica
// (Snap, ficha P4 1.0: hueco, cambio, a quién le cree, si lo recomienda). La ficha es la misma de fase3-reglas03.mjs con 1.0.
// Uso: MINS_REGLAS=1.0 MINS_PLANTILLA=P1 node mins/scripts/diez-mil.mjs [--mensaje m2_anuncioA] [--n 10000] [--red] [--mostrar]
//   → <corridas>/diez-mil/<mensaje>/decisiones.jsonl
import { existsSync, readFileSync } from "node:fs";
import { CORRIDAS, campana, escribirJSON, escribirJSONL, leerJSONL, reglas as R, sha256 } from "./comun.mjs";
import { FICHAS, P3, mensaje, rutaRaw } from "./estado.mjs";
import { tarjeta } from "./lectura.mjs";
import { leerHogares } from "./hogares.mjs";
import { procesar } from "./salud-familia.mjs";
import { estratos } from "./grupos.mjs";
import { ORDEN, REACCIONES, elegir, u } from "./sorteo.mjs";
import { correr } from "./red.mjs";
import { bloqueContexto, bloqueFichas } from "../../experimento/scripts/protocolo.mjs";
import { leerTrabajo, lineaTrabajo, lineaSeguridad, lineaConexiones } from "./trabajo.mjs";
if (!R.trabajo) throw Error("usa MINS_REGLAS=1.0");
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const MID = arg("--mensaje", "m2_anuncioA"), N = Number(arg("--n", 10000)), B = 2;
const SEG = Object.fromEntries(campana.segments.map((s) => [s.id, s]));
const M235 = new Set(JSON.parse(readFileSync("experimento/muestra.json", "utf8")).mins.map((m) => m.min_id));
const infoDe = (g) => (M235.has(g.id) ? null : { alias: g.person, segment: g.segmento, segment_name: SEG[g.segmento].name, segment_description: SEG[g.segmento].description });
const todos = leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`), F10 = new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/fenotipos.jsonl`).map((f) => [f.id, f]));
const hogares = leerHogares(todos); estratos(hogares, F10);
const TRAB = leerTrabajo();
const ZONA = R.zona ? (await import("./zona.mjs")) : null, ZON = ZONA ? ZONA.leerZona() : null;
const TIPO = { unipersonal: "unipersonal", pareja: "pareja sin hijos", nuclear: "nuclear", monoparental: "monoparental", extendido: "extendido", companeros: "compañeros de casa" };
const lg = (p) => { const q = Math.min(1 - 1e-4, Math.max(1e-4, p)); return Math.log(q / (1 - q)); }, sg = (z) => 1 / (1 + Math.exp(-z));
function lineaHogar(z, M, h) {
	const n = h.miembros.length + h.menores;
	const quien = { hijo: "de sus padres", adulto: "de su pareja", padre_mayor: "de sus hijos", companero: "de sus compañeros" }[z.rel] ?? "de su familia";
	const rec = z.recibido >= 1 ? `Recibe ${Math.round(z.recibido)} MXN ${quien} (${z.etiqueta_apoyo}).` : z.dado >= 1 ? `Aporta ${Math.round(z.dado)} MXN a su casa.` : `No recibe ni da dinero (${z.etiqueta_apoyo}).`;
	const salud = z.salud === "sano" ? "sano" : z.salud === "leve" ? "enfermedad leve" : z.atendido ? "enfermedad grave, atendido en casa" : "enfermedad grave, sin dinero para atenderse";
	const ROL = { provee: "aporta el ingreso de la casa", cuida: "cuida la casa", ambos: "aporta y cuida a la par" };
	const roles = R.roles && z.rol_pareja ? ` Rol en la casa: ${ROL[z.rol_pareja]}. Decide las compras de la casa: ${z.decide ? "sí" : "no"}.` : "";
	return `HOGAR: ${TIPO[h.tipo]} de ${n}, estrato ${h.estrato}. ${rec} Salud: ${salud}. Cuida a: ${z.cuida ? `${z.cuida} enfermo(s)` : "nadie"}.${roles}`;
}
export function ficha(z, M, h, Mx, PL) {
	const t = tarjeta(z.g, z.f, Mx.prop);
	const p1 = FICHAS.P1(z.g, z.f, t, infoDe(z.g)).split("\n");
	const sin = p1.filter((l) => !l.startsWith("PARA ESTA PROPUESTA:"));
	if (PL === "P4") sin.push(`Inclinación a criticar (0-1): ${(Math.round(z.f.propension.criticar * 100) / 100).toFixed(2)}.`);
	sin.push(`PARA ESTA PROPUESTA: le alcanza el dinero: ${t.le_alcanza ? "sí" : "no"}.`);
	const T = TRAB.get(z.g.id);
	return { texto: sin.join("\n") + "\n" + lineaHogar(z, M, h) + "\n" + [lineaTrabajo(T), lineaSeguridad(T), lineaConexiones(T), ...(ZON ? [ZONA.lineaZona(ZON.get(z.g.id)), ZONA.lineaMedios(ZON.get(z.g.id))] : [])].join("\n"), t };
}
const huella = (c, PL) => sha256(JSON.stringify(["236-F3-v1", "reglas-0.3", PL, c]));
export const CRITICA = {
	hueco: { type: "choice", instructions: "Desde la vida de esta persona (su trabajo, su dinero, su lugar y su seguridad), ¿cuál es el principal hueco o problema de esta propuesta para ella?", criteria: {
		precio: "El precio: no le sobra dinero o le parece caro para lo que da",
		ingreso_irregular: "Su ingreso es irregular o no le sobra nada para ahorrar; un plan semanal no encaja con su vida",
		desconfianza_fraude: "Desconfía: miedo a fraude, a dar datos o a pagar en línea",
		promesa_exagerada: "La promesa suena exagerada o a engaño",
		sin_tarjeta_efectivo: "Vive con efectivo o no usa tarjeta ni banca en el celular",
		no_lo_necesita: "No lo necesita: ya sabe administrar su dinero o tiene quien lo haga",
		sin_tiempo: "No tiene tiempo ni energía para registrar gastos",
		complicado: "Le parece complicado o poco práctico usar una app así",
		ninguno: "No le ve un problema importante" } },
	cambio: { type: "choice", instructions: "¿Qué cambio a la propuesta haría más probable que esta persona la probara?", criteria: {
		mas_barato: "Que fuera más barato o gratis",
		prueba_sin_tarjeta: "Probarlo gratis sin dar tarjeta ni datos",
		pago_efectivo: "Poder pagar en efectivo, en una tienda o farmacia",
		recomendacion: "Que se lo recomendara alguien de confianza",
		promesa_honesta: "Una promesa más honesta y concreta",
		version_negocio: "Una versión para su negocio o su trabajo",
		mas_simple: "Que fuera más simple y tomara menos tiempo",
		ninguno_no: "Nada: no la probaría",
		ya_probaria: "Nada: ya la probaría así" } },
	cree: { type: "choice", instructions: "Si alguien le recomendara esta propuesta, ¿a quién le creería más?", criteria: {
		familia: "A su familia", trabajo: "A sus compañeros de trabajo o a su jefe", escuela: "A maestros o a otras familias de la escuela",
		comercio: "Al de la tienda, la farmacia o el consultorio de su barrio", vecinos: "A sus vecinos o amigos", internet: "A reseñas o redes en internet", nadie: "A nadie" } },
	recomienda: { type: "noul", instructions: "¿Le hablaría de esta propuesta a la gente que conoce (familia, trabajo, escuela, barrio)?", criteria: { true: "Sí se la mencionaría", false: "No la mencionaría" } },
};
export function trabajos(ids, Mx) {
	const hDe = new Map(); for (const h of hogares) for (const mm of h.miembros) hDe.set(mm.g.id, h);
	const out = [], meta = new Map(), cacheH = new Map();
	for (const id of ids) {
		const h = hDe.get(id);
		if (!cacheH.has(h.id)) cacheH.set(h.id, procesar(h));
		const M = cacheH.get(h.id), z = M.find((x) => x.g.id === id);
		const f4 = ficha(z, M, h, Mx, "P4"), f3 = ficha(z, M, h, Mx, "P3");
		const c4 = { model: P3.modelos.snap.id, state: `${bloqueContexto(Mx.oferta, Mx.msg)}\n\n${bloqueFichas([{ ficha: f4.texto }])}`, questions: Mx.preguntas };
		const c3 = { ...c4, state: `${bloqueContexto(Mx.oferta, Mx.msg)}\n\n${bloqueFichas([{ ficha: f3.texto }])}` };
		const cc = { ...c4, questions: CRITICA };
		const h4 = huella(c4, "P4"), h3 = huella(c3, "P3"), hc = sha256(JSON.stringify(["242-critica-v1", cc]));
		out.push({ tipo: "snap", etapa: "10k-P4", mensaje: Mx.id, ids: [id], cuerpo: c4, huella: h4 }, { tipo: "snap", etapa: "10k-P3", mensaje: Mx.id, ids: [id], cuerpo: c3, huella: h3 }, { tipo: "snap", etapa: "10k-critica", mensaje: Mx.id, ids: [id], cuerpo: cc, huella: hc });
		meta.set(id, { h4, h3, hc, z, h, t: f4.t });
	}
	return { out, meta };
}
const leer = (hu) => (existsSync(rutaRaw(hu)) ? JSON.parse(readFileSync(rutaRaw(hu), "utf8")) : null);
if (import.meta.main) {
	const Mx = mensaje(MID);
	const ids = todos.map((g) => g.id).sort((a, b) => (sha256("242|" + a) < sha256("242|" + b) ? -1 : 1)).slice(0, N);
	const { out, meta } = trabajos(ids, Mx);
	if (process.argv.includes("--mostrar")) { console.log(out[2].cuerpo.state); process.exit(0); }
	const vistos = new Set(), unicos = out.filter((t) => (vistos.has(t.huella) ? false : (vistos.add(t.huella), true)));
	const pend = unicos.filter((t) => leer(t.huella)?.estado_final !== "ok");
	console.log(`diez-mil ${MID}: ${ids.length} Mins, ${unicos.length} trabajos, ${pend.length} pendientes`);
	if (process.argv.includes("--red") && pend.length) await correr(pend, { cuentas: { snap: P3.cuentas.snap }, urls: { snap: P3.modelos.snap.url }, prohibida: P3.cuentas.prohibida, limite: Date.parse(P3.limite_red), tope: Number(process.env.MINS_TOPE ?? 31000), etiqueta: "10k" });
	const dec = [];
	for (const id of ids) {
		const m = meta.get(id), a4 = leer(m.h4), a3 = leer(m.h3), ac = leer(m.hc);
		if (a4?.estado_final !== "ok" || a3?.estado_final !== "ok" || ac?.estado_final !== "ok") continue;
		const p = Object.fromEntries(REACCIONES.map((k) => [k, a4.answers.reaction.probabilities[k]]));
		const s3 = a3.answers.intent.noul, A = ac.answers;
		dec.push({ min_id: id, reaction: elegir(p, ORDEN, u(m.z.g.person, "reaction")), p_reaction: p, intent: m.t.le_alcanza ? sg(lg(m.t.p_intencion) + B * lg(s3)) : 0, intent_snap: s3, intent_formula: m.t.p_intencion, le_alcanza: m.t.le_alcanza,
			hueco: A.hueco.choice, p_hueco: A.hueco.probabilities, cambio: A.cambio.choice, p_cambio: A.cambio.probabilities, cree: A.cree.choice, recomienda: A.recomienda.noul,
			estrato: m.h.estrato, tipo_hogar: m.h.tipo, menores: m.h.menores, edad: m.z.g.edad, disponibleMXN: Math.round(m.z.f.disponibleMXN), ingresoMXN: Math.round(m.z.f.ingresoMXN) });
	}
	escribirJSONL(`${CORRIDAS}/diez-mil/${MID}/decisiones.jsonl`, dec);
	escribirJSON(`${CORRIDAS}/diez-mil/${MID}/resumen.json`, { mensaje: MID, mins: ids.length, con_dato: dec.length, faltan: ids.length - dec.length });
	console.log(`decisiones: ${dec.length} de ${ids.length}`);
}