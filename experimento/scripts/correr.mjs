// Ejecutor único de llamadas del protocolo 235-v2 (API directa de SubQ; nunca opencode run).
// Uso: node experimento/scripts/correr.mjs <etapa> [--seco]
//   etapa = ensayo | red      (red = A, B, C, D-decisión, E y, después, D-razón, en una sola cola mezclada)
// Caché: experimento/raw/<huella>.json. Una llamada con la misma huella no se repite. Las corridas tienen huellas distintas.
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { protocolo, config, sha, shaProtocolo, pasadoLimite, SISTEMA_SIMULADOR, SISTEMA_REDACTOR,
	usuarioABC, usuarioRazon, estadoE, estadoDecisionD, ordenB, gruposC, adaptarSnap } from "./protocolo.mjs";
import { llaves, Cupo, llamar } from "./api.mjs";
import { validar, validarRazon, REINTENTAR } from "./validar.mjs";

const base = join(dirname(fileURLToPath(import.meta.url)), "..");
const RAW = join(base, "raw");
const muestra = JSON.parse(readFileSync(join(base, "muestra.json"), "utf8"));
const { campana, mensajes } = JSON.parse(readFileSync(join(base, "mensajes.json"), "utf8"));
const fen = JSON.parse(readFileSync(join(base, "fenotipos.json"), "utf8"));
const mins = muestra.mins;
const porId = Object.fromEntries(mins.map((m) => [m.min_id, m]));
const ids = mins.map((m) => m.min_id);
const M = protocolo.modelos;
const MAXR = protocolo.fijos.reintentos.max;
const RPM = protocolo.fijos.cuentas.limite_por_cuenta.solicitudes_por_minuto;
const PREG = protocolo.preguntas_snap.decision_v1;
const URL_SAVANT = "https://api.subq.ai/v1/chat/completions";
const URL_SNAP = "https://api.subq.ai/v1/systemone";
const flags = JSON.parse(existsSync(join(base, "ensayo.json")) ? readFileSync(join(base, "ensayo.json"), "utf8") : "{}");
const usarSchema = flags.response_format !== false;

function esquemaSimulador(lista) {
	const s = structuredClone(protocolo.esquemas_salida.savant_simulador);
	s.schema.properties.respuestas.items.properties.min_id.enum = lista;
	return s;
}
function esquemaRedactor(id) {
	const s = structuredClone(protocolo.esquemas_salida.savant_redactor);
	s.schema.properties.min_id.enum = [id];
	return s;
}
const timeoutSavant = (n) => M.savant.timeout_s[n === 1 ? "n1" : n <= 10 ? "n10" : "n100"];

