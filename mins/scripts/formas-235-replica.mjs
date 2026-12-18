// Formas A (Savant, un Min por llamada) y E (Snap con la ficha) del experimento 235 sobre la muestra de la réplica.
// Mismo protocolo 235-v2: prompts, esquema y preguntas de experimento/protocolo.json (solo lectura). Caché en mins/raw/.
// Uso: node mins/scripts/formas-235-replica.mjs [--red] → mins/corridas-replica-235.jsonl (min_id, mensaje, condicion, intent, reaction)
import { existsSync, readFileSync } from "node:fs";
import { protocolo, sha, shaProtocolo, SISTEMA_SIMULADOR, usuarioABC, estadoE, adaptarSnap } from "../../experimento/scripts/protocolo.mjs";
import { validar } from "../../experimento/scripts/validar.mjs";
import { correr } from "./red.mjs";
import { escribirJSONL, RAIZ } from "./comun.mjs";
import { join } from "node:path";
const muestra = JSON.parse(readFileSync("mins/muestra-replica.json", "utf8")).mins;
const { campana, mensajes } = JSON.parse(readFileSync("experimento/mensajes.json", "utf8"));
const raw = (h) => join(RAIZ, "mins/raw", `${h}.json`), leer = (h) => (existsSync(raw(h)) ? JSON.parse(readFileSync(raw(h), "utf8")) : null);
const esquema = (id) => { const s = structuredClone(protocolo.esquemas_salida.savant_simulador); s.schema.properties.respuestas.items.properties.min_id.enum = [id]; return s; };
const T = [];
for (const msg of mensajes) for (const m of muestra) {
	const usuario = usuarioABC(campana, msg, [m]);
	const cA = { model: protocolo.modelos.savant.id, messages: [{ role: "system", content: SISTEMA_SIMULADOR }, { role: "user", content: usuario }], temperature: 1, reasoning_effort: "low", seed: 235000 + 100 * 1, max_tokens: 3500, response_format: { type: "json_schema", json_schema: esquema(m.min_id) } };
	T.push({ tipo: "savant", etapa: "235-A-replica", mensaje: msg.id, ids: [m.min_id], cuerpo: cA, huella: sha(JSON.stringify(["235-replica", shaProtocolo, "A", msg.id, m.min_id, cA])) });
	const cE = { model: protocolo.modelos.snap.id, state: estadoE(campana, msg, m), questions: protocolo.preguntas_snap.decision_v1 };
	T.push({ tipo: "snap", etapa: "235-E-replica", mensaje: msg.id, ids: [m.min_id], cuerpo: cE, huella: sha(JSON.stringify(["235-replica", shaProtocolo, "E", msg.id, m.min_id, cE])) });
}
const pend = T.filter((t) => leer(t.huella)?.estado_final !== "ok");
console.log(`formas 235 en la réplica: ${T.length} trabajos, ${pend.length} pendientes`);
if (process.argv.includes("--red") && pend.length) await correr(pend, { cuentas: { savant: [{ etiqueta: "SubQ 3", simultaneas: 8 }, { etiqueta: "SubQ 2", simultaneas: 6 }], snap: [{ etiqueta: "SubQ 2", simultaneas: 10 }, { etiqueta: "SubQ 3", simultaneas: 10 }] },
	urls: { savant: "https://api.subq.ai/v1/chat/completions", snap: "https://api.subq.ai/v1/systemone" }, prohibida: "SubQ", limite: Date.parse("2026-12-14T01:00:00-06:00"), tope: 700, etiqueta: "235-replica" });
const filas = [];
for (const t of T) { const r = leer(t.huella); if (!r || r.estado_final !== "ok") continue;
	if (t.tipo === "snap") { const a = adaptarSnap(r.answers, "E", t.mensaje, 1, t.ids[0]); if (a.ok) filas.push({ condicion: "E", mensaje: t.mensaje, min_id: t.ids[0], intent: a.intent, reaction: a.reaction }); }
	else { const v = validar(r.texto, t.ids, r.finish_reason); const it = v.items[0]; if (it) filas.push({ condicion: "A", mensaje: t.mensaje, min_id: it.min_id, intent: it.intent, reaction: it.reaction }); } }
escribirJSONL("mins/corridas-replica-235.jsonl", filas);
console.log(`válidas: A ${filas.filter((f) => f.condicion === "A").length}, E ${filas.filter((f) => f.condicion === "E").length}`);
