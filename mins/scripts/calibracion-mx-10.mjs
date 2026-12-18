// Mins 1.0 (item 242): archivo de calibración de trabajo, seguridad y conexiones para México (formato calibracion-trabajo-1).
// Lee las tablas agregadas de datos/mexico/tablas (ENOE 3T-2026, ENVIPE 2026, DENUE nov-2026, Censo 2020) y escribe
// mins/datos-pais/mx-inegi-2024/calibracion-1.0.json. Sin red. Otro país: escribe el mismo formato con sus fuentes (GUIA-calibracion.md §1.0).
// Uso: node mins/scripts/calibracion-mx-10.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAIZ } from "./comun.mjs";

const T = (f) => join(RAIZ, "datos/mexico/tablas", f);
export function csv(texto) {
	const filas = []; let fila = [], campo = "", q = false;
	for (let i = 0; i < texto.length; i++) {
		const c = texto[i];
		if (q) { if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else q = false; } else campo += c; }
		else if (c === '"') q = true; else if (c === ",") { fila.push(campo); campo = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && texto[i + 1] === "\n") i++; fila.push(campo); filas.push(fila); fila = []; campo = ""; }
		else campo += c;
	}
	if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
	const [cab, ...resto] = filas.filter((f) => f.length > 1 || f[0] !== "");
	return resto.map((f) => Object.fromEntries(cab.map((k, i) => [k, f[i] ?? ""])));
}
const leer = (f) => csv(readFileSync(T(f), "utf8"));
const n = (x) => (x === "" || x === undefined ? null : Number(x));
const sha = (f) => createHash("sha256").update(readFileSync(T(f))).digest("hex");
const LUG = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"];
const POS = ["asalariado", "empleador", "por_su_cuenta", "sin_pago"];
const ESC = ["primaria_o_menos", "secundaria", "media_superior", "superior", "posgrado"];
const SECTORES = ["Agricultura, ganadería, forestal, pesca y caza", "Minería", "Electricidad, agua y gas", "Construcción", "Industrias manufactureras",
	"Comercio al por mayor", "Comercio al por menor", "Transportes, correos y almacenamiento", "Información en medios masivos", "Servicios financieros y de seguros",
	"Servicios inmobiliarios y de alquiler", "Servicios profesionales, científicos y técnicos", "Corporativos", "Servicios de apoyo a los negocios y desechos",
	"Servicios educativos", "Servicios de salud y asistencia social", "Esparcimiento, cultura y deporte", "Hospedaje y preparación de alimentos",
	"Otros servicios (excepto gobierno)", "Actividades gubernamentales"];
// SCIAN de 2 dígitos del DENUE → sector de la ENOE (1..20)
const DENUE_A_ENOE = { 11: 1, 21: 2, 22: 3, 23: 4, 31: 5, 43: 6, 46: 7, 48: 8, 51: 9, 52: 10, 53: 11, 54: 12, 55: 13, 56: 14, 61: 15, 62: 16, 71: 17, 72: 18, 81: 19, 93: 20 };