// ---------- trabajos ----------
function trabajosSavant(cond, msg, corrida, lista, llamada) {
	const sistema = SISTEMA_SIMULADOR;
	const usuario = usuarioABC(campana, msg, lista.map((i) => porId[i]));
	const params = { temperature: 1, reasoning_effort: "low", max_tokens: 3000 + 500 * lista.length, response_format: usarSchema ? "json_schema" : "ninguno" };
	const huella = sha(JSON.stringify([shaProtocolo, cond, msg.id, corrida, llamada, sha(sistema), sha(usuario), params]));
	return { tipo: "savant", etapa: "decision", cond, mensaje: msg.id, corrida, llamada, ids: lista, sistema, usuario, params, huella,
		esquema: esquemaSimulador(lista) };
}
function trabajoSnap(cond, msg, corrida, id) {
	const state = cond === "E" ? estadoE(campana, msg, porId[id]) : estadoDecisionD(campana, msg, fen.corridas[corrida]?.[id]?.propensiones ?? fen.corridas[1][id].propensiones);
	const cuerpo = { model: M.snap.id, state, questions: PREG };
	const huella = sha(JSON.stringify([shaProtocolo, cond, msg.id, corrida, id, sha(JSON.stringify(cuerpo))]));
	return { tipo: "snap", etapa: "decision", cond, mensaje: msg.id, corrida, llamada: id, ids: [id], cuerpo, huella };
}
function trabajoRazon(msg, corrida, id, reaction, huellaDecision) {
	const sistema = SISTEMA_REDACTOR;
	const usuario = usuarioRazon(campana, msg, porId[id], reaction);
	const params = { temperature: 1, reasoning_effort: "low", max_tokens: 3000 + 500, response_format: usarSchema ? "json_schema" : "ninguno" };
	const huella = sha(JSON.stringify([shaProtocolo, "D", "razon", msg.id, corrida, id, sha(sistema), sha(usuario), params]));
	return { tipo: "savant", etapa: "razon", cond: "D", mensaje: msg.id, corrida, llamada: id, ids: [id], sistema, usuario, params, huella,
		esquema: esquemaRedactor(id), huella_decision: huellaDecision };
}
export function trabajosDecision() {
	const out = [];
	for (const msg of mensajes) {
		for (const corrida of protocolo.fijos.corridas) {
			for (const id of ids) out.push(trabajosSavant("A", msg, corrida, [id], id));
			for (const id of ids) out.push(trabajoSnap("D", msg, corrida, id));
			for (const id of ids) out.push(trabajoSnap("E", msg, corrida, id));
		}
		for (const corrida of [...protocolo.fijos.corridas, protocolo.fijos.corrida_control_orden.corrida]) {
			out.push(trabajosSavant("B", msg, corrida, ordenB(ids, corrida, msg.id), "todos"));
			gruposC(ids, corrida, msg.id).forEach((g, k) => out.push(trabajosSavant("C", msg, corrida, g, `g${String(k + 1).padStart(2, "0")}`)));
		}
	}
	return out;
}
export const ruta = (h) => join(RAW, `${h}.json`);
export const leerRaw = (h) => (existsSync(ruta(h)) ? JSON.parse(readFileSync(ruta(h), "utf8")) : null);
const hecho = (t) => { const r = leerRaw(t.huella); return r && r.estado_final !== "fallo_llamada"; };

