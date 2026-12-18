// LC-2 (T02) · Construye las peticiones de cada tarea × condición × repetición. Sin red.
// Todo sale de protocolo-lc2.json: textos, presupuesto, selección S/R/M/R+, semillas.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, bm25, leerProtocolo, ordenar, sha } from "./comun-lc2.mjs";
import { barajar, encabezado, fila, leyenda, ordenLibro, textoLibro } from "./ledger.mjs";
import { ARCHIVOS } from "./pack/generar.mjs";

const P = leerProtocolo();
const RAZ = P.presupuesto.razon_caracteres_por_token, TOPE = Math.floor(P.presupuesto.contexto_corto_tokens * P.presupuesto.margen);
export const est = (chars, tipo = "libro") => Math.ceil(chars / RAZ[tipo]);
const llena = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));

// Esquemas (strict).
const str = { type: "string" }, arr = (items) => ({ type: "array", items }), obj = (props) => ({ type: "object", additionalProperties: false, required: Object.keys(props), properties: props });
export const ESQUEMAS = {
	K1: obj({ cells: arr(obj({ cell: str, adoption: { type: "number" }, main_gap: { type: "string", enum: P.huecos }, members: arr(str) })) }),
	K2: obj({ paths: arr(obj({ target: str, path: arr(str) })) }),
	K3: obj({ pairs: arr(obj({ a: obj({ file: str, quote: str }), b: obj({ file: str, quote: str }), why: str })) }),
	K0: obj({ differences: arr(obj({ segment: str, metric: str, a: str, b: str })) }),
};
const esquemaDe = (t) => ({ type: "json_schema", json_schema: { name: "lc2_" + t.toLowerCase(), strict: true, schema: ESQUEMAS[t] } });

// Texto de la tarea (lo mismo en todas las condiciones).
export function textoTarea(tarea, clave) {
	if (tarea === "K1" || tarea === "BAR") return P.prompts.K1 + "\n\nCELLS:\n" + clave.K1.celdas.map((c) => `${c.id}: ${c.texto}`).join("\n");
	if (tarea === "K2") return clave.K2.modo === "cadenas" ? P.prompts.K2 + "\n\nTARGETS:\n" + clave.K2.objetivos.map((o) => o.id).join("\n") : P.prompts.K2_respaldo;
	if (tarea === "K3") return P.prompts.K3;
	if (tarea === "K0") return P.prompts.K0;
	throw Error("tarea " + tarea);
}
const esquemaTarea = (t) => (t === "BAR" ? "K1" : t);

// Paquete: líneas numeradas por archivo.
export function leerPack(dirPack) {
	const lineas = [];
	for (const a of ARCHIVOS) readFileSync(join(RAIZ, dirPack, a), "utf8").split("\n").forEach((t, i) => { if (t.trim()) lineas.push({ file: a, line: i + 1, text: t, idx: lineas.length }); });
	return lineas;
}
export function textoPack(sel) {
	const out = []; let ult = null;
	for (const l of [...sel].sort((a, b) => a.idx - b.idx)) { if (l.file !== ult) { out.push(`=== FILE ${l.file} ===`); ult = l.file; } out.push(`${l.line}: ${l.text}`); }
	return out.join("\n");
}

// Selección corta: añade elementos en el orden dado hasta llenar el presupuesto.
function hasta(items, largo, fijo, tipo) { const sel = []; let t = fijo; for (const x of items) { const c = (largo(x) + 1) / RAZ[tipo]; if (t + c > TOPE) break; t += c; sel.push(x); } return sel; }
const fijoDe = (txt, tipo) => est(P.prompts.sistema.length + txt.length + 400, tipo);

function seleccionLibro(cond, tarea, rep, filas, clave, cod) {
	const tt = textoTarea(tarea, clave), fijo = fijoDe(tt + encabezado(cod) + (cod === "compact" ? leyenda(filas) : ""), "libro"), largo = (f) => fila(f, cod).length;
	if (cond === "S") return hasta(ordenar(filas, `lc2-S|${tarea}|${rep}`, (f) => f.min_id), largo, fijo, "libro");
	if (cond === "R") { const ord = ordenLibro(filas), sc = bm25(ord.map((f) => fila(f, cod)), tt), idx = ord.map((f, i) => [f, sc[i], i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]); return hasta(idx.map(([f]) => f), largo, fijo, "libro"); }
	if (cond === "R+") {
		const ord = ordenLibro(filas);
		if (tarea === "K1" || tarea === "BAR") { const listas = clave.K1.celdas.map((c) => ord.filter((f) => f[c.dims[0]] === c.valores[0] && f[c.dims[1]] === c.valores[1])), rr = [], vistos = new Set();
			for (let i = 0; listas.some((l) => i < l.length); i++) for (const l of listas) if (i < l.length && !vistos.has(l[i].min_id)) { vistos.add(l[i].min_id); rr.push(l[i]); }
			return hasta(rr, largo, fijo, "libro"); }
		if (tarea === "K2") { const por = new Map(filas.map((f) => [f.min_id, f])), ids = [], vistos = new Set(), add = (id) => { if (id && !vistos.has(id) && por.has(id)) { vistos.add(id); ids.push(por.get(id)); } };
			if (clave.K2.modo === "cadenas") { for (const o of clave.K2.objetivos) o.ruta.forEach(add); const red = new Set(ids.map((f) => f.min_id)); for (const f of ord) if (f.de && red.has(f.de)) add(f.min_id); }
			else for (const f of ord) if (f.de) add(f.min_id);
			return hasta(ids, largo, fijo, "libro"); }
	}
	throw Error(`selección ${cond} ${tarea}`);
}
function seleccionPack(cond, rep, lineas) {
	const tt = textoTarea("K3"), fijo = fijoDe(tt, "pack") + est(ARCHIVOS.length * 30, "pack"), largo = (l) => String(l.line).length + 2 + l.text.length;
	if (cond === "S") return hasta(ordenar(lineas, `lc2-S|K3|${rep}`, (l) => l.file + ":" + l.line), largo, fijo, "pack");
	if (cond === "R") { const sc = bm25(lineas.map((l) => l.text), tt); return hasta(lineas.map((l, i) => [l, sc[i]]).sort((a, b) => b[1] - a[1] || a[0].idx - b[0].idx).map(([l]) => l), largo, fijo, "pack"); }
	if (cond === "R+") { const sc = bm25(lineas.map((l) => l.text), P.condiciones["R+_palabras"].join(" ")); return hasta(lineas.map((l, i) => [l, sc[i]]).sort((a, b) => b[1] - a[1] || a[0].idx - b[0].idx).map(([l]) => l), largo, fijo, "pack"); }
	throw Error("selección pack " + cond);
}
// Trozos consecutivos para M.
function trozos(items, largo, fijo, tipo) { const out = []; let cur = [], t = fijo; for (const x of items) { const c = (largo(x) + 1) / RAZ[tipo]; if (cur.length && t + c > TOPE) { out.push(cur); cur = []; t = fijo; } cur.push(x); t += c; } if (cur.length) out.push(cur); return out; }

const semilla = (rep, i) => P.modelo.semilla_base + 100 * rep + i;
function cuerpo(usuario, tarea, maxTok, rep, i, conEsquema = true) {
	const c = { model: P.modelo.id, messages: [{ role: "system", content: P.prompts.sistema }, { role: "user", content: usuario }], temperature: P.modelo.temperature, reasoning_effort: P.modelo.reasoning_effort, seed: semilla(rep, i), max_tokens: maxTok };
	if (conEsquema) c.response_format = esquemaDe(esquemaTarea(tarea)); return c;
}
export const huella = (c) => sha(JSON.stringify([P.protocolo, c]));
const trabajo = (c, extra) => { const ch = JSON.stringify(c.messages).length; return { tipo: "savant", cuerpo: c, huella: huella(c), est_tokens: est(ch, extra.tipoTexto ?? "libro"), timeoutS: est(ch, extra.tipoTexto ?? "libro") > P.presupuesto.contexto_corto_tokens ? 1800 : 900, ...extra }; };

// Datos de la corrida y del paquete para una petición.
export function contexto({ corrida, clave, dirPack }) { return { filas: corrida.filas, clave, lineas: dirPack ? leerPack(dirPack) : null }; }

// Petición simple (L, S, R, R+, K0, BAR). Devuelve un trabajo.
export function peticion(ctx, { tarea, cond, rep, cod = P.libro.codificacion, etapa }) {
	const { filas, clave } = ctx, N = filas.length, tt = textoTarea(tarea, clave), larga = cond === "L";
	let datos, desc, tipo = "libro";
	if (tarea === "K3") { tipo = "pack"; const sel = cond === "L" ? ctx.lineas : seleccionPack(cond, rep, ctx.lineas); datos = textoPack(sel); desc = llena(P.prompts.descripcion_datos["pack_" + cond], { N: ctx.lineas.length, n: sel.length }); }
	else if (tarea === "K0") { datos = "LEDGER A:\n" + textoLibro(filas, { cod }) + "\n\nLEDGER B:\n" + textoLibro(filas, { cod, etiqueta: "lc2-orden-B" }); desc = `two ledgers, A and B, each with ${N} rows`; }
	else if (tarea === "BAR") { const B = barajar(filas); datos = textoLibro(B, { cod }); desc = llena(P.prompts.descripcion_datos.L, { N }); }
	else { const sel = cond === "L" ? filas : seleccionLibro(cond, tarea, rep, filas, clave, cod); datos = textoLibro(sel, { cod, todas: filas }); desc = llena(P.prompts.descripcion_datos[cond], { N, n: sel.length }); }
	const usuario = `${tt}\n\nDATA (${desc}):\n${datos}`;
	const c = cuerpo(usuario, tarea, larga || tarea === "K0" || tarea === "BAR" ? P.prompts.max_tokens.largo : P.prompts.max_tokens.corto, rep, 0);
	return trabajo(c, { etapa, tarea, cond, rep, cod, tipoTexto: tipo });
}

// M: etapa de mapas (depende solo de los datos).
export function mapasM(ctx, { tarea, rep, cod = P.libro.codificacion, etapa, limite = Infinity }) {
	const { filas, clave } = ctx, tt = textoTarea(tarea, clave);
	let partes, fmt, tipo;
	if (tarea === "K3") { tipo = "pack"; partes = trozos(ctx.lineas, (l) => String(l.line).length + 2 + l.text.length, fijoDe(tt + P.prompts.mapa, "pack") + est(ARCHIVOS.length * 30, "pack"), "pack"); fmt = (p) => textoPack(p); }
	else { tipo = "libro"; const ord = ordenLibro(filas); partes = trozos(ord, (f) => fila(f, cod).length, fijoDe(tt + P.prompts.mapa + encabezado(cod), "libro"), "libro"); fmt = (p) => (cod === "compact" ? leyenda(filas) + "\n" : "") + encabezado(cod) + "\n" + p.map((f) => fila(f, cod)).join("\n"); }
	const n = partes.length;
	return partes.slice(0, limite).map((p, i) => trabajo(cuerpo(`${llena(P.prompts.mapa, { i: i + 1, n })}\n\nTASK FOR THE FINAL ANALYST:\n${tt}\n\nDATA (part ${i + 1} of ${n}):\n${fmt(p)}`, tarea, P.prompts.max_tokens.mapa, rep, 1 + i, false),
		{ etapa, tarea, cond: "M", rep, cod, fase: "mapa", parte: i + 1, partes: n, tipoTexto: tipo }));
}
const NOTA_FALLIDA = (i) => `[part ${i}: no notes; the reader's call failed]`;
export const textoNota = (i, texto) => (texto ? `--- notes from part ${i} ---\n${texto}` : NOTA_FALLIDA(i));
// M: fusiones por niveles hasta que todas las notas quepan en una petición corta; luego la final. notas = [texto|null] en orden.
export function siguienteM(ctx, { tarea, rep, etapa, nivel, notas, partesTotales }) {
	const tt = textoTarea(tarea, ctx.clave), fijoFinal = fijoDe(tt, "pack");
	const bloques = notas.map((t, i) => textoNota(i + 1, t)), total = bloques.reduce((n, b) => n + (b.length + 2) / RAZ.pack, 0);
	if (fijoFinal + total <= TOPE) {
		const desc = llena(P.prompts.descripcion_datos[tarea === "K3" ? "pack_M" : "M"], { k: partesTotales, N: tarea === "K3" ? ctx.lineas.length : ctx.filas.length });
		const c = cuerpo(`${tt}\n\nNOTES (${desc}):\n${bloques.join("\n\n")}`, tarea, P.prompts.max_tokens.corto, rep, 900 + nivel);
		return { final: trabajo(c, { etapa, tarea, cond: "M", rep, fase: "final", nivel, tipoTexto: "pack" }) };
	}
	const grupos = trozos(bloques, (b) => b.length + 1, fijoDe(tt + P.prompts.fusion, "pack"), "pack");
	if (grupos.length >= bloques.length) throw Error("las notas no se reducen: una nota no cabe sola");
	return { fusiones: grupos.map((g, j) => trabajo(cuerpo(`${P.prompts.fusion}\n\nTASK FOR THE FINAL ANALYST:\n${tt}\n\nNOTES:\n${g.join("\n\n")}`, tarea, P.prompts.max_tokens.fusion, rep, 500 + 50 * nivel + j, false),
		{ etapa, tarea, cond: "M", rep, fase: "fusion", nivel, grupo: j + 1, tipoTexto: "pack" })) };
}
