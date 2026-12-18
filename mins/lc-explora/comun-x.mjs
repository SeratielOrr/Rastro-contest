// P4 · lc-explora: utilidades compartidas, sin red. Exploración: nada de aquí es un resultado confirmado.
// Condiciones iguales a LC-2 (T02): L todo en una petición; S muestra por hash a 32k; R BM25 top-k a 32k con el texto de la tarea; M mapa-reduce en trozos de 32k.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bm25, ordenar, sha } from "../lc2/comun-lc2.mjs";
export { sha, ordenar, bm25 };

export const X = dirname(fileURLToPath(import.meta.url));
export const RAIZ = join(X, "..", "..");
export const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
export const flag = (k) => process.argv.includes(k);
export const leerJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
export const leerJSONL = (p) => (existsSync(p) ? readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
export function escribir(p, t) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, t); return p; }
export const escribirJSON = (p, o) => escribir(p, JSON.stringify(o, null, 1) + "\n");
export const COMUN = leerJSON(join(X, "protocolo-comun.json"));
export const r3 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 1000) / 1000);
export const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
export const git = (...a) => execFileSync("git", a, { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 28 }).trim();
export const gitShow = (commit, ruta) => execFileSync("git", ["show", commit + ":" + ruta], { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 28 });
export function parsear(texto) { if (typeof texto !== "string") return null; try { const o = JSON.parse(texto); return o && typeof o === "object" ? o : null; } catch { return null; } }

// Ítems: [{g: grupo (archivo o libro), t: texto de una línea o fila}]. El orden del arreglo es el orden del documento.
// Render: «=== g ===» al cambiar de grupo, más la cabecera del grupo si la hay; luego las líneas en orden del documento.
export function render(items, cabeceras = {}) {
	const out = []; let ult = null;
	for (const it of [...items].sort((a, b) => a.idx - b.idx)) { if (it.g !== ult) { out.push(`=== ${it.g} ===`); if (cabeceras[it.g]) out.push(cabeceras[it.g]); ult = it.g; } out.push(it.t); }
	return out.join("\n");
}
const TOPE = Math.floor(COMUN.presupuesto.contexto_corto_tokens * COMUN.presupuesto.margen);
export const est = (chars, razon) => Math.ceil(chars / razon);
const costo = (it, razon) => (it.t.length + 1) / razon;
const fijo = (txt, razon, cab) => est(COMUN.prompts.sistema.length + txt.length + 400 + Object.values(cab).join("\n").length + 60 * 40, razon);
function hasta(items, razon, f) { const sel = []; let t = f; for (const x of items) { const c = costo(x, razon); if (t + c > TOPE) continue; t += c; sel.push(x); if (t > TOPE - 5) break; } return sel; }
export function seleccion(cond, { items, tarea, razon, cab, rep, id, consulta }) {
	const f = fijo(tarea, razon, cab);
	if (cond === "S") return hasta(ordenar(items, `${id}|S|${rep}`, (x) => x.g + "|" + x.idx), razon, f);
	if (cond === "R") { const sc = bm25(items.map((x) => x.t), consulta ?? tarea); return hasta(items.map((x, i) => [x, sc[i]]).sort((a, b) => b[1] - a[1] || a[0].idx - b[0].idx).map(([x]) => x), razon, f); }
	throw Error("seleccion " + cond);
}
export function trozos(items, razon, f) { const out = []; let cur = [], t = f; for (const x of items) { const c = costo(x, razon); if (cur.length && t + c > TOPE) { out.push(cur); cur = []; t = f; } cur.push(x); t += c; } if (cur.length) out.push(cur); return out; }

