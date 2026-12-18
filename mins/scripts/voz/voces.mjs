// Etapa «voz» sin red: arma voces.jsonl y panel.jsonl desde mins/raw/, con la comprobación de tema y la regla de un reintento.
// Calcula N7, inválidas, variedad (Jaccard e inicios) y el desacuerdo del panel. Escribe tablas-fase-4.md. Uso: node mins/scripts/voz/voces.mjs
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, escribir, escribirJSON, escribirJSONL, leerJSONL, r3, sha256 } from "../comun.mjs";
import { P3 } from "../estado.mjs";
import { F4, contexto, decisiones, fichaCorta, leerRaw, rutaDec, rutaSalida, temaDecidido, temaDe, trabajoPanel, trabajoTema, panelIds } from "./comun-voz.mjs";
import { estadoVoces } from "./llamar-voz.mjs";

const MENS = P3.mensajes.map((m) => m.id);
const e0 = estadoVoces(0), e1 = estadoVoces(1);
const idx = (e) => { const o = {}; for (const t of e.voz) { const r = leerRaw(t.huella); let it = {}; try { it = Object.fromEntries(JSON.parse(r.texto).respuestas.map((x) => [x.min_id, x.texto])); } catch {} for (const id of t.ids) o[`${t.mensaje}|${id}`] = { huella: t.huella, texto: it[id] ?? null }; } return o; };
const v0 = idx(e0), v1 = idx(e1);
const valido = (s) => typeof s === "string" && s.trim() && s.trim().split(/\s+/u).length <= F4.palabras_max;
const todas = [], stats = { publican: 0, ok_primero: 0, ok_reintento: 0, invalidas: 0, tema_coincide: 0, con_tema: 0 };
const ejemplos = [];
for (const mid of MENS) {
	const filas = [];
	for (const d of decisiones(mid)) {
		const { t } = contexto(mid, d.min_id);
		if (!F4.publican.includes(d.reaction)) { filas.push({ min_id: d.min_id, reaction: d.reaction, publica: false, motivo: t.freno, texto: null }); continue; }
		stats.publican++;
		const tema = temaDecidido(d.reaction, t);
		const prueba = (v) => { if (!v || !valido(v.texto)) return { ok: false, clas: null }; const clas = temaDe(trabajoTema(mid, d.min_id, v.texto.trim())); return { ok: clas === tema, clas }; };
		const a = prueba(v0[`${mid}|${d.min_id}`]);
		let fila;
		if (a.ok) { stats.ok_primero++; fila = { texto: v0[`${mid}|${d.min_id}`].texto.trim(), intento: 0, tema_clasificado: a.clas }; }
		else {
			const b = prueba(v1[`${mid}|${d.min_id}`]);
			if (b.ok) { stats.ok_reintento++; fila = { texto: v1[`${mid}|${d.min_id}`].texto.trim(), intento: 1, tema_clasificado: b.clas }; }
			else { stats.invalidas++; const ult = v1[`${mid}|${d.min_id}`] ?? v0[`${mid}|${d.min_id}`]; fila = { texto: ult?.texto ?? null, intento: v1[`${mid}|${d.min_id}`] ? 1 : 0, tema_clasificado: b.clas ?? a.clas, voz_invalida: true }; }
		}
		if (fila.tema_clasificado) { stats.con_tema++; if (fila.tema_clasificado === tema) stats.tema_coincide++; }
		const f = { min_id: d.min_id, reaction: d.reaction, publica: true, tema_decidido: tema, ...fila };
		filas.push(f); todas.push({ mid, ...f });
		if (ejemplos.length < 10 && !f.voz_invalida && (ejemplos.length < 4 || d.reaction === "comment_critique") && !ejemplos.some((e) => e.mid === mid && e.reaction === d.reaction)) ejemplos.push({ mid, ficha: fichaCorta(mid, d).texto, reaction: d.reaction, texto: f.texto });
	}
	escribirJSONL(rutaSalida(mid, "voces.jsonl"), filas);
}
// Variedad (como M3 del 235): textos distintos, inicios de 4 palabras distintos, Jaccard medio de palabras de 4+ letras.
const textos = todas.filter((x) => !x.voz_invalida && x.texto).map((x) => x.texto);
const pal = (s) => new Set((s.toLowerCase().match(/\p{L}{4,}/gu) ?? []));
let js = 0, nj = 0; const P = textos.map(pal);
for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; const inter = [...a].filter((x) => b.has(x)).length; const uni = new Set([...a, ...b]).size; if (uni) { js += inter / uni; nj++; } }
const variedad = { textos: textos.length, distintos: r3(new Set(textos).size / textos.length), inicios_distintos: r3(new Set(textos.map((s) => s.split(/\s+/).slice(0, 4).join(" ").toLowerCase())).size / textos.length), jaccard_medio: r3(js / nj) };
// Panel.
const panel = {};
for (const mid of MENS) {
	const t = trabajoPanel(mid), r = leerRaw(t.huella);
	let filas = [];
	if (r?.estado_final === "ok") { try { filas = JSON.parse(r.texto).respuestas.filter((x) => t.ids.includes(x.min_id)); } catch {} }
	const dec = Object.fromEntries(decisiones(mid).map((d) => [d.min_id, d]));
	const out = t.ids.map((id) => { const x = filas.find((y) => y.min_id === id); return { min_id: id, reaction: dec[id].reaction, estado: x ? "ok" : "faltante", frase: x?.frase ?? null, palabras: x?.frase ? x.frase.trim().split(/\s+/).length : null, encaja: x?.encaja ?? null, variable_contradice: x?.variable_contradice || null }; });
	escribirJSONL(rutaSalida(mid, "panel.jsonl"), out);
	const con = out.filter((x) => x.encaja);
	panel[mid] = { n: out.length, respondidos: con.length, no_encaja: con.filter((x) => x.encaja === "no").length, desacuerdo: con.length ? r3(con.filter((x) => x.encaja === "no").length / con.length) : null, variables: out.filter((x) => x.encaja === "no").map((x) => x.variable_contradice) };
}
const conPanel = Object.values(panel).filter((p) => p.respondidos);
const desacuerdo = conPanel.length ? r3(conPanel.reduce((n, p) => n + p.no_encaja, 0) / conPanel.reduce((n, p) => n + p.respondidos, 0)) : null;
// Huella de decisiones: no deben cambiar.
const shaDec = Object.fromEntries(MENS.map((m) => [m, sha256(readFileSync(join(RAIZ, rutaDec(m))))]));
const N7 = stats.con_tema ? r3(stats.tema_coincide / stats.con_tema) : null;
const res = { stats, N7, invalidas_pct: r3(stats.invalidas / stats.publican), variedad, panel, panel_ids: panelIds(), desacuerdo_panel: desacuerdo, sha256_decisiones: shaDec, llamadas: { savant_voz: e0.voz.length + e1.voz.length, snap_tema: e0.tema.length + e1.tema.length, savant_panel: MENS.length } };
import { FORMA_DEC as _F, VOZ as _V } from "./comun-voz.mjs";
const _S = _V === "v1" ? "" : `-voz${_V}`;
const _VER = (await import("../comun.mjs")).VERSION;
const _N = _F === "GH" ? `fase-4${_S}` : _F === "GB" ? "fase-4-provisional" : `fase-4-reglas-${_VER}-${_F}${_S}`;
escribirJSON(`mins/numeros-${_N}.json`, res);
const L = ["# Tablas de la fase 4 · voz y panel", "", "Generado por `node mins/scripts/voz/voces.mjs` desde lo guardado en `mins/raw/`.", "",
	"## 1. Voz fiel (N7) e inválidas", "", `- Mins que publican (100 × 7 mensajes): ${stats.publican}`, `- Voz válida al primer intento: ${stats.ok_primero}; tras un reintento: ${stats.ok_reintento}; inválidas: ${stats.invalidas} (${r3(100 * stats.invalidas / stats.publican)} %, meta ≤ 2 %)`,
	`- N7, el tema de Snap coincide con el decidido: **${N7}** (${stats.tema_coincide} de ${stats.con_tema}; meta ≥ 0.85). Se cuenta la voz final (primer intento o reintento).`, "",
	"## 2. Variedad del texto (como M3)", "", `- ${JSON.stringify(variedad)}`, "", "## 3. Panel (12 Mins por mensaje, Savant con contexto largo)", "", "| Mensaje | Respondidos | No encaja | Desacuerdo | Variables que contradicen |", "|---|---:|---:|---:|---|"];
for (const [m, p] of Object.entries(panel)) L.push(`| ${m} | ${p.respondidos}/${p.n} | ${p.no_encaja} | ${p.desacuerdo} | ${p.variables.join(", ")} |`);
L.push("", `Desacuerdo total del panel: **${desacuerdo}**.`, "", "## 4. Diez ejemplos: ficha, decisión y frase", "");
for (const e of ejemplos) L.push(`**${e.mid} · ${e.reaction}**`, "```", e.ficha, "```", `> ${e.texto}`, "");
escribir(_F === "GB" ? "mins/tablas-fase-4-provisional-GB.md" : `mins/tablas-${_N}.md`, [_F.startsWith("GH-") ? `> **Reglas ${_VER}, forma ${_F}** (la que pasó la puerta de 0.3).` : _F === "GH" ? "> **Plan B híbrido (GH):** la puerta de la fase 3 pasó con plan B híbrido. La fórmula decide cómo responde cada Min a un cambio; Snap pone su nivel de base y la reacción visible." : "> **Provisional:** la puerta de la fase 3 no pasó. Las decisiones son de GB (plan B).", "", ...L].join("\n"));
console.log(JSON.stringify({ N7, invalidas: stats.invalidas, publican: stats.publican, desacuerdo }));
