// T13 · Llamadas a Snap con caché por huella. Copia parametrizada de mins/scripts/red.mjs → correr(), porque aquel fija
// la carpeta mins/raw, toma las llaves solo por etiqueta y no se puede cancelar ni cortar en un tope. El registro que se
// escribe en <raw>/<huella>.json tiene la misma forma que el de red.mjs, así que las dos cachés se leen igual.
// Llaves: por etiqueta («SubQ 2», «SubQ 3»; nunca «SubQ») con experimento/scripts/api.mjs → llaves(), o una llave en memoria
// (variable de entorno del proceso). Nunca se escriben ni se imprimen.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const FORBIDDEN = "SubQ";
export const ACCOUNTS = ["SubQ 2", "SubQ 3"];
const sha = (s) => createHash("sha256").update(s).digest("hex");

export function readRaw(raw, h) {
	const p = join(raw, `${h}.json`);
	if (!existsSync(p)) return null;
	try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; } // un archivo a medias (proceso matado) cuenta como pendiente
}
export const isDone = (raw, h) => readRaw(raw, h)?.estado_final === "ok";
// Pendiente = sin registro o con fallo de llamada (se reintenta). Una respuesta «invalido» no se vuelve a pedir: queda inválida.
export const isPending = (raw, h) => { const r = readRaw(raw, h); return !r || r.estado_final === "fallo_llamada"; };

function save(raw, h, reg) {
	mkdirSync(join(raw, "_fallidas"), { recursive: true });
	const p = join(raw, `${h}.json`);
	if (existsSync(p)) renameSync(p, join(raw, "_fallidas", `${h}.${Date.now()}.json`));
	const tmp = `${p}.${process.pid}.tmp`;
	writeFileSync(tmp, JSON.stringify(reg) + "\n");
	renameSync(tmp, p);
}

// Decisor de prueba (sin red): respuestas fijas derivadas de la huella. La ficha de intención (P3) con el precio normal y con
// el precio rebajado da la misma respuesta (semilla = el Min), así que el chequeo de precio pasa salvo que se siembre la
// violación: plant = "price" baja la intención de la respuesta a la ficha rebajada (etapa «salud-precio»).
export function fixtureAnswer(t, { plant = null, invalid = 0 } = {}) {
	const base = t.etapa === "10k-P3" || t.etapa === "salud-precio" ? `p3|${t.ids?.[0]}` : t.huella;
	const u = (k) => Number.parseInt(sha(`${base}|${k}`).slice(0, 12), 16) / 2 ** 48;
	if (invalid && u("invalid") < invalid) return null;
	const answers = {};
	for (const [q, spec] of Object.entries(t.cuerpo.questions)) {
		if (spec.type === "choice") {
			const keys = Object.keys(spec.criteria), w = keys.map((k) => 0.05 + u(`${q}|${k}`)), s = w.reduce((a, b) => a + b, 0);
			const probabilities = Object.fromEntries(keys.map((k, i) => [k, w[i] / s]));
			answers[q] = { choice: keys.reduce((a, b) => (probabilities[b] > probabilities[a] ? b : a)), probabilities };
		} else if (spec.type === "noul") answers[q] = { noul: 0.05 + 0.9 * u(q) };
		else if (spec.type === "score") { const p = [0, 1, 2, 3, 4].map((i) => 0.05 + u(`${q}|${i}`)), s = p.reduce((a, b) => a + b, 0); answers[q] = { score: p.reduce((a, b, i) => a + (i * b) / s, 0), probabilities: Object.fromEntries(p.map((x, i) => [String(i), x / s])) }; }
	}
	if (plant === "price" && t.etapa === "salud-precio" && answers.intent) answers.intent.noul = 0.001;
	return answers;
}

