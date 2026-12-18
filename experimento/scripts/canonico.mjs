// Adaptadores por modelo (protocolo.json → adaptadores): convierte raw/ en registros.jsonl y llamadas.jsonl.
// Sin red y determinista. Un campo que el modelo no produce va como null; nada se imputa.
// Uso: node experimento/scripts/canonico.mjs
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { protocolo, sha, shaProtocolo } from "./protocolo.mjs";
import { trabajosDecision, leerRaw } from "./correr.mjs";

const base = join(dirname(fileURLToPath(import.meta.url)), "..");
const muestra = JSON.parse(readFileSync(join(base, "muestra.json"), "utf8"));
const { mensajes } = JSON.parse(readFileSync(join(base, "mensajes.json"), "utf8"));
const fen = JSON.parse(readFileSync(join(base, "fenotipos.json"), "utf8"));
const seg = Object.fromEntries(muestra.mins.map((m) => [m.min_id, m.segment]));
const registros = [], llamadas = [];
// Razones de D indexadas por la huella de su decisión.
const RAZONES = new Map();
for (const f of readdirSync(join(base, "raw"))) {
	if (!f.endsWith(".json")) continue;
	const r = JSON.parse(readFileSync(join(base, "raw", f), "utf8"));
	if (r.etapa === "razon") RAZONES.set(r.huella_decision, r);
}
const findRazon = (t) => RAZONES.get(t.huella) ?? null;
const NULOS = { p_reaction: null, reaction_moda: null, p_would_share: null, p_sentiment: null, sentiment_esperado: null, u_muestreo: null };

function filaLlamada(r, etapa) {
	const it = r.intentos ?? [];
	const uf = r.usage_final ?? {};
	return {
		llamada_id: r.llamada_id, condicion: r.condicion, etapa, mensaje: r.mensaje, corrida: r.corrida, ids: r.ids,
		modelo_pedido: r.modelo_pedido, modelo_devuelto: r.modelo_devuelto ?? null, cuenta_etiqueta: r.cuenta_etiqueta,
		seed: it.at(-1)?.seed ?? null, sha256_sistema: r.sha256_sistema, sha256_usuario: r.sha256_usuario ?? r.sha256_estado_snap,
		response_format: r.response_format, system_fingerprint: r.system_fingerprint ?? null, finish_reason: r.finish_reason ?? null,
		intentos: it.map((x) => ({ n: x.n, inicio_iso: x.inicio_iso, segundos: x.segundos, http_status: x.http_status, finish_reason: x.finish_reason, error: x.error ?? x.validacion ?? null })),
		usage_final: {
			prompt_tokens: uf.prompt_tokens ?? null, cached_tokens: uf.prompt_tokens_details?.cached_tokens ?? null,
			completion_tokens: uf.completion_tokens ?? null, reasoning_tokens: uf.completion_tokens_details?.reasoning_tokens ?? null,
			snap_input_tokens: uf.input_tokens ?? null,
		},
		usage_suma_intentos: r.usage_suma_intentos ?? {},
		segundos_suma: it.reduce((n, x) => n + (x.segundos ?? 0), 0),
		estado_final: r.estado_final,
	};
}

// Fenotipos (ya hechos): una fila de llamada por Min y corrida.
for (const rep of ["1", "2"]) for (const [id, v] of Object.entries(fen.corridas[rep])) {
	llamadas.push({ llamada_id: v.sha256_cuerpo ? sha(`fen|${rep}|${v.sha256_cuerpo}`) : null, condicion: "D", etapa: "fenotipo", mensaje: null, corrida: Number(rep), ids: [id],
		modelo_pedido: fen.modelo, modelo_devuelto: null, cuenta_etiqueta: "SubQ 2", seed: null, sha256_sistema: null, sha256_usuario: v.sha256_cuerpo ?? null,
		intentos: (v.intentos ?? []).map((x) => ({ n: x.intento - 1, segundos: x.segundos, http_status: x.status, error: x.error })),
		usage_final: { snap_input_tokens: v.usage?.input_tokens ?? null }, usage_suma_intentos: { input_tokens: v.usage?.input_tokens ?? 0 },
		segundos_suma: (v.intentos ?? []).reduce((n, x) => n + x.segundos, 0), estado_final: v.ok ? "ok" : "fallo_llamada" });
}

