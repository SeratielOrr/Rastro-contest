// Mins 1.1 (item 242, agregado de Alan): archivo de calibración de zonas, seguridad por zona y canales (formato calibracion-zona-1).
// Lee las tablas agregadas de datos/mexico/tablas/ (zonas_canales.py) y escribe mins/datos-pais/mx-inegi-2024/calibracion-1.1.json. Sin red.
// Zona = estrato socioeconómico del INEGI de la manzana o UPM (1 bajo, 2 medio bajo, 3 medio alto, 4 alto), el mismo en ENIGH, ENVIPE y ENDUTIH.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const T = "datos/mexico/tablas/";
const leer = (f) => { const [cab, ...ls] = readFileSync(T + f, "utf8").trim().split(/\r?\n/); const c = cab.split(","); return ls.map((l) => Object.fromEntries(l.split(",").map((v, i) => [c[i], v]))); };
const n = (x) => (x === "" || x === undefined ? null : Number(x));
const ZONAS = ["1_bajo", "2_medio_bajo", "3_medio_alto", "4_alto"], LUG = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"];
const zona_por_decil = {};
for (const r of leer("enigh2024_zona_por_decil.csv")) (zona_por_decil[r.lugar] ??= {})[r.decil] = Object.fromEntries(ZONAS.map((z) => [z, n(r[z]) / 100]));
const servicios = {};
for (const r of leer("enigh2024_zona_servicios.csv")) (servicios[r.lugar] ??= {})[r.zona] = { n_muestra: n(r.n_muestra), pct_hogares: n(r.pct_hogares), drenaje_red: n(r.drenaje_red), agua_dentro: n(r.agua_dentro), piso_tierra: n(r.piso_tierra), internet_hogar: n(r.internet_hogar), jefe_prepa_o_mas: n(r.jefe_prepa_o_mas), mediana_ing_hogar: n(r.mediana_ing_hogar), mediana_ing_por_ocupado: n(r.mediana_ing_por_ocupado), mediana_ing_por_ocupado_deciles_4a7: n(r.mediana_ing_por_ocupado_deciles_4a7) };
const casos_raros = Object.fromEntries(leer("enigh2024_casos_raros.csv").map((r) => [r.lugar, { pct_decil10_en_zona_baja: n(r.pct_decil10_en_zona_baja), pct_decil1_en_zona_alta: n(r.pct_decil1_en_zona_alta), pct_hogares_decil10_y_zona_baja: n(r.pct_hogares_decil10_y_zona_baja), pct_hogares_decil1_y_zona_alta: n(r.pct_hogares_decil1_y_zona_alta), n_muestra: n(r.n_muestra) }]));
// ENVIPE por lugar × zona; con poca muestra (n < 200) se usa la zona nacional reescalada al lugar.
const SEGV = ["ins_colonia", "victima", "dejo_comprar_en_linea", "dejo_salir_noche", "dejo_tarjeta", "confia_vecinos", "confia_policia_municipal", "confia_ministerio_publico"];
const envZ = {}; for (const r of leer("envipe2026_zona.csv")) (envZ[r.lugar] ??= {})[r.zona] = { n_muestra: n(r.n_muestra), ...Object.fromEntries(SEGV.map((k) => [k, n(r[k])])) };
const envL = Object.fromEntries(leer("envipe2026_inseguridad_por_lugar.csv").map((r) => [r.lugar, r]));
// Valor nacional = promedio de los lugares pesado por su muestra (la tabla por lugar no trae fila nacional).
if (!envL.nacional) { const ls = Object.values(envL), tot = ls.reduce((a, r) => a + n(r.n_muestra), 0); envL.nacional = Object.fromEntries(Object.keys(ls[0]).filter((k) => k !== "lugar").map((k) => [k, String(ls.reduce((a, r) => a + n(r[k]) * n(r.n_muestra), 0) / tot)])); }
const seguridad_zona = {};
for (const l of LUG) for (const z of ZONAS) {
	const c = envZ[l]?.[z], nac = envZ.nacional[z], o = { n_muestra: c?.n_muestra ?? 0, fuente: c && c.n_muestra >= 200 ? "lugar×zona" : "zona nacional × razón del lugar" };
	for (const k of SEGV) {
		const v = c && c.n_muestra >= 200 ? c[k] : null;
		if (v !== null && v !== undefined && !Number.isNaN(v)) { o[k] = v / 100; continue; }
		// reescala: valor nacional de la zona × (valor del lugar / valor nacional)
		const lv = n(envL[l]?.[k === "victima" ? "victima_2025" : k]), nv = n(envL.nacional?.[k === "victima" ? "victima_2025" : k]);
		o[k] = nac[k] === null ? null : Math.min(0.98, (nac[k] / 100) * (lv && nv ? lv / nv : 1));
	}
	(seguridad_zona[l] ??= {})[z] = o;
}
const resolucion_zona = Object.fromEntries(leer("envipe2026_resolucion_zona.csv").map((r) => [r.zona, { n_delitos: n(r.n_delitos), denuncio: n(r.denuncio) / 100, carpeta: n(r.carpeta) / 100, nada: n(r.nada) / 100, resuelto: n(r.resuelto) / 100, tramite_mas_4h: n(r.tramite_mas_4h) / 100, trato_malo: n(r.trato_malo) / 100, no_denuncio_tiempo_o_desconfianza: n(r.no_denuncio_tiempo_o_desconfianza) / 100 }]));
const CAN = ["tv", "radio", "tv_paga", "streaming_hogar", "internet", "whatsapp", "facebook", "youtube", "tiktok", "instagram", "messenger"];
const canales = {};
for (const r of leer("endutih2024_canales.csv")) ((canales[r.lugar] ??= {})[r.zona] ??= {})[r.tramo] = { n_muestra: n(r.n_muestra), ...Object.fromEntries(CAN.map((k) => [k, n(r[k]) / 100])) };
// celdas chicas (n < 100): se usa la zona nacional del mismo tramo
for (const l of LUG) for (const z of ZONAS) for (const t of ["18-29", "30-59", "60+"]) { const c = canales[l]?.[z]?.[t]; if (!c || c.n_muestra < 100) { ((canales[l] ??= {})[z] ??= {})[t] = { ...canales.nacional[z][t], fuente: "zona nacional (celda chica)" }; } }
const fuentes = ["enigh2024_zona_por_decil.csv", "enigh2024_zona_servicios.csv", "enigh2024_casos_raros.csv", "envipe2026_zona.csv", "envipe2026_resolucion_zona.csv", "endutih2024_canales.csv", "envipe2026_inseguridad_por_lugar.csv"];
const out = { formato: "calibracion-zona-1", id: "mx-inegi-zona-1.1", pais: "México", es_ejemplo: true,
	nota: "Capa 1.1: zona (estrato socioeconómico de la manzana o UPM del INEGI) por hogar, servicios y oportunidades de la zona, seguridad y confianza por zona, resolución de delitos por zona y canales por lugar × zona × edad. ENIGH 2024, ENVIPE 2026, ENDUTIH 2024. Script de datos: datos/mexico/scripts/zonas_canales.py.",
	zonas: ZONAS, nombres_zona: { "1_bajo": "bajo (marginada)", "2_medio_bajo": "medio bajo", "3_medio_alto": "medio alto", "4_alto": "alto" },
	zona_por_decil, servicios, casos_raros, seguridad_zona, resolucion_zona, canales,
	fuentes_sha256: Object.fromEntries(fuentes.map((f) => [f, createHash("sha256").update(readFileSync(T + f)).digest("hex")])) };
writeFileSync("mins/datos-pais/mx-inegi-2024/calibracion-1.1.json", JSON.stringify(out, null, 1) + "\n");
console.log("calibracion-1.1: " + Object.keys(out).join(", "));