// ---------- ejecución de un trabajo ----------
async function ejecutar(t, cupo, llave) {
	let intentos, resultado;
	if (t.tipo === "savant") {
		const cuerpoDe = (i) => ({
			model: M.savant.id,
			messages: [{ role: "system", content: t.sistema }, { role: "user", content: t.usuario }],
			temperature: t.params.temperature, reasoning_effort: t.params.reasoning_effort,
			seed: 235000 + 100 * t.corrida + i, max_tokens: t.params.max_tokens,
			...(usarSchema ? { response_format: { type: "json_schema", json_schema: t.esquema } } : {}),
		});
		const evaluar = (j) => {
			const ch = j?.choices?.[0];
			const texto = ch?.message?.content ?? "";
			const v = t.etapa === "razon" ? validarRazon(texto, t.ids[0], ch?.finish_reason) : validar(texto, t.ids, ch?.finish_reason);
			const motivo = t.etapa === "razon" ? (v.ok ? null : v.motivo) : v.motivo;
			return { reintentar: REINTENTAR.has(motivo), motivo };
		};
		intentos = await llamar({ url: URL_SAVANT, llave, cupo, cuerpoDe, timeoutS: timeoutSavant(t.ids.length), evaluar, maxReintentos: MAXR });
		const ult = intentos.at(-1), j = ult.respuesta, ch = j?.choices?.[0];
		const texto = ch?.message?.content ?? null;
		if (ult.error) resultado = { estado_final: "fallo_llamada", error: ult.error };
		else if (t.etapa === "razon") {
			const v = validarRazon(texto, t.ids[0], ch?.finish_reason);
			resultado = { estado_final: v.ok ? "ok" : (REINTENTAR.has(v.motivo) ? "fallo_llamada" : "invalido"), motivo: v.ok ? null : v.motivo, reason: v.ok ? v.reason : null };
		} else {
			const v = validar(texto, t.ids, ch?.finish_reason);
			resultado = { estado_final: v.llamada_valida ? "ok" : "fallo_llamada", motivo: v.motivo, items: v.items, faltantes: v.faltantes, invalidos: v.invalidos, extras: v.extras, duplicados: v.duplicados };
		}
		Object.assign(resultado, { texto, finish_reason: ch?.finish_reason ?? null, modelo_devuelto: j?.model ?? null, id_respuesta: j?.id ?? null, system_fingerprint: j?.system_fingerprint ?? null, usage_final: j?.usage ?? null });
	} else {
		intentos = await llamar({ url: URL_SNAP, llave, cupo, cuerpoDe: () => t.cuerpo, timeoutS: M.snap.timeout_s, evaluar: () => ({ reintentar: false }), maxReintentos: MAXR });
		const ult = intentos.at(-1);
		if (ult.error) resultado = { estado_final: "fallo_llamada", error: ult.error };
		else {
			const a = adaptarSnap(ult.respuesta?.answers, t.cond, t.mensaje, t.corrida, t.ids[0]);
			resultado = { estado_final: a.ok ? "ok" : "invalido", answers: ult.respuesta?.answers ?? null, decision: a.ok ? a : null, modelo_devuelto: ult.respuesta?.model ?? null, usage_final: ult.respuesta?.usage ?? null };
		}
	}
	const usageSuma = {};
	for (const it of intentos) for (const [k, v] of Object.entries(it.respuesta?.usage ?? {})) if (typeof v === "number") usageSuma[k] = (usageSuma[k] ?? 0) + v;
	for (const it of intentos) {
		const u = it.respuesta?.usage;
		const det = u?.completion_tokens_details?.reasoning_tokens, cach = u?.prompt_tokens_details?.cached_tokens;
		if (typeof det === "number") usageSuma.reasoning_tokens = (usageSuma.reasoning_tokens ?? 0) + det;
		if (typeof cach === "number") usageSuma.cached_tokens = (usageSuma.cached_tokens ?? 0) + cach;
	}
	const registro = {
		protocolo: protocolo.protocolo, llamada_id: t.huella, condicion: t.cond, etapa: t.etapa, mensaje: t.mensaje, corrida: t.corrida, llamada: t.llamada, ids: t.ids,
		modelo_pedido: t.tipo === "savant" ? M.savant.id : M.snap.id, cuenta_etiqueta: cupo.etiqueta,
		sha256_sistema: t.sistema ? sha(t.sistema) : null, sha256_usuario: t.usuario ? sha(t.usuario) : null, sha256_estado_snap: t.cuerpo ? sha(JSON.stringify(t.cuerpo)) : null,
		params: t.params ?? null, response_format: t.tipo === "savant" ? usarSchema : null, huella_decision: t.huella_decision ?? null,
		intentos: intentos.map(({ respuesta, ...x }) => ({ ...x, finish_reason: respuesta?.choices?.[0]?.finish_reason ?? null, usage: respuesta?.usage ?? null })),
		reintentos: intentos.length - 1, usage_suma_intentos: usageSuma, ...resultado,
	};
	if (existsSync(ruta(t.huella))) renameSync(ruta(t.huella), join(RAW, "_fallidas", `${t.huella}.${Date.now()}.json`));
	writeFileSync(ruta(t.huella), JSON.stringify(registro, null, 1) + "\n");
	return registro;
}