const llena = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));
export const huella = (protocolo, c) => sha(JSON.stringify(["lc-explora", protocolo, c]));
export function cuerpo({ usuario, esquema, nombre, maxTok, seed }) {
	const c = { model: COMUN.modelo.id, messages: [{ role: "system", content: COMUN.prompts.sistema }, { role: "user", content: usuario }], temperature: COMUN.modelo.temperature, reasoning_effort: COMUN.modelo.reasoning_effort, seed, max_tokens: maxTok };
	if (esquema) c.response_format = { type: "json_schema", json_schema: { name: nombre, strict: true, schema: esquema } };
	return c;
}
// Trabajos simples L, S, R para una candidata C = {id, protocolo, semilla, items, tarea, esquema, cab, razon, desc, consulta}.
export function peticion(C, cond, rep) {
	const sel = cond === "L" ? C.items : seleccion(cond, { ...C, rep });
	const usuario = `${C.tarea}\n\nDATA (${llena(C.desc[cond], { N: C.items.length, n: sel.length })}):\n${render(sel, C.cab)}`;
	const c = cuerpo({ usuario, esquema: C.esquema, nombre: "p4_" + C.id.replace(/\W/g, "_"), maxTok: COMUN.prompts.max_tokens.final, seed: C.semilla + 100 * rep });
	return trabajo(C, c, { cond, rep, etapa: `${C.id}-${cond}`, n_items: sel.length, est_tokens: est(usuario.length, C.razon) });
}
const trabajo = (C, c, extra) => ({ tipo: "savant", cuerpo: c, huella: huella(C.protocolo, c), timeoutS: (extra.est_tokens ?? 0) > COMUN.presupuesto.contexto_corto_tokens ? 1800 : 900, ...extra });
// M: mapas sobre trozos consecutivos.
export function mapasM(C, rep) {
	const f = fijo(C.tarea + COMUN.prompts.mapa, C.razon, C.cab), partes = trozos(C.items, C.razon, f), n = partes.length;
	return partes.map((p, i) => { const usuario = `${llena(COMUN.prompts.mapa, { i: i + 1, n })}\n\nTASK FOR THE FINAL ANALYST:\n${C.tarea}\n\nDATA (part ${i + 1} of ${n}):\n${render(p, C.cab)}`;
		return trabajo(C, cuerpo({ usuario, maxTok: COMUN.prompts.max_tokens.mapa, seed: C.semilla + 100 * rep + 1 + i }), { cond: "M", rep, etapa: C.id + "-M", fase: "mapa", parte: i + 1, partes: n, est_tokens: est(usuario.length, C.razon) }); });
}
export const textoNota = (i, t) => (t ? `--- notes from part ${i} ---\n${t}` : `[part ${i}: no notes; the reader's call failed]`);
export function siguienteM(C, { rep, nivel, notas, partes }) {
	const R = 4.0, bloques = notas.map((t, i) => textoNota(i + 1, t)), total = bloques.reduce((n, b) => n + (b.length + 2) / R, 0), f = fijo(C.tarea, R, {});
	if (f + total <= TOPE) {
		const usuario = `${C.tarea}\n\nNOTES (${llena(C.desc.M, { k: partes, N: C.items.length })}):\n${bloques.join("\n\n")}`;
		return { final: trabajo(C, cuerpo({ usuario, esquema: C.esquema, nombre: "p4_" + C.id.replace(/\W/g, "_"), maxTok: COMUN.prompts.max_tokens.final, seed: C.semilla + 100 * rep + 900 + nivel }), { cond: "M", rep, etapa: C.id + "-M", fase: "final", nivel, est_tokens: est(usuario.length, R) }) };
	}
	const grupos = trozos(bloques.map((t, idx) => ({ g: "notes", t, idx })), R, fijo(C.tarea + COMUN.prompts.fusion, R, {}));
	if (grupos.length >= bloques.length) throw Error("las notas no se reducen");
	return { fusiones: grupos.map((g, j) => { const usuario = `${COMUN.prompts.fusion}\n\nTASK FOR THE FINAL ANALYST:\n${C.tarea}\n\nNOTES:\n${g.map((x) => x.t).join("\n\n")}`;
		return trabajo(C, cuerpo({ usuario, maxTok: COMUN.prompts.max_tokens.fusion, seed: C.semilla + 100 * rep + 500 + 50 * nivel + j }), { cond: "M", rep, etapa: C.id + "-M", fase: "fusion", nivel, grupo: j + 1, est_tokens: est(usuario.length, R) }); }) };
}

// Bootstrap pareado sobre ítems (vectores ya promediados por repetición). Semilla por etiqueta.
export function azar(et) { let a = parseInt(sha(et).slice(0, 8), 16) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function bootstrap(x, y, et, B = 2000) {
	const n = x.length; if (!n) return { dif: null, ic95: [null, null] };
	const r = azar("p4-boot|" + et), d = [];
	for (let b = 0; b < B; b++) { let s = 0; for (let i = 0; i < n; i++) { const j = Math.floor(r() * n); s += x[j] - y[j]; } d.push(s / n); }
	d.sort((a, b) => a - b);
	return { dif: r3(media(x) - media(y)), ic95: [r3(d[Math.floor(0.025 * B)]), r3(d[Math.floor(0.975 * B) - 1])] };
}
