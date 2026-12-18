// Lectura única del protocolo 235-v2 y de config.json. Ningún script lleva valores sueltos.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const raiz = new URL("../", import.meta.url);
export const textoProtocolo = readFileSync(new URL("protocolo.json", raiz), "utf8");
export const protocolo = JSON.parse(textoProtocolo);
export const config = JSON.parse(readFileSync(new URL("config.json", raiz), "utf8"));
export const sha = (s) => createHash("sha256").update(s).digest("hex");
export const shaProtocolo = sha(textoProtocolo);
export const LIMITE = Date.parse(config.limite ?? protocolo.limite_red);
if (!Number.isFinite(LIMITE)) throw Error("Límite de red inválido en config.json/protocolo.json");
export const pasadoLimite = () => Date.now() >= LIMITE;
export const REACTIONS = ["share", "comment_support", "comment_critique", "ignore", "read_silent"];
export const P = protocolo.prompts;
export const SISTEMA_SIMULADOR = P.sistema_simulador;
export const SISTEMA_REDACTOR = P.sistema_redactor;

export function bloqueContexto(c, m) {
	return `OFERTA: ${c.nombre}. ${c.brief} Precio: ${c.precioMXN} MXN. Llamado a la acción: «${c.cta}».\n\nMENSAJE QUE VE CADA MIN EN SU RED (${m.tipo}; autor: ${m.autor}):\n"${m.texto}"`;
}
export function bloqueFichas(fichas) {
	const n = fichas.length;
	return `FICHAS (${n} ${n === 1 ? "Min" : "Mins"}):\n---\n${fichas.map((f) => f.ficha).join("\n---\n")}\n---`;
}
export function bloqueFenotipo(p) {
	return `FENOTIPO DEL MIN (probabilidades 0-1, sin la ficha):\ncompartir ${String(p.compartir)}, confiar ${String(p.confiar)}, criticar ${String(p.criticar)}, ignorar ${String(p.ignorar)}, leer sin responder ${String(p.leer_sin_responder)}.`;
}
export const usuarioABC = (c, m, fichas) => `${bloqueContexto(c, m)}\n\n${bloqueFichas(fichas)}`;
export const usuarioRazon = (c, m, f, reaction) => `${bloqueContexto(c, m)}\n\n${bloqueFichas([f])}\n\nREACCIÓN YA DECIDIDA: ${reaction}`;
export const estadoE = (c, m, f) => `${bloqueContexto(c, m)}\n\n${bloqueFichas([f])}`;
export const estadoDecisionD = (c, m, fen) => `${bloqueContexto(c, m)}\n\n${bloqueFenotipo(fen)}`;
export const estadoFenotipo = (f) => `Ficha privada de una persona sintética (Min):\n${f.ficha}`;

export function mezclar(ids, semilla) {
	return [...ids].sort((a, b) => (sha(`${semilla}:${a}`) < sha(`${semilla}:${b}`) ? -1 : 1));
}
// corrida 3 repite el orden (B) o los grupos (C) de la corrida 1.
export function ordenB(ids, corrida, mensaje) {
	return mezclar(ids, `B${corrida === 3 ? 1 : corrida}:${mensaje}`);
}
export function gruposC(ids, corrida, mensaje) {
	const t = protocolo.condiciones.C.mins_por_llamada;
	const o = mezclar(ids, `C${corrida === 3 ? 1 : corrida}:${mensaje}`);
	return Array.from({ length: Math.ceil(o.length / t) }, (_, i) => o.slice(i * t, i * t + t));
}

// Muestreo de Snap (adaptador snap_decision).
export const u = (campo, cond, mensaje, corrida, min) =>
	Number.parseInt(sha(`235|${campo}|${cond}|${mensaje}|${corrida}|${min}`).slice(0, 13), 16) / 2 ** 52;
export function muestra(probs, orden, x) {
	const tot = orden.reduce((n, k) => n + (probs[k] ?? 0), 0);
	let r = x * tot;
	for (const k of orden) { r -= probs[k] ?? 0; if (r < 0) return k; }
	return orden.at(-1);
}
export function adaptarSnap(answers, cond, mensaje, corrida, min) {
	const pr = answers?.reaction?.probabilities;
	const ps = answers?.sentiment?.probabilities;
	const pw = answers?.would_share?.noul;
	const ok = pr && REACTIONS.every((k) => typeof pr[k] === "number") && ps && ["0", "1", "2", "3", "4"].every((k) => typeof ps[k] === "number")
		&& typeof pw === "number" && typeof answers?.intent?.noul === "number" && typeof answers?.sentiment?.score === "number";
	if (!ok) return { ok: false };
	const us = { reaction: u("reaction", cond, mensaje, corrida, min), would_share: u("would_share", cond, mensaje, corrida, min), sentiment: u("sentiment", cond, mensaje, corrida, min) };
	const pSent = Object.fromEntries(["0", "1", "2", "3", "4"].map((k) => [String(Number(k) - 2), ps[k]]));
	return {
		ok: true,
		reaction: muestra(pr, REACTIONS, us.reaction),
		p_reaction: Object.fromEntries(REACTIONS.map((k) => [k, pr[k]])),
		reaction_moda: REACTIONS.reduce((a, b) => (pr[b] > pr[a] ? b : a)),
		p_would_share: pw,
		would_share: us.would_share < pw,
		p_sentiment: pSent,
		sentiment: Number(muestra(pSent, ["-2", "-1", "0", "1", "2"], us.sentiment)),
		sentiment_esperado: answers.sentiment.score - 2,
		intent: answers.intent.noul,
		u_muestreo: us,
	};
}