// trabajos: [{tipo: "snap", cuerpo, huella, etapa, ids}]. decider: { kind: "accounts", labels } | { kind: "key", key, label } | { kind: "fixture", plant }.
// cap: llamadas máximas en esta ejecución; stop(): true para cancelar; progress(n): avance. Devuelve { hechos, llamadas, malos, sin_hacer, motivo }.
export async function runCalls(trabajos, { raw, decider, url, cap = Infinity, stop = () => false, progress = () => {}, simultaneas = 10, rpm = 250, timeoutS = 120 }) {
	const pend = trabajos.filter((t) => isPending(raw, t.huella));
	const res = { hechos: 0, llamadas: 0, malos: 0, sin_hacer: 0, motivo: "done" };
	if (!pend.length) return res;
	mkdirSync(raw, { recursive: true });
	const cola = pend.slice(0, Math.max(0, cap === Infinity ? pend.length : cap));
	res.sin_hacer = pend.length - cola.length;
	if (decider.kind === "fixture") {
		for (const t of cola) {
			if (stop()) { res.motivo = "cancelled"; break; }
			if (decider.ms) await new Promise((r) => setTimeout(r, decider.ms));
			const answers = fixtureAnswer(t, decider);
			save(raw, t.huella, { huella: t.huella, tipo: "snap", etapa: t.etapa, mensaje: t.mensaje ?? null, ids: t.ids ?? null, cuenta_etiqueta: "fixture", modelo_devuelto: "fixture", cuerpo: t.cuerpo, intentos: [], error: null, usage: null, answers, estado_final: answers ? "ok" : "invalido" });
			res.hechos++; res.llamadas++; if (!answers) res.malos++;
			progress(res);
		}
		res.sin_hacer += cola.length - res.hechos;
		if (res.motivo === "done" && res.sin_hacer) res.motivo = "cap";
		return res;
	}
	const { llaves, Cupo, llamar } = await import("../../experimento/scripts/api.mjs");
	// Pasado el límite de red del concurso, cada llamada se rechaza localmente: no se escribe nada en mins/raw.
	const { pasadoLimite } = await import("../../experimento/scripts/protocolo.mjs");
	if (pasadoLimite())
		throw Error("Network limit reached (experimento/config.json «limite»): no calls were sent and nothing was written to mins/raw. Use Formula or Replay, or raise the limit.");
	let lanes;
	if (decider.kind === "accounts") {
		const labels = decider.labels ?? ACCOUNTS;
		if (labels.includes(FORBIDDEN) || labels.some((l) => !ACCOUNTS.includes(l))) throw Error(`Accounts must be among ${ACCOUNTS.join(", ")}; never «${FORBIDDEN}».`);
		const keys = llaves(labels);
		lanes = labels.map((l) => ({ label: l, key: keys[l] }));
	} else if (decider.kind === "key") {
		if (!decider.key) throw Error("No key for the decider.");
		lanes = [{ label: decider.label ?? "key", key: decider.key }];
	} else throw Error(`Unknown decider ${decider.kind}`);
	let i = 0;
	async function obrero(lane, cupo) {
		for (;;) {
			if (stop()) { res.motivo = "cancelled"; return; }
			const t = cola[i++]; if (!t) return;
			const intentos = await llamar({ url, llave: lane.key, cupo, cuerpoDe: () => t.cuerpo, timeoutS, evaluar: () => ({ reintentar: false }), maxReintentos: 2 });
			res.llamadas += intentos.length;
			const ult = intentos.at(-1), r = ult.respuesta;
			const reg = { huella: t.huella, tipo: "snap", etapa: t.etapa, mensaje: t.mensaje ?? null, ids: t.ids ?? null, cuenta_etiqueta: lane.label, modelo_devuelto: r?.model ?? null, cuerpo: t.cuerpo,
				intentos: intentos.map(({ respuesta, ...x }) => ({ ...x, usage: respuesta?.usage ?? null })), error: ult.error, usage: r?.usage ?? null,
				answers: r?.answers ?? null, estado_final: ult.error ? "fallo_llamada" : r?.answers ? "ok" : "invalido" };
			save(raw, t.huella, reg);
			res.hechos++; if (reg.estado_final !== "ok") res.malos++;
			progress(res);
		}
	}
	const obreros = [];
	for (const lane of lanes) { const cupo = new Cupo(lane.label, simultaneas, rpm); for (let k = 0; k < simultaneas; k++) obreros.push(obrero(lane, cupo)); }
	await Promise.all(obreros);
	res.sin_hacer += Math.max(0, cola.length - i);
	if (res.motivo === "done" && res.sin_hacer) res.motivo = "cap";
	return res;
}