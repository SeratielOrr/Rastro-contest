// Utilidades de propuestas (fase 2): texto del anuncio, aplanado y construcción desde la respuesta guardada de Savant.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, campana, config, sha256 } from "./comun.mjs";

const F2 = config.fase2;
export const esquema = JSON.parse(readFileSync(join(RAIZ, "mins/esquemas/propuesta.schema.json"), "utf8"));
// Texto que ve Savant: titular, descripción, promesa, precio y llamado a la acción de la campaña Bolsillo.
export function textoAnuncio(letra) {
	return [`Titular: ${campana.headlines[letra]}`, `Descripción: ${campana.brief}`, `Promesa: ${campana.promise}`, `Precio: ${campana.priceMXN} MXN`, `Llamado a la acción: ${campana.cta}`].join("\n");
}
export function trabajo(letra) {
	const usuario = `ANUNCIO DE ${campana.name.toUpperCase()} (variante ${letra}):\n${textoAnuncio(letra)}`;
	const { $schema, title, ...sch } = esquema;
	const limpio = JSON.parse(JSON.stringify(sch, (k, v) => (k.startsWith("x-") ? undefined : v)));
	const cuerpo = { model: F2.modelo, messages: [{ role: "system", content: F2.sistema }, { role: "user", content: usuario }], ...F2.params,
		response_format: { type: "json_schema", json_schema: { name: "propuesta", strict: true, schema: limpio } } };
	const huella = sha256(JSON.stringify([F2.protocolo, F2.modelo, cuerpo]));
	return { letra, usuario, cuerpo, huella, ruta: join(RAIZ, "mins/raw", `${huella}.json`) };
}
const enRango = (r, v) => typeof v === "number" && Number.isFinite(v) && v >= r[0] && v <= r[1];
// Construye la propuesta desde lo guardado. Nada se repara: un campo fuera de rango o con cita no literal queda marcado.
export function desdeRaw(letra) {
	const t = trabajo(letra);
	if (!existsSync(t.ruta)) return null;
	const raw = JSON.parse(readFileSync(t.ruta, "utf8"));
	const base = { id: `savant-${letra}`, nombre: `Bolsillo anuncio ${letra} (leído por Savant)`, autor: F2.modelo, huella: t.huella, texto_fuente: textoAnuncio(letra) };
	if (raw.estado_final !== "ok") return { ...base, invalida: raw.estado_final, motivo: raw.motivo ?? raw.error ?? null };
	let o;
	try { o = JSON.parse(raw.texto); } catch { return { ...base, invalida: "no_json" }; }
	const marcados = [];
	const rangos = esquema["x-rangos"];
	const rangoDe = (ruta) => rangos[ruta] ?? rangos[ruta.split(".")[0] + ".*"];
	for (const bloque of ["ofrece", "pide", "mensaje"]) for (const [k, c] of Object.entries(o[bloque] ?? {})) {
		const ruta = `${bloque}.${k}`;
		c.cita = c.cita === "" ? null : c.cita;
		c.cita_literal = c.cita === null ? null : t.usuario.includes(c.cita);
		if (c.cita_literal === false) marcados.push({ campo: ruta, motivo: "cita_no_literal" });
		if (k !== "temas" && !enRango(rangoDe(ruta), c.valor)) { marcados.push({ campo: ruta, motivo: "fuera_de_rango" }); c.invalido = true; }
	}
	return { ...base, ...o, marcados };
}
// Corrección del usuario: si existe propuestas/<id>.editada.json, manda campo por campo y se anota quién puso cada número.
export function conEdicion(p) {
	const ruta = join(RAIZ, "mins/propuestas", `${p.id}.editada.json`);
	if (!existsSync(ruta)) return p;
	const ed = JSON.parse(readFileSync(ruta, "utf8"));
	const out = structuredClone(p);
	out.editada_por = ed.autor ?? "usuario";
	for (const bloque of ["ofrece", "pide", "mensaje"]) for (const [k, v] of Object.entries(ed[bloque] ?? {})) {
		out[bloque][k] = { ...(out[bloque][k] ?? {}), valor: v.valor ?? v, origen: out.editada_por, antes: out[bloque][k]?.valor ?? null };
	}
	return out;
}
// Forma plana que usa lectura(): { ofrece: {k: v}, pide: {...}, mensaje: {...} }.
export function aplanar(p) {
	const plano = (b) => Object.fromEntries(Object.entries(p[b]).map(([k, c]) => [k, c.invalido ? 0 : c.valor ?? 0]));
	return { nombre: p.nombre, ofrece: plano("ofrece"), pide: plano("pide"), mensaje: plano("mensaje") };
}