const faltan = [];
for (const t of trabajosDecision()) {
	const r = leerRaw(t.huella);
	if (!r) { faltan.push(t.huella); continue; }
	llamadas.push(filaLlamada(r, "decision"));
	const n = t.ids.length;
	if (t.tipo === "savant") {
		const items = Object.fromEntries((r.items ?? []).map((o) => [o.min_id, o]));
		const inval = new Map((r.invalidos ?? []).filter((x) => x.min_id).map((x) => [x.min_id, x.error]));
		t.ids.forEach((id, pos) => {
			const o = items[id];
			const estado = r.estado_final !== "ok" ? "fallo_llamada" : o ? "ok" : inval.has(id) ? "invalido" : "faltante";
			registros.push({
				protocolo: protocolo.protocolo, condicion: t.cond, mensaje: t.mensaje, corrida: t.corrida, min_id: id, segmento: seg[id],
				llamada_id: t.huella, llamada_texto_id: null, posicion: n > 1 ? pos : null, n_en_llamada: n,
				estado_decision: estado, error_decision: estado === "ok" ? null : estado === "fallo_llamada" ? (r.motivo ?? r.error ?? null) : estado === "invalido" ? inval.get(id) : "faltante",
				estado_texto: o ? "ok" : "no_aplica",
				reaction: o?.reaction ?? null, reaction_origen: o ? "generada" : null, would_share: o?.would_share ?? null, sentiment: o?.sentiment ?? null,
				intent: o?.intent ?? null, reason: o?.reason ?? null, ...NULOS,
			});
		});
	} else {
		const id = t.ids[0];
		const d = r.decision;
		let texto = { estado_texto: t.cond === "E" ? "no_aplica" : null, reason: null, llamada_texto_id: null };
		if (t.cond === "D") {
			const rz = d ? findRazon(t) : null;
			if (rz) llamadas.push(filaLlamada(rz, "razon"));
			texto = { llamada_texto_id: rz?.llamada_id ?? null, reason: rz?.estado_final === "ok" ? rz.reason : null,
				estado_texto: !d ? "no_aplica" : !rz ? "fallo_llamada" : rz.estado_final === "ok" ? "ok" : rz.estado_final === "invalido" ? "invalido" : "fallo_llamada" };
		}
		registros.push({
			protocolo: protocolo.protocolo, condicion: t.cond, mensaje: t.mensaje, corrida: t.corrida, min_id: id, segmento: seg[id],
			llamada_id: t.huella, posicion: null, n_en_llamada: 1,
			estado_decision: r.estado_final === "ok" ? "ok" : r.estado_final === "invalido" ? "invalido" : "fallo_llamada",
			error_decision: r.estado_final === "ok" ? null : (r.error ?? "respuesta_snap_incompleta"),
			reaction: d?.reaction ?? null, reaction_origen: d ? "muestreada" : null, p_reaction: d?.p_reaction ?? null, reaction_moda: d?.reaction_moda ?? null,
			would_share: d?.would_share ?? null, p_would_share: d?.p_would_share ?? null, sentiment: d?.sentiment ?? null, p_sentiment: d?.p_sentiment ?? null,
			sentiment_esperado: d?.sentiment_esperado ?? null, intent: d?.intent ?? null, u_muestreo: d?.u_muestreo ?? null, ...texto,
		});
	}
}

const orden = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
registros.sort((a, b) => orden(a.condicion, b.condicion) || orden(a.mensaje, b.mensaje) || a.corrida - b.corrida || orden(a.min_id, b.min_id));
llamadas.sort((a, b) => orden(a.condicion, b.condicion) || orden(a.etapa, b.etapa) || orden(a.mensaje ?? "", b.mensaje ?? "") || a.corrida - b.corrida || orden(a.llamada_id ?? "", b.llamada_id ?? ""));
writeFileSync(join(base, "registros.jsonl"), registros.map((x) => JSON.stringify(x)).join("\n") + "\n");
writeFileSync(join(base, "llamadas.jsonl"), llamadas.map((x) => JSON.stringify(x)).join("\n") + "\n");
console.log(`registros ${registros.length}, llamadas ${llamadas.length}, decisiones sin archivo ${faltan.length}, protocolo ${shaProtocolo.slice(0, 12)}`);