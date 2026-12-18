// Piezas comunes de la fase 4: decisiones de G, lotes, tema decidido, trabajos de Savant y Snap con huella. Sin red.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, CORRIDAS, VERSION, config, leerJSONL, sha256 } from "../comun.mjs";
// Con reglas 0.3 o posteriores, el fenotipo es el del hogar (guardado en fenotipos.jsonl de la muestra).
const FEN = VERSION === "0.2" ? null : new Map(leerJSONL(`${CORRIDAS}/muestra-100/fenotipos.jsonl`).map((f) => [f.id, f]));
import { P3, genotipos, mensaje, fichaG } from "../estado.mjs";
import { fenotipo } from "../fenotipo.mjs";
import { tarjeta } from "../lectura.mjs";
import { bloqueContexto } from "../../../experimento/scripts/protocolo.mjs";

export const F4 = config.fase4;
export const porId = Object.fromEntries(genotipos.map((g) => [g.id, g]));
export const rutaRaw = (h) => join(RAIZ, "mins/raw", `${h}.json`);
export const leerRaw = (h) => (existsSync(rutaRaw(h)) ? JSON.parse(readFileSync(rutaRaw(h), "utf8")) : null);
export const palabras = (s) => s.trim().split(/\s+/u).filter(Boolean).length;
// Fase 4: decide GH, plan B híbrido (puerta de la fase 3, ciclo 8). Con MINS_FORMA_VOZ=GB se reproduce la versión provisional anterior.
export const FORMA_DEC = process.env.MINS_FORMA_VOZ ?? "GH";
// Variante de la voz (bucle de la fase 4). v1: la original (maxLength 180). v2: maxLength 150 y la voz trata solo del tema decidido.
export const VOZ = process.env.MINS_VOZ ?? "v2";
export const SUFIJO = (FORMA_DEC === "GH" ? "-planB-hibrido" : FORMA_DEC.startsWith("GH-") ? `-${FORMA_DEC}` : `-provisional-${FORMA_DEC}`) + (VOZ === "v1" ? "" : `-voz${VOZ}`);
const SISTEMA_V2 = `\n\nREGLA DEL TEMA (obligatoria): cada texto habla SOLO de su TEMA, con las palabras de su descripción, y no menciona ningún otro tema.
- a_favor: solo interés, ganas o recomendación. No menciones el precio, el dinero, el tiempo, el esfuerzo ni dudas o desconfianza.
- precio: solo que le parece caro o que no le alcanza el dinero. No hables de confianza, garantías ni de qué incluye.
- tiempo: solo que no tiene tiempo o que le pide demasiado. - esfuerzo: solo el cansancio o la energía que le pide.
- desconfianza: solo que no le cree o le parece riesgoso. - no_me_sirve: solo que no le sirve o no le interesa.
Máximo 20 palabras.`;
// v3 (revisión del modelo, punto 6): sin testimonios inventados y sin plantillas repetidas.
const SISTEMA_V3 = `\n\nREGLAS DE VERDAD Y VARIEDAD (obligatorias):
- Ningún Min ha usado, probado ni comprado el producto. NUNCA escribas que ya lo usó, lo probó, le ayudó o le funcionó. Habla de lo que espera, teme o haría (futuro o condicional).
- Cada texto usa el DETALLE PROPIO que trae su ficha y no repite frases, inicios ni estructuras de otro Min de la lista. No empieces con «A mi edad», «Con», «Uy» ni «La neta».
- No inventes cifras: si mencionas dinero, usa solo el precio del mensaje.`;
export const TESTIMONIO = /\b(ya (lo |la )?(us[eé]|prob[eé]|compr[eé]|descargu[eé]|instal[eé])|me (ayud[oó]|sirvi[oó]|funcion[oó])|lo (uso|us[eé]|prob[eé])|la (uso|us[eé]|prob[eé])|lo he (usado|probado)|desde que lo)\b/i;
export const rutaDec = (mid) => `${CORRIDAS}/muestra-100/${P3.mensajes.find((m) => m.id === mid).propuesta}/${mid}/decisiones-${FORMA_DEC}.jsonl`;
export const rutaSalida = (mid, f) => `${CORRIDAS}/muestra-100/${P3.mensajes.find((m) => m.id === mid).propuesta}/${mid}/${f.replace(/\.jsonl$/, `${SUFIJO}.jsonl`)}`;
export const decisiones = (mid) => leerJSONL(rutaDec(mid));
const FRENO = { dinero: "precio", tiempo: "tiempo", energia: "esfuerzo", riesgo: "desconfianza" };
export function contexto(mid, id) {
	const M = mensaje(mid), g = porId[id], f = FEN ? structuredClone(FEN.get(id)) : fenotipo(g), t = tarjeta(g, f, M.prop);
	return { M, g, f, t };
}
export function temaDecidido(reaccion, t) {
	if (reaccion !== "comment_critique") return "a_favor";
	if (Math.max(...Object.values(t.gana)) < F4.gana_minimo) return "no_me_sirve";
	return FRENO[t.freno];
}
const n2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const OCU = { estudia: "estudia", empleo: "tiene empleo", independiente: "trabaja por su cuenta", hogar: "se dedica al hogar", sin_empleo: "no tiene empleo", retiro: "está retirado" };
function detalle(g, id, mid) {
	const ops = [`${OCU[g.ocupacion] ?? g.ocupacion}`, g.a_cargo ? `tiene ${g.a_cargo} persona(s) a su cargo` : "nadie depende de él o ella", `le interesa ${g.intereses[0]}`, `le interesa ${g.intereses.at(-1)}`, `tiene ${g.edad} años`];
	return ops[parseInt(sha256(`${P3.semilla}|detalle|${mid}|${id}`).slice(0, 8), 16) % ops.length];
}
export function fichaCorta(mid, d) {
	const { M, g, f, t } = contexto(mid, d.min_id);
	const tema = temaDecidido(d.reaction, t);
	const cifra = t.freno === "dinero" ? `pide ${M.prop.pide.dineroMXN} MXN y tiene ${f.disponibleMXN} disponibles` : `le cuesta ${t.freno} ${n2(t.cuesta[t.freno])}`;
	return { tema, texto: [`min_id: ${d.min_id}. Edad ${g.edad}, ${g.ocupacion}, ${g.a_cargo} a cargo. Intereses: ${g.intereses.join(", ")}.`,
		`Recursos: tiempo ${n2(f.tiempo)}, dinero ${n2(f.dinero)}, energía ${n2(f.energia)}. Escepticismo ${n2(g.escepticismo)}.`,
		`Gancho: ${t.gancho} (gana ${n2(t.gana[t.gancho])}). Freno: ${t.freno} (${cifra}).`,
		`REACCIÓN DECIDIDA: ${d.reaction}. TEMA: ${tema}${VOZ === "v1" ? "" : ` (${F4.temas[tema]})`}.`].concat(VOZ === "v3" ? [`DETALLE PROPIO: ${detalle(g, d.min_id, mid)}.`] : []).join("\n") };
}
export const hashLote = (mid, id) => sha256(`${P3.semilla}|voz|${mid}|${id}`);
export function lotes(mid) {
	const pub = decisiones(mid).filter((d) => d.estado === "ok" && F4.publican.includes(d.reaction)).sort((a, b) => (hashLote(mid, a.min_id) < hashLote(mid, b.min_id) ? -1 : 1));
	return Array.from({ length: Math.ceil(pub.length / F4.lote) }, (_, i) => pub.slice(i * F4.lote, (i + 1) * F4.lote));
}
function esquemaVoz(ids) {
	return { name: "voces", strict: true, schema: { type: "object", additionalProperties: false, required: ["respuestas"], properties: { respuestas: { type: "array", items: { type: "object", additionalProperties: false, required: ["min_id", "texto"], properties: { min_id: { type: "string", enum: ids }, texto: { type: "string", maxLength: VOZ === "v1" ? 180 : 150 } } } } } } };
}
export function trabajoVoz(mid, grupo, intento = 0) {
	const M = mensaje(mid);
	const fichas = grupo.map((d) => fichaCorta(mid, d).texto);
	const usuario = `${bloqueContexto(M.oferta, M.msg)}\n\nMINS (${grupo.length}):\n---\n${fichas.join("\n---\n")}\n---`;
	const ids = grupo.map((d) => d.min_id);
	const cuerpo = { model: F4.savant.modelo, messages: [{ role: "system", content: F4.sistema_voz + (VOZ === "v1" ? "" : SISTEMA_V2) + (VOZ === "v3" ? SISTEMA_V3 : "") }, { role: "user", content: usuario }], ...F4.savant.params, seed: 236400 + intento, max_tokens: 3000 + 300 * grupo.length, response_format: { type: "json_schema", json_schema: esquemaVoz(ids) } };
	return { tipo: "savant", etapa: "voz", mensaje: mid, ids, intento, cuerpo, huella: sha256(JSON.stringify([F4.protocolo, "voz", FORMA_DEC, ...(VERSION === "0.2" ? [] : [VERSION]), mid, intento, cuerpo])) };
}
export function trabajoTema(mid, id, texto) {
	const preguntas = { tema: { type: "choice", instructions: "¿De qué trata principalmente lo que escribió esta persona?", criteria: F4.temas } };
	const cuerpo = { model: F4.snap.modelo, state: `Publicación de una persona sobre una oferta:\n"${texto}"`, questions: preguntas };
	return { tipo: "snap", etapa: "tema", mensaje: mid, ids: [id], cuerpo, huella: sha256(JSON.stringify([F4.protocolo, "tema", cuerpo])) };
}
export const hashPanel = (id) => sha256(`${P3.semilla}|panel|${id}`);
export function panelIds() {
	const tramo = (e) => (e <= 29 ? 0 : e <= 59 ? 1 : 2);
	const out = [];
	for (const k of [0, 1, 2]) {
		const c = genotipos.filter((g) => tramo(g.edad) === k).sort((a, b) => (hashPanel(a.id) < hashPanel(b.id) ? -1 : 1));
		const vistos = new Set(), elegidos = [];
		for (const g of c) if (elegidos.length < F4.panel.por_tramo && !vistos.has(g.segmento)) { elegidos.push(g); vistos.add(g.segmento); }
		for (const g of c) if (elegidos.length < F4.panel.por_tramo && !elegidos.includes(g)) elegidos.push(g);
		out.push(...elegidos.map((g) => g.id));
	}
	return out;
}
export function trabajoPanel(mid) {
	const M = mensaje(mid), ids = panelIds();
	const dec = Object.fromEntries(decisiones(mid).map((d) => [d.min_id, d]));
	const bloques = ids.map((id) => { const { g, f, t } = contexto(mid, id); const d = dec[id];
		return `${fichaG(g, f, t)}\nDECISIÓN YA TOMADA: reacción ${d.reaction}, intención ${n2(d.intent)}, sentimiento ${d.sentiment}.`; });
	const usuario = `${bloqueContexto(M.oferta, M.msg)}\n\nPANEL (${ids.length} Mins):\n---\n${bloques.join("\n---\n")}\n---`;
	const schema = { name: "panel", strict: true, schema: { type: "object", additionalProperties: false, required: ["respuestas"], properties: { respuestas: { type: "array", items: { type: "object", additionalProperties: false, required: ["min_id", "frase", "encaja", "variable_contradice"], properties: { min_id: { type: "string", enum: ids }, frase: { type: "string" }, encaja: { type: "string", enum: ["si", "no"] }, variable_contradice: { type: "string" } } } } } } };
	const cuerpo = { model: F4.savant.modelo, messages: [{ role: "system", content: F4.sistema_panel }, { role: "user", content: usuario }], ...F4.savant.params, seed: 236500, max_tokens: 12000, response_format: { type: "json_schema", json_schema: schema } };
	return { tipo: "savant", etapa: "panel", mensaje: mid, ids, cuerpo, huella: sha256(JSON.stringify([F4.protocolo, "panel", FORMA_DEC, ...(VERSION === "0.2" ? [] : [VERSION]), mid, cuerpo])) };
}
// Lee una respuesta de voz guardada y valida cada texto (≤ 25 palabras, id pedido, sin duplicados). Nada se repara.
export function vocesDe(t) {
	const r = leerRaw(t.huella);
	if (!r || r.estado_final !== "ok") return Object.fromEntries(t.ids.map((id) => [id, { estado: r?.estado_final ?? "sin_respuesta" }]));
	let o; try { o = JSON.parse(r.texto); } catch { return Object.fromEntries(t.ids.map((id) => [id, { estado: "no_json" }])); }
	const out = {};
	for (const it of o.respuestas ?? []) {
		if (!t.ids.includes(it.min_id) || out[it.min_id]) continue;
		out[it.min_id] = typeof it.texto === "string" && it.texto.trim() && palabras(it.texto) <= F4.palabras_max && !(VOZ === "v3" && TESTIMONIO.test(it.texto)) ? { estado: "ok", texto: it.texto.trim() } : { estado: VOZ === "v3" && typeof it.texto === "string" && TESTIMONIO.test(it.texto) ? "testimonio" : "texto_invalido", texto: it.texto ?? null };
	}
	for (const id of t.ids) out[id] ??= { estado: "faltante" };
	return out;
}
export function temaDe(t) {
	const r = leerRaw(t.huella);
	if (!r || r.estado_final !== "ok") return null;
	const p = r.answers?.tema?.probabilities; if (!p) return null;
	return Object.keys(p).reduce((a, b) => (p[b] > p[a] ? b : a));
}