export function construir() {
	const cat = leer("sinco2019_catalogo.csv");
	const op = leer("enoe2026t3_oficio_posicion.csv");
	const ol = leer("enoe2026t3_oficio_lugar.csv");
	const os = leer("enoe2026t3_oficio_sector.csv");
	const sp = leer("enoe2026t3_sector_posicion.csv");
	const ip = leer("enoe2026t3_ingreso_posicion_percentiles.csv");
	const pl = leer("enoe2026t3_posicion_lugar.csv");
	const oficios = {};
	const nombreDe = Object.fromEntries(cat.map((c) => [c.clave, c.nombre.replace(/ﬁ ?/g, "fi").replace(/ﬂ ?/g, "fl")]));
	for (const r of op) {
		const k = r.subgrupo.padStart(3, "0");
		const o = (oficios[k] ??= { nombre: (r.nombre || nombreDe[k] || "").replace(/ﬁ ?/g, "fi").replace(/ﬂ ?/g, "fl"), division: k[0], nombre_division: nombreDe[k[0]] ?? "", posiciones: {}, sectores: {} });
		o.posiciones[r.posicion] = { n_muestra: n(r.n_muestra), ocupados: n(r.ocupados), n_con_ingreso: n(r.n_con_ingreso), p10: n(r.ing_p10), p25: n(r.ing_p25), mediana: n(r.ing_mediana), p75: n(r.ing_p75), p90: n(r.ing_p90), tope_p99: n(r.ing_p99),
			pct_sin_ingreso: n(r.pct_sin_ingreso), pct_informal: n(r.pct_informal), horas_mediana: n(r.horas_mediana) };
	}
	for (const r of os) { const o = oficios[r.sub.padStart(3, "0")]; if (o && n(r.scian) <= 20) o.sectores[r.scian] = n(r.ocupados); }
	const prior = {};
	for (const r of ol) { const k = r.pos + "|" + r.lugar + "|" + r.esc; (prior[k] ??= {})[r.sub.padStart(3, "0")] = n(r.ocupados); }
	const percentiles = Object.fromEntries(["asalariado", "empleador", "por_su_cuenta"].map((p) => [p, ip.map((r) => n(r[p]))]));
	const posicion_lugar = {};
	for (const r of pl) ((posicion_lugar[r.lugar] ??= {})[r.tramo] ??= {})[r.estado_lab] = n(r.pct);
	const sector_posicion = sp.map((r) => ({ scian: n(r.scian), posicion: r.posicion, ocupados: n(r.ocupados), mediana: n(r.ing_mediana), p90: n(r.ing_p90) }));
	const ce = leer("censo2020_adultos_entidad_lugar.csv");
	const entidades = { nombres: {}, por_lugar: Object.fromEntries(LUG.map((l) => [l, {}])) };
	for (const r of ce) { entidades.nombres[r.ENTIDAD] = r.NOM_ENT; entidades.por_lugar[r.lugar][r.ENTIDAD] = n(r.adultos); }
	const el = leer("envipe2026_entidad_lugar.csv"), lug = leer("envipe2026_inseguridad_por_lugar.csv"), esp = leer("envipe2026_espacios_por_lugar.csv");
	const hc = leer("envipe2026_habitos_por_colonia.csv"), ef = leer("envipe2026_efecto_inseguridad.csv"), ent = leer("envipe2026_inseguridad_por_entidad.csv");
	const HAB = ["dejo_comprar_en_linea", "dejo_banca_electronica", "dejo_salir_noche", "dejo_efectivo", "dejo_tarjeta", "dejo_centros_comerciales", "confia_vecinos", "confia_companeros"];
	const seguridad = {
		colonia_insegura: Object.fromEntries(LUG.map((l) => [l, { _lugar: n(lug.find((r) => r.lugar === l).ins_colonia) / 100 }])),
		estado_inseguro: Object.fromEntries(ent.map((r) => [r.cve_ent.padStart(2, "0"), n(r.ins_estado) / 100])),
		victima_2025: Object.fromEntries(lug.map((r) => [r.lugar, n(r.victima_2025) / 100])),
		espacios_inseguros_por_lugar: Object.fromEntries(esp.map((r) => [r.lugar, Object.fromEntries(Object.entries(r).filter(([k]) => !["lugar", "n_muestra"].includes(k)).map(([k, v]) => [k, n(v) / 100]))])),
		habitos: HAB, habitos_por_grupo: {},
		efecto_colonia_nacional: Object.fromEntries(ef.filter((r) => r.lugar === "nacional").map((r) => [r.habito, { insegura: n(r.pct_inseguro_colonia) / 100, segura: n(r.pct_seguro_colonia) / 100 }])),
		nacional: Object.fromEntries(Object.entries(ent.find((r) => r.cve_ent === "00")).filter(([k]) => !["cve_ent", "entidad"].includes(k)).map(([k, v]) => [k, n(v)])),
	};
	for (const r of el) if (r.poco_dato === "False") seguridad.colonia_insegura[r.lugar][r.cve_ent.padStart(2, "0")] = n(r.ins_colonia) / 100;
	for (const r of hc) if (r.poco_dato === "False") seguridad.habitos_por_grupo[r.lugar + "|" + r.tramo + "|" + r.actividad + "|" + r.colonia] = Object.fromEntries(HAB.map((h) => [h, n(r[h]) / 100]));
	const porLC = {};
	for (const r of hc) { const k = r.lugar + "|" + r.colonia, w = n(r.n_muestra); const a = (porLC[k] ??= { w: 0, s: Object.fromEntries(HAB.map((h) => [h, 0])) }); a.w += w; for (const h of HAB) a.s[h] += w * (n(r[h]) ?? 0); }
	seguridad.habitos_por_lugar_colonia = Object.fromEntries(Object.entries(porLC).map(([k, a]) => [k, Object.fromEntries(HAB.map((h) => [h, Math.round((1e4 * a.s[h]) / a.w / 100) / 1e4]))]));
	const dn = leer("denue2026_sector_tamano_lugar.csv"), dt = leer("denue2026_tipos_clave.csv"), dr = leer("denue2026_resumen.csv");
	const denue = { estratos: { 1: "0 a 5", 2: "6 a 10", 3: "11 a 30", 4: "31 a 50", 5: "51 a 100", 6: "101 a 250", 7: "251 y más" }, personal_por_sector_estrato: {}, establecimientos_por_lugar: {}, tipos: {} };
	for (const r of dn) { if (!LUG.includes(r.lugar)) continue; const s = DENUE_A_ENOE[r.sector]; if (!s) continue; const k = r.lugar + "|" + s; const o = (denue.personal_por_sector_estrato[k] ??= {}); o[r.estrato] = (o[r.estrato] ?? 0) + n(r.personal_estimado); }
	denue.establecimientos_por_sector = {};
	for (const r of dn) { if (!LUG.includes(r.lugar)) continue; const s = DENUE_A_ENOE[r.sector]; if (!s) continue; const k = r.lugar + "|" + s; denue.establecimientos_por_sector[k] = (denue.establecimientos_por_sector[k] ?? 0) + n(r.establecimientos); }
	for (const r of dr) denue.establecimientos_por_lugar[r.lugar] = { establecimientos: n(r.establecimientos), por_mil_adultos: n(r.por_mil_adultos) };
	for (const r of dt) { if (!LUG.includes(r.lugar)) continue; const t = (denue.tipos[r.tipo] ??= Object.fromEntries(LUG.map((l) => [l, { n: 0, personal: 0 }]))); t[r.lugar].n += n(r.n); t[r.lugar].personal += n(r.personal_estimado); }
	const archivos = ["sinco2019_catalogo.csv", "enoe2026t3_oficio_posicion.csv", "enoe2026t3_oficio_lugar.csv", "enoe2026t3_oficio_sector.csv", "enoe2026t3_sector_posicion.csv", "enoe2026t3_ingreso_posicion_percentiles.csv", "enoe2026t3_posicion_lugar.csv",
		"censo2020_adultos_entidad_lugar.csv", "envipe2026_entidad_lugar.csv", "envipe2026_inseguridad_por_lugar.csv", "envipe2026_espacios_por_lugar.csv", "envipe2026_habitos_por_colonia.csv", "envipe2026_efecto_inseguridad.csv", "envipe2026_inseguridad_por_entidad.csv",
		"denue2026_sector_tamano_lugar.csv", "denue2026_tipos_clave.csv", "denue2026_resumen.csv"];
	return {
		formato: "calibracion-trabajo-1", id: "mx-inegi-2026-trabajo", pais: "México", es_ejemplo: true,
		nota: "Capa 1.0 (oficio, posición, sector, estado, seguridad y conexiones). ENOE 3T-2026, ENVIPE 2026, DENUE (25-nov-2026) y Censo 2020. Ingresos de la ENOE en pesos de 2026 al mes (ocupación principal). Solo agregados.",
		lugares: LUG, posiciones: POS, escolaridad_enoe: ESC, sectores: SECTORES,
		escolaridad_mins_a_enoe: { sin_escolaridad: "primaria_o_menos", primaria_incompleta: "primaria_o_menos", primaria: "primaria_o_menos", secundaria: "secundaria", media_superior: "media_superior", superior: "superior", posgrado: "posgrado" },
		catalogo: { sinco_2019: { divisiones: 9, grupos_principales: 52, subgrupos: 163, grupos_unitarios: 490, fuente: "INEGI, SINCO 2019" }, scian_2023: { sectores: 20, subsectores: 94, ramas: 305, subramas: 610, clases: 1086, fuente: "INEGI, SCIAN México 2023" }, divisiones: Object.fromEntries(cat.filter((c) => c.nivel === "division").map((c) => [c.clave, c.nombre])) },
		oficios, prior_oficio: prior, ingreso_percentiles_por_posicion: percentiles, posicion_lugar, sector_posicion, entidades, seguridad, denue,
		fuentes_sha256: Object.fromEntries(archivos.map((f) => [f, sha(f)])),
	};
}
if (import.meta.main) {
	const c = construir();
	writeFileSync(join(RAIZ, "mins/datos-pais/mx-inegi-2024/calibracion-1.0.json"), JSON.stringify(c, null, 1) + "\n");
	console.log("calibracion-1.0: " + Object.keys(c.oficios).length + " subgrupos, " + Object.keys(c.prior_oficio).length + " celdas de prior, " + Object.keys(c.seguridad.habitos_por_grupo).length + " grupos de hábitos, " + Object.keys(c.denue.personal_por_sector_estrato).length + " celdas DENUE");
}