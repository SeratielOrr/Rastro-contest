// Mins 1.1 (item 242, agregado de Alan) · Capa de zona: zona por hogar agrupada por cuadra, seguridad por zona, servicios, confianza,
// medios y casos raros. No cambia genotipo, hogares, fenotipo, grupos, conexiones, oficio ni posición de 1.0.
// · Zona = estrato socioeconómico del INEGI de la manzana (1 bajo/marginada … 4 alto), por hogar, con P(zona | lugar, decil del hogar en
//   su lugar) de la ENIGH 2024. Los hogares de una «cuadra» (barrio de 0.9 × lugar) comparten parte del número al azar (supuesto
//   mezcla_cuadra; cópula que deja exacta la parte de cada zona por decil), así que los vecinos se agrupan por zona.
//   Los casos raros (rico en zona baja, pobre en zona alta) salen con la probabilidad de la ENIGH; no se fuerzan ni se quitan.
// · Seguridad (la aplica trabajo.mjs): probabilidad de 1.0 × razón zona/lugar de la ENVIPE 2026 (razonZona), mismos números al azar.
// · Aquí: servicios de la casa (ENIGH), confianza en policía municipal y Ministerio Público (ENVIPE) y medios por lugar × zona × edad
//   (ENDUTIH 2024): TV y radio del hogar; internet y apps de la persona (apps solo si usa internet).
// Uso: MINS_REGLAS=1.1 node mins/scripts/zona.mjs → <corridas>/bolsillo-10000/zona.jsonl (antes de trabajo.mjs)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CORRIDAS, RAIZ, campana, escribirJSON, escribirJSONL, importar, leerJSONL, reglas as R, triUnif } from "./comun.mjs";
const { worldDraw } = await importar("rastro-app/src/world/random.ts");
const S = campana.seed, u = (k, e) => worldDraw(S, k, e);
export const ZR = R.zona;
export const CZ = ZR ? JSON.parse(readFileSync(join(RAIZ, ZR.calibracion), "utf8")) : null;
const tramo3 = (e) => (e <= 29 ? "18-29" : e <= 59 ? "30-59" : "60+");
function elegir(P, x) { const ks = Object.keys(P).sort(); const t = ks.reduce((n, k) => n + P[k], 0); let r = x * t; for (const k of ks) { r -= P[k]; if (r < 0) return k; } return ks.at(-1); }
const cuadraDe = (h) => (h.grupo ?? h.id) + "|" + h.lugar;
// 1.1b (P1-1): CDF exacta de c·U1 + (1−c)·U2 (trapezoidal). triUnif solo es exacta con c = 0.5.
export function trapUnif(s, c) { const a = Math.min(c, 1 - c), b = Math.max(c, 1 - c); if (a <= 0) return s; if (s <= a) return (s * s) / (2 * a * b); if (s <= b) return (2 * s - a) / (2 * b); return 1 - ((1 - s) * (1 - s)) / (2 * a * b); }
export function zonasDeHogares(hogares) {
	const c = ZR.mezcla_cuadra, Z = new Map();
	for (const h of hogares) {
		const k = cuadraDe(h), s0 = c * u(k, ZR.sorteos.zona + ".cuadra") + (1 - c) * u(h.id, ZR.sorteos.zona + ".hogar"), x = ZR.copula === "exacta" ? trapUnif(s0, c) : triUnif(s0);
		Z.set(h.id, { zona: elegir(CZ.zona_por_decil[h.lugar][String(h.decil_lugar ?? 5)], x), cuadra: k });
	}
	return Z;
}
// Razón (valor de la zona / promedio del lugar con el reparto de zonas de la ENIGH) de un indicador de la ENVIPE.
export function razonZona(l, z, k) {
	const SZ = CZ.seguridad_zona[l], sv = CZ.servicios[l]; let s = 0, w = 0;
	for (const zz of CZ.zonas) { const v = SZ[zz][k], p = sv[zz]?.pct_hogares ?? 0; if (v !== null && v !== undefined) { s += p * v; w += p; } }
	const prom = w > 0 ? s / w : 0, v = SZ[z][k];
	return prom > 0 && v !== null && v !== undefined ? v / prom : 1;
}
export function construirZona(hogares) {
	const Z = zonasDeHogares(hogares), filas = [], SZ = ZR.sorteos;
	for (const h of hogares) {
		const { zona: z, cuadra } = Z.get(h.id), sv = CZ.servicios[h.lugar][z], Sz = CZ.seguridad_zona[h.lugar][z];
		const casa = { drenaje: u(h.id, SZ.servicios + ".drenaje") < sv.drenaje_red / 100, agua_dentro: u(h.id, SZ.servicios + ".agua") < sv.agua_dentro / 100 };
		const raro = h.decil_nacional === 10 && z === "1_bajo" ? "rico_en_zona_baja" : h.decil_nacional === 1 && z === "4_alto" ? "pobre_en_zona_alta" : null;
		for (const mm of h.miembros) {
			const g = mm.g, k = g.person, C = CZ.canales[h.lugar][z][tramo3(g.edad)], canales = {};
			for (const c of ["tv", "radio"]) canales[c] = u(h.id, SZ.canales + "." + c) < C[c];
			const internet = u(k, SZ.canales + ".internet") < C.internet;
			for (const c of ["whatsapp", "facebook", "youtube", "tiktok", "instagram"]) canales[c] = internet && u(k, SZ.canales + "." + c) < Math.min(1, C[c] / Math.max(C.internet, 1e-6));
			filas.push({ id: g.id, person: k, hogar: h.id, lugar: h.lugar, edad: g.edad, decil_lugar: h.decil_lugar, decil_nacional: h.decil_nacional, zona: z, cuadra, raro, ...casa, internet, canales,
				confia_policia: u(k, SZ.confianza + ".policia") < (Sz.confia_policia_municipal ?? CZ.seguridad_zona.ciudad_grande[z].confia_policia_municipal),
				confia_mp: u(k, SZ.confianza + ".mp") < Sz.confia_ministerio_publico });
		}
	}
	return filas.sort((a, b) => (a.id < b.id ? -1 : 1));
}
const ZTXT = { "1_bajo": "baja (marginada)", "2_medio_bajo": "media baja", "3_medio_alto": "media alta", "4_alto": "alta" };
const CTXT = { whatsapp: "WhatsApp", facebook: "Facebook", youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram" };
const fmt = (x) => Math.round(x).toLocaleString("en-US");
export function lineaZona(z) {
	const sv = CZ.servicios[z.lugar][z.zona], rs = CZ.resolucion_zona[z.zona];
	return "ZONA: vive en una zona " + ZTXT[z.zona] + (z.raro === "rico_en_zona_baja" ? ", aunque su hogar está entre el 10 % de más dinero del país" : z.raro === "pobre_en_zona_alta" ? ", aunque su hogar está entre el 10 % de menos dinero del país" : "") +
		". En su zona un trabajador típico gana " + fmt(sv.mediana_ing_por_ocupado) + " MXN al mes y " + Math.round(sv.jefe_prepa_o_mas) + " de cada 100 jefes de hogar terminaron la prepa. Su casa: " + (z.drenaje ? "con drenaje" : "sin drenaje") + ", " + (z.agua_dentro ? "agua dentro" : "sin agua dentro") +
		". De 100 delitos denunciados en zonas así, en " + Math.round(100 * rs.nada) + " no pasa nada. Confía en la policía: " + (z.confia_policia ? "sí" : "no") + "; en el Ministerio Público: " + (z.confia_mp ? "sí" : "no") + ".";
}
export function lineaMedios(z) {
	const red = Object.keys(CTXT).filter((c) => z.canales[c]).map((c) => CTXT[c]);
	return "MEDIOS: " + [z.canales.tv ? "ve televisión" : "no ve televisión", z.canales.radio ? "oye radio" : null].filter(Boolean).join(", ") + "; " + (z.internet ? (red.length ? "en internet usa " + red.join(", ") : "usa internet pero no redes") : "no usa internet") + ".";
}
export function leerZona() { return new Map(leerJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`).map((z) => [z.id, z])); }
if (import.meta.main) {
	if (!ZR) { console.log("zona: las reglas no tienen bloque «zona»; no corre"); process.exit(0); }
	const { leerHogares } = await import("./hogares.mjs");
	const filas = construirZona(leerHogares(leerJSONL(`${CORRIDAS}/bolsillo-10000/genotipos.jsonl`)));
	escribirJSONL(`${CORRIDAS}/bolsillo-10000/zona.jsonl`, filas);
	const cuenta = (f) => filas.reduce((o, z) => { const k = f(z); o[k] = (o[k] ?? 0) + 1; return o; }, {});
	const res = { mins: filas.length, cuadras: new Set(filas.map((f) => f.cuadra)).size, por_zona: cuenta((z) => z.zona), casos_raros: cuenta((z) => z.raro ?? "ninguno"), usa_internet: filas.filter((z) => z.internet).length };
	escribirJSON(`${CORRIDAS}/bolsillo-10000/zona-resumen.json`, res);
	console.log("zona: " + JSON.stringify(res));
}