// Cliente único de la API de SubQ (Savant por /v1/chat/completions y Snap por /v1/systemone).
// Llaves: en memoria desde `opencode auth export subq`, por etiqueta exacta; se rechaza «SubQ». Nunca se imprimen ni se escriben.
import { execFileSync } from "node:child_process";
import { protocolo, pasadoLimite } from "./protocolo.mjs";

const PROHIBIDA = protocolo.fijos.cuentas.prohibida;
export function llaves(etiquetas) {
	if (etiquetas.includes(PROHIBIDA)) throw Error(`La cuenta «${PROHIBIDA}» está prohibida`);
	let raw;
	try {
		raw = execFileSync("opencode.exe", ["auth", "export", "subq"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
	} catch (e) {
		// Sin llave disponible: decirlo claro. Replay y Fórmula no la necesitan; Quick y Full sí.
		throw Error("No model key: add it in /start step 4 (Connect your model), or set an environment variable and pass --key-env with its name (for example --key-env SUBQ_API_KEY), then run again. Without a key use Replay or Formula only." + (e?.code === "ENOENT" ? "" : ` (${e.message.split("\n")[0]})`));
	}
	const todas = JSON.parse(raw);
	const out = {};
	for (const et of etiquetas) {
		const e = todas.filter((x) => x && x.label === et);
		if (e.length !== 1 || e[0].label === PROHIBIDA || typeof e[0].value?.key !== "string" || e[0].value.key.length < 20)
			throw Error(`No se pudo identificar con seguridad una única cuenta «${et}»; se detiene sin llamar.`);
		out[et] = e[0].value.key;
	}
	const valores = Object.values(out);
	if (new Set(valores).size !== valores.length) throw Error("Dos etiquetas devuelven la misma llave; se detiene.");
	return out;
}

// Límite por cuenta y modelo: N simultáneas y 250 solicitudes por minuto.
export class Cupo {
	constructor(etiqueta, simultaneas, rpm) { this.etiqueta = etiqueta; this.simultaneas = simultaneas; this.rpm = rpm; this.t = []; }
	async turno() {
		for (;;) {
			const ahora = Date.now();
			this.t = this.t.filter((x) => ahora - x < 60_000);
			if (this.t.length < this.rpm) { this.t.push(ahora); return; }
			await new Promise((r) => setTimeout(r, 60_000 - (ahora - this.t[0]) + 25));
		}
	}
}

const espera = (i) => new Promise((r) => setTimeout(r, 1000 * 2 ** i + Math.random() * 500));
const RETRY_HTTP = (s) => s === 429 || s >= 500;
const NO_RETRY_HTTP = new Set([400, 401, 402, 403, 413, 422]);

// cuerpoDe(intento) -> objeto JSON; evaluar(respuesta) -> { reintentar, motivo }
export async function llamar({ url, llave, cupo, cuerpoDe, timeoutS, evaluar, maxReintentos }) {
	const intentos = [];
	for (let i = 0; i <= maxReintentos; i++) {
		if (pasadoLimite()) { intentos.push({ n: i, error: "limite_alcanzado" }); break; }
		await cupo.turno();
		const cuerpo = cuerpoDe(i);
		const inicio = new Date();
		const t0 = performance.now();
		let status = 0, json = null, error = null;
		try {
			const ctl = new AbortController();
			const timer = setTimeout(() => ctl.abort(), timeoutS * 1000);
			try {
				const r = await fetch(url, { method: "POST", redirect: "error", signal: ctl.signal, headers: { Authorization: `Bearer ${llave}`, "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
				status = r.status;
				const txt = await r.text();
				try { json = JSON.parse(txt); } catch { json = null; }
				if (status !== 200) error = `http_${status}: ${JSON.stringify(json?.detail ?? json?.error ?? txt.slice(0, 200)).slice(0, 400)}`;
				else if (!json) error = "respuesta_no_json";
			} finally { clearTimeout(timer); }
		} catch (e) { error = e?.name === "AbortError" ? "timeout" : "error_transporte"; }
		const intento = { n: i, inicio_iso: inicio.toISOString(), segundos: Math.round(performance.now() - t0) / 1000, http_status: status, cuenta: cupo.etiqueta, seed: cuerpo.seed ?? null, error, respuesta: json };
		intentos.push(intento);
		if (error) {
			const reintentable = error === "timeout" || error === "error_transporte" || error === "respuesta_no_json" || RETRY_HTTP(status);
			if (!reintentable || NO_RETRY_HTTP.has(status) || i === maxReintentos) break;
			await espera(i);
			continue;
		}
		const ev = evaluar(json);
		intento.validacion = ev.motivo ?? null;
		if (!ev.reintentar || i === maxReintentos) break;
		await espera(i);
	}
	return intentos;
}