// ---------- cola con cupos por cuenta ----------
async function correrCola(trabajos, cupos, claves, etiquetaLog) {
	const cola = [...trabajos].sort((a, b) => (sha(`235|cola|${a.huella}`) < sha(`235|cola|${b.huella}`) ? -1 : 1));
	let hechos = 0;
	const total = cola.length;
	const pend = [];
	const pool = (tipo) => cupos.filter((c) => c.tipo === tipo);
	async function obrero(cupo) {
		for (;;) {
			if (pasadoLimite()) return;
			const k = cola.findIndex((t) => t.tipo === cupo.tipo);
			if (k < 0) return;
			const [t] = cola.splice(k, 1);
			try {
				const r = await ejecutar(t, cupo.cupo, claves[cupo.cupo.etiqueta]);
				hechos++;
				if (hechos % 25 === 0 || r.estado_final !== "ok") console.log(`${etiquetaLog} ${hechos}/${total} ${t.cond}${t.etapa === "razon" ? "-razon" : ""} ${t.mensaje} r${t.corrida} ${t.llamada} ${r.estado_final} [${cupo.cupo.etiqueta}] ${r.motivo ?? r.error ?? ""}`);
			} catch (e) { hechos++; console.log(`${etiquetaLog} error interno ${t.huella.slice(0, 8)} ${e.message}`); }
		}
	}
	for (const c of cupos) for (let i = 0; i < c.simultaneas; i++) pend.push(obrero(c));
	await Promise.all(pend);
	return { hechos, total, sin_hacer: cola.length };
}

function armarCupos() {
	const cs = protocolo.fijos.cuentas;
	const out = [];
	for (const c of cs.savant) out.push({ tipo: "savant", simultaneas: Math.min(c.simultaneas, cs.limite_por_cuenta.simultaneas), cupo: new Cupo(c.etiqueta, c.simultaneas, RPM) });
	for (const c of cs.snap) out.push({ tipo: "snap", simultaneas: Math.min(c.simultaneas, cs.limite_por_cuenta.simultaneas), cupo: new Cupo(c.etiqueta, c.simultaneas, RPM) });
	return out;
}

function razonesPendientes() {
	const out = [];
	for (const t of trabajosDecision().filter((x) => x.cond === "D")) {
		const r = leerRaw(t.huella);
		if (r?.estado_final !== "ok") continue;
		const rz = trabajoRazon(mensajes.find((m) => m.id === t.mensaje), t.corrida, t.ids[0], r.decision.reaction, t.huella);
		if (!hecho(rz)) out.push(rz);
	}
	return out;
}

if (import.meta.main) {
	const etapa = process.argv[2];
	const seco = process.argv.includes("--seco");
	mkdirSync(join(RAW, "_fallidas"), { recursive: true });
	if (etapa === "ensayo") {
		// 1 A, 1 C, 1 razón de D; con json_schema y semilla. Se comprueba enum y seed (misma semilla dos veces).
		const msg = mensajes[0];
		const tA = trabajosSavant("A", msg, 1, [ids[0]], ids[0]);
		const tC = trabajosSavant("C", msg, 1, gruposC(ids, 1, msg.id)[0], "g01");
		const tD = trabajoRazon(msg, 1, ids[0], "read_silent", null);
		if (seco) { console.log("ensayo: 3 llamadas + 1 repetición de semilla"); process.exit(0); }
		const claves = llaves(["SubQ 3"]);
		const cupo = new Cupo("SubQ 3", 1, RPM);
		const informe = { fecha: new Date().toISOString(), pruebas: [] };
		const probar = async (t, nombre) => {
			const cuerpo = { model: M.savant.id, messages: [{ role: "system", content: t.sistema }, { role: "user", content: t.usuario }], temperature: 1, reasoning_effort: "low", seed: 235000 + 100 * 1 + 0, max_tokens: t.params.max_tokens, response_format: { type: "json_schema", json_schema: t.esquema } };
			const it = await llamar({ url: URL_SAVANT, llave: claves["SubQ 3"], cupo, cuerpoDe: () => cuerpo, timeoutS: timeoutSavant(t.ids.length), evaluar: () => ({ reintentar: false }), maxReintentos: 0 });
			const x = it[0];
			const txt = x.respuesta?.choices?.[0]?.message?.content ?? null;
			const v = t.etapa === "razon" ? validarRazon(txt, t.ids[0], x.respuesta?.choices?.[0]?.finish_reason) : validar(txt, t.ids, x.respuesta?.choices?.[0]?.finish_reason);
			informe.pruebas.push({ nombre, http_status: x.http_status, error: x.error, segundos: x.segundos, finish_reason: x.respuesta?.choices?.[0]?.finish_reason ?? null, modelo_devuelto: x.respuesta?.model ?? null, system_fingerprint: x.respuesta?.system_fingerprint ?? null, usage: x.respuesta?.usage ?? null, validacion: v, texto: txt });
			return txt;
		};
		await probar(tA, "A_json_schema_enum");
		await probar(tC, "C_json_schema_enum");
		await probar(tD, "D_razon_json_schema_enum");
		// enum estricto: pedir a un Min con un id fuera del enum no es posible en la salida; se comprueba que todos los ids devueltos estén en el enum.
		const s1 = await probar(tA, "A_misma_semilla_repeticion_1");
		const s2 = await probar(tA, "A_misma_semilla_repeticion_2");
		const okHttp = informe.pruebas.slice(0, 3).every((p) => p.http_status === 200);
		const okEnum = informe.pruebas.slice(0, 3).every((p) => p.validacion && (p.validacion.llamada_valida || p.validacion.ok) && !(p.validacion.extras?.length));
		informe.json_schema_enum = { aceptado: okHttp, salida_respeta_enum: okEnum };
		let mismaDecision = null;
		try { const a = JSON.parse(s1).respuestas[0], b = JSON.parse(s2).respuestas[0]; mismaDecision = a.reaction === b.reaction && a.would_share === b.would_share && a.sentiment === b.sentiment && a.intent === b.intent; } catch {}
		informe.seed = { mismo_texto_con_misma_semilla: s1 !== null && s1 === s2, misma_decision_con_misma_semilla: mismaDecision, nota: "Dos llamadas idénticas con seed = 235100 y temperature 1. Si el texto difiere, la semilla no fija la salida." };
		informe.pasa = okHttp && okEnum && informe.seed.mismo_texto_con_misma_semilla;
		informe.response_format = okHttp;
		writeFileSync(join(base, "ensayo.json"), JSON.stringify(informe, null, 1) + "\n");
		console.log(JSON.stringify({ json_schema_enum: informe.json_schema_enum, seed: informe.seed.mismo_texto_con_misma_semilla, pasa: informe.pasa }));
		process.exit(informe.pasa ? 0 : 3);
	}
	if (etapa === "red") {
		if (!flags.pasa) { console.log("El ensayo no ha pasado (ensayo.json); no se corre la red."); process.exit(3); }
		const dec = trabajosDecision().filter((t) => !hecho(t));
		const porCond = {};
		for (const t of dec) porCond[t.cond] = (porCond[t.cond] ?? 0) + 1;
		console.log(`decisiones pendientes: ${dec.length}`, JSON.stringify(porCond), `razones pendientes ahora: ${razonesPendientes().length}`);
		if (seco) process.exit(0);
		const etiquetas = [...new Set([...protocolo.fijos.cuentas.savant, ...protocolo.fijos.cuentas.snap].map((c) => c.etiqueta))];
		const claves = llaves(etiquetas);
		const cupos = armarCupos();
		// Las razones de D dependen de su decisión; se encolan en una segunda vuelta con las decisiones que ya estén listas.
		const r1 = await correrCola(dec, cupos, claves, "dec");
		const rz = razonesPendientes();
		console.log(`razones a correr: ${rz.length}`);
		const r2 = await correrCola(rz, cupos, claves, "raz");
		console.log("red terminada", JSON.stringify({ r1, r2, limite: pasadoLimite() }));
		const falt = trabajosDecision().filter((t) => !hecho(t)).length + razonesPendientes().length;
		process.exit(falt === 0 ? 0 : 4);
	}
	console.log("uso: node experimento/scripts/correr.mjs ensayo|red [--seco]");
}