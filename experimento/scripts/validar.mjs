// Validación estricta del formato de respuesta. Nada se repara: lo inválido cuenta como fallo.
const REACTIONS = new Set(["share", "comment_support", "comment_critique", "ignore", "read_silent"]);
const KEYS = ["min_id", "reaction", "would_share", "sentiment", "intent", "reason"];
// Motivos que justifican reintentar la llamada completa (protocolo.fijos.reintentos).
export const REINTENTAR = new Set(["no_json", "esquema_raiz_invalido", "truncado"]);

export function palabras(s) {
	return s.trim().split(/\s+/u).filter(Boolean).length;
}

export function validarItem(o) {
	if (!o || typeof o !== "object" || Array.isArray(o)) return "no_es_objeto";
	const k = Object.keys(o);
	if (k.length !== KEYS.length || !KEYS.every((x) => k.includes(x))) return "claves";
	if (typeof o.min_id !== "string") return "min_id";
	if (!REACTIONS.has(o.reaction)) return "reaction";
	if (typeof o.would_share !== "boolean") return "would_share";
	if (!Number.isInteger(o.sentiment) || o.sentiment < -2 || o.sentiment > 2) return "sentiment";
	if (typeof o.intent !== "number" || !Number.isFinite(o.intent) || o.intent < 0 || o.intent > 1) return "intent";
	if (typeof o.reason !== "string" || !o.reason.trim() || palabras(o.reason) > 30) return "reason";
	return null;
}

function vacio(motivo, ids) {
	return { llamada_valida: false, motivo, items: [], faltantes: [...ids], invalidos: [], extras: [], duplicados: [] };
}

// Raíz admitida: {"respuestas": [...]} (protocolo) o un arreglo. finish_reason "length" = truncado.
export function validar(texto, ids, finish_reason = null) {
	if (finish_reason === "length") return vacio("truncado", ids);
	let data;
	try { data = JSON.parse((texto ?? "").trim()); } catch { return vacio("no_json", ids); }
	let lista = null;
	if (Array.isArray(data)) lista = data;
	else if (data && typeof data === "object" && Array.isArray(data.respuestas)) lista = data.respuestas;
	if (!lista) return vacio("esquema_raiz_invalido", ids);
	const pedidos = new Set(ids), vistos = new Set(), items = [], invalidos = [], extras = [], duplicados = [];
	for (const o of lista) {
		const e = validarItem(o);
		const id = o && typeof o === "object" ? o.min_id : undefined;
		if (e) { invalidos.push({ min_id: typeof id === "string" ? id : null, error: e }); continue; }
		if (!pedidos.has(id)) { extras.push(id); continue; }
		if (vistos.has(id)) { duplicados.push(id); continue; }
		vistos.add(id);
		items.push(o);
	}
	const faltantes = ids.filter((id) => !vistos.has(id));
	return { llamada_valida: true, motivo: null, items, faltantes, invalidos, extras, duplicados };
}

// Razón de D: {"min_id": id, "reason": "..."}.
export function validarRazon(texto, id, finish_reason = null) {
	if (finish_reason === "length") return { ok: false, motivo: "truncado" };
	let o;
	try { o = JSON.parse((texto ?? "").trim()); } catch { return { ok: false, motivo: "no_json" }; }
	if (!o || typeof o !== "object" || Array.isArray(o)) return { ok: false, motivo: "esquema_raiz_invalido" };
	const k = Object.keys(o);
	if (k.length !== 2 || !k.includes("min_id") || !k.includes("reason")) return { ok: false, motivo: "claves" };
	if (o.min_id !== id) return { ok: false, motivo: "min_id" };
	if (typeof o.reason !== "string" || !o.reason.trim() || palabras(o.reason) > 30) return { ok: false, motivo: "reason" };
	return { ok: true, reason: o.reason };
}