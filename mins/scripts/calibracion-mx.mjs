// Construye el archivo de calibración de país (formato «calibracion-1») desde las tablas de datos/mexico/tablas (item 238).
// Es el EJEMPLO que damos: México con INEGI (Censo 2020, ENIGH 2024, ENDUTIH 2024, PREP 2024) y riqueza publicada (WID).
// Otro país u otra fuente: escribe otro archivo con el mismo formato (ver mins/GUIA-calibracion.md) y apunta reglas → calibracion.archivo.
// Uso: node mins/scripts/calibracion-mx.mjs → mins/datos-pais/mx-inegi-2024/calibracion.json. Sin red, determinista.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const T = "datos/mexico/tablas/", fuentes = {};
const csv = (f) => { const b = readFileSync(T + f); fuentes[f] = createHash("sha256").update(b).digest("hex"); const [h, ...ls] = b.toString("utf8").trim().split(/\r?\n/); const k = h.split(","); return ls.map((l) => Object.fromEntries(l.split(",").map((v, i) => [k[i], v]))); };
const num = (v) => (v === "" || v === undefined ? 0 : Number(v));
const LUG = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"];
const r4 = (x) => Math.round(x * 1e4) / 1e4;
// 1. Lugares y pirámide de adultos (Censo 2020): P(lugar | tramo de edad) y % de mujeres por lugar y grupo de 5 años.
const es = csv("censo2020_edad_sexo_por_lugar.csv");
const g5 = ["15-19", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70-74", "75-79"];
const desde = (g) => Number(g.split("-")[0]);
// 15-19: solo 18 y 19 (2 de 5 años, supuesto de reparto uniforme dentro del grupo).
const adultos = (l, g) => { const r = es.find((x) => x.lugar === l && x.edad === g); return r ? num(r.total) * (g === "15-19" ? 0.4 : 1) : 0; };
const tramosLugar = [{ hasta: 29, grupos: g5.slice(0, 3) }, { hasta: 59, grupos: g5.slice(3, 9) }, { hasta: 999, grupos: g5.slice(9) }];
const lugar_por_edad = tramosLugar.map((t) => ({ hasta: t.hasta, p: Object.fromEntries(LUG.map((l) => [l, r4(t.grupos.reduce((n, g) => n + adultos(l, g), 0) / LUG.reduce((n, l2) => n + t.grupos.reduce((m, g) => m + adultos(l2, g), 0), 0))])) }));
const p_mujer = Object.fromEntries(LUG.map((l) => [l, g5.map((g) => { const r = es.find((x) => x.lugar === l && x.edad === g); return { desde: g === "15-19" ? 18 : desde(g), p: r4(num(r.mujeres) / num(r.total)) }; })]));
// Pirámide nacional de 18 a 75 por grupo de 5 años (para el peso por edad). 75 entra en 70-74 (el mundo llega a 75).
const piramide = g5.slice(0, 12).map((g) => ({ desde: g === "15-19" ? 18 : desde(g), hasta: g === "70-74" ? 75 : desde(g) + 4, adultos: Math.round(adultos("nacional", g)) }));
// 2. Ocupación por lugar y tramo de los Mins (ENIGH 2024). limitacion = limitación + otra + sin pago.
const oc = csv("enigh2024_ocupacion_por_tramo_mins.csv"), TR = { "18-24": 24, "25-59": 59, "60-66": 66, "67+": 999 };
const MAPA = { empleo: "empleo", estudia: "estudia", hogar: "hogar", independiente: "independiente", patron: "patron", sin_empleo: "sin_empleo", retiro: "retiro", limitacion: "limitacion", otra: "limitacion", sin_pago: "limitacion" };
const ocupacion = Object.fromEntries(LUG.map((l) => [l, Object.entries(TR).map(([t, hasta]) => { const p = {}; for (const r of oc.filter((x) => x.tramo_mins === t)) p[MAPA[r.ocupacion]] = r4((p[MAPA[r.ocupacion]] ?? 0) + num(r[l]) / 100); return { hasta, p }; })]));
// 3. Ingreso y gasto por decil dentro de cada lugar (ENIGH 2024, pesos de 2024 al mes por hogar).
const dl = csv("enigh2024_deciles_dentro_de_lugar.csv");
const deciles = Object.fromEntries([...LUG, "nacional"].map((l) => [l, dl.filter((r) => r.lugar === l).sort((a, b) => num(a.decil) - num(b.decil)).map((r) => ({ decil: num(r.decil), ingreso_corriente: num(r.ingreso_corriente_mes), ingreso_monetario: num(r.ingreso_monetario_mes), gasto_monetario: num(r.gasto_monetario_mes), n_muestra: num(r.n_muestra) }))]));
// Parte de los hogares de cada lugar (ENIGH 2024): para el decil nacional.
const ih = csv("enigh2024_ingreso_hogar_por_lugar.csv");
// 4. Tamaño de hogar (referencia para comparar, no para sortear).
const th = csv("enigh2024_tamano_hogar_por_lugar.csv");
const tamano_hogar = Object.fromEntries([...LUG, "nacional"].map((l) => [l, Object.fromEntries(th.map((r) => [r.tamano, r4(num(r[l]) / 100)]))]));
// 5. Escolaridad de los adultos por lugar.
const ec = csv("enigh2024_adultos_escolaridad_por_lugar.csv");
const escolaridad = Object.fromEntries(LUG.map((l) => [l, Object.fromEntries(ec.map((r) => [r.escolaridad, r4(num(r[l]) / 100)]))]));
// 6. Patrimonio: vivienda propia por lugar y por decil; auto y tarjeta por decil nacional.
const bd = csv("enigh2024_bienes_por_decil_nacional.csv"), vb = csv("enigh2024_vivienda_bienes_por_lugar.csv");
const fila = (t, k) => t.find((r) => r[""] === k);
const porDecil = (k) => Array.from({ length: 10 }, (_, i) => r4(num(fila(bd, k)[String(i + 1)]) / 100));
const propia = (r) => r4((num(fila(vb, "vivienda_propia_pagada")[r]) + num(fila(vb, "vivienda_propia_pagandose")[r])) / 100);
const rq = csv("riqueza_publicada.csv"), rv = (k) => num(rq.find((r) => r.indicador === k).valor);
const top10 = rv("riqueza_top10_pct") / 100, top1 = rv("riqueza_top1_pct") / 100;
const alfa = r4(1 / (1 - Math.log10(top10 / top1)));
const patrimonio = { vivienda_propia_por_lugar: Object.fromEntries([...LUG, "nacional"].map((l) => [l, propia(l)])), vivienda_propia_por_decil: porDecil("vivienda_propia_pagada").map((v, i) => r4(v + porDecil("vivienda_propia_pagandose")[i])),
	auto_por_decil: porDecil("auto_camioneta"), tarjeta_por_decil: porDecil("tarjeta_credito"), pareto_alfa_riqueza: alfa, pareto_nota: `α de la cola de riqueza con top 10 % = ${top10} y top 1 % = ${top1} (WID 2026, modelo): α = 1 / (1 − log10(top10 / top1)).` };
// 7. Exposición: horas de internet al día por persona (todas, no solo usuarios), por lugar, estrato de la vivienda y edad (ENDUTIH 2024).
const ex = csv("endutih2024_internet_por_estrato.csv");
const EST = ["1_bajo", "2_medio_bajo", "3_medio_alto", "4_alto"], ED = [{ hasta: 29, k: "18-29" }, { hasta: 59, k: "30-59" }, { hasta: 999, k: "60+" }];
const horas = Object.fromEntries([...LUG, "nacional"].map((l) => [l, Object.fromEntries(EST.map((e) => [e, ED.map((d) => { const r = ex.find((x) => x.lugar === l && x.estrato === e && x.edad === d.k); const rn = ex.find((x) => x.lugar === "nacional" && x.estrato === e && x.edad === d.k);
	const usa = r && num(r.n_muestra) >= 30; return { hasta: d.hasta, horas: r4(num((usa ? r : rn).horas_dia_por_persona)), n_muestra: r ? num(r.n_muestra) : 0, de_nacional: !usa }; })]))]));
const horas_ref = num(ex.find((x) => x.lugar === "nacional" && x.estrato === "2_medio_bajo" && x.edad === "18+").horas_dia_por_persona);
// 8. Formalidad (cobertura de salud por el trabajo) por lugar.
const ar = csv("enigh2024_adultos_resumen_por_lugar.csv"), fr = ar.find((r) => r[""] === "pct_trabajo_formal_entre_ocupados");
const formalidad = Object.fromEntries(LUG.map((l) => [l, r4(num(fr[l]) / 100)]));
// 9. Doble jornada (uso del tiempo, nacional): horas de trabajo no pagado por semana.
const ut = csv("enigh2024_uso_tiempo_adultos.csv"), hu = (s, o) => num(ut.find((r) => r.lugar === "nacional" && r.sexo === s && r.ocupacion === o).horas_no_pagado);
const uso_tiempo = { no_pagado_mujer_empleo: hu("mujer", "empleo"), no_pagado_hombre_empleo: hu("hombre", "empleo"), no_pagado_mujer_hogar: hu("mujer", "hogar"), nota: "horas por semana (ENIGH 2024, módulo de uso del tiempo)" };
// 10. Inclinación política por sección (PREP 2024): media y desviación del voto por la coalición ganadora por tipo de sección.
const pp = csv("prep2024_dispersion_seccion_sheinbaum.csv"), sec = (k) => { const r = pp.find((x) => x.lugar === k); return { media: num(r.mean), desv: num(r.std), p10: num(r["10%"]), p90: num(r["90%"]) }; };
const politica = { por_lugar: { cdmx: sec("cdmx"), ciudad_grande: sec("urbana"), ciudad_chica: sec("urbana"), rural: sec("no_urbana") }, nota: "Voto de casillas por sección, no de personas: se asigna por sección (barrio), nunca por ingreso. ciudad grande y chica usan las secciones urbanas fuera de la CDMX; rural, las no urbanas." };
// 11. Salario mínimo (DOF 9-dic-2025, CONASAMI), parte de cada lugar en la Zona Libre de la Frontera Norte (Censo 2020) y ENOE 3T-2026.
const zl = csv("zlfn_poblacion_por_lugar.csv"), ef = csv("enigh2024_efectos_mins.csv");
const smo = ef.filter((r) => r.grupo === "sm_ocupados");
const salario_minimo = { diario: { general: 315.04, frontera: 440.87 }, dias_mes: 30.4, vigente_desde: "2026-01-01", fuente: "DOF 9-dic-2025, Resolución del H. Consejo de Representantes de la CONASAMI (mins/datos-pais/mx-inegi-2024/originales/dof-salarios-minimos-2026.html)",
	parte_frontera: Object.fromEntries(LUG.map((l) => [l, r4(num(zl.find((r) => r.lugar === l).pct_zlfn) / 100)])), frontera_nota: "Zona Libre de la Frontera Norte: 45 municipios del DOF (44 en el Censo 2020; San Felipe estaba en Ensenada).",
	piso_para: ["empleo"], piso_nota: "El piso aplica a quien tiene empleo formal (la formalidad del lugar). Los informales y los que trabajan por su cuenta pueden ganar menos (ENOE).",
	ocupados_enoe: { hasta_1: 0.452, de_1_a_2: 0.325, sin_ingreso: 0.046, no_especificado: 0.09, fuente: "INEGI, ENOE 3T-2026, boletín 703/26 (salarios mínimos equivalentes, base enero de 2026; originales/inegi-enoe-3t2026-boletin.pdf)" },
	ocupados_enigh_2024: Object.fromEntries([...LUG, "nacional"].map((l) => { const r = smo.find((x) => x.valor === l); return [l, { hasta_1: r4(num(r.pct_hasta_1sm) / 100), de_1_a_2: r4(num(r.pct_1a2sm) / 100), sin_ingreso: r4(num(r.pct_sin_ingreso) / 100), formal_hasta_1: r4(num(r.pct_formal_hasta_1sm) / 100) }]; })) };
// 12. Cola alta del ingreso de las personas (lo que la ENIGH no capta): Pareto con α de WID 2026.
const i10 = rv("ingreso_top10_pct_wid") / 100, i1 = rv("ingreso_top1_pct_wid") / 100;
const cola_alta = { alfa_ingreso: r4(1 / (1 - Math.log10(i10 / i1))), parte: 0.01, objetivo_top1: i1, top1_wid: i1, top1_enigh_hogares: rv("ingreso_top1_hogares_enigh") / 100, factor_cuentas_nacionales: rv("factor_scn_entre_enigh"),
	nota: "Ingreso de las personas del 1 % de arriba = percentil 99 × U^(−1/α). α = 1 / (1 − log10(top10 / top1)) con WID 2026 (ingreso antes de impuestos, ajustado a cuentas nacionales). Es un modelo: la ENIGH no capta a los ricos (factor 2.86 frente a cuentas nacionales, CEPAL)." };
// 13. Efectos medidos en la ENIGH 2024 (para calibrar las reglas; quedan aquí para que otro país traiga los suyos).
const efe = (g, v, k) => num(ef.find((r) => r.grupo === g && r.valor === v)[k]);
const efectos = { mediana_ingreso_ocupacion: Object.fromEntries(["empleo", "independiente", "patron", "estudia", "hogar", "sin_empleo", "retiro", "limitacion"].map((o) => [o, efe("ocupacion", o, "mediana_ingreso_perceptores")])),
	mediana_ingreso_escolaridad: Object.fromEntries(["sin_escolaridad", "primaria_incompleta", "primaria", "secundaria", "media_superior", "superior", "posgrado"].map((o) => [o, efe("escolaridad", o, "mediana_ingreso_perceptores")])),
	horas_total_semana: { ...Object.fromEntries(["empleo", "independiente", "patron", "estudia", "hogar", "sin_empleo", "retiro", "limitacion"].map((o) => [o, efe("ocupacion", o, "horas_total_semana")])), mujer_empleo: efe("uso_tiempo", "mujer_empleo", "horas_total_semana") },
	hogares_gasto_mayor_monetario: Object.fromEntries([...LUG, "nacional"].map((l) => [l, r4(num(ih.find((r) => r[""] === "pct_hogares_gasto_mayor_ingreso_monetario")[l]) / 100)])), fuente: "ENIGH 2024 (microdatos), datos/mexico/scripts/salario_cola.py y enigh2024.py" };
const out = {
	formato: "calibracion-1", id: "mx-inegi-2024", pais: "México", es_ejemplo: true,
	nota: "Ejemplo que da Rastro: México con datos públicos de INEGI (Censo 2020, ENIGH 2024, ENDUTIH 2024), INE (PREP 2024) y WID 2026. El usuario puede usar otro país u otra fuente con el mismo formato (mins/GUIA-calibracion.md).",
	lugares: LUG, lugar_por_edad, p_mujer, piramide,
	ocupacion, deciles, parte_hogares: Object.fromEntries(LUG.map((l) => [l, r4(num(ih.find((r) => r[""] === "pct_hogares")[l]) / 100)])),
	precios: { indice: "INPC, base 2ª quincena de julio de 2018 = 100", datos: { mes: "2024-08", valor: 136.013, fuente: "DOF 23-sep-2024 (primaria), según REPORTE-238 §8" }, destino: { mes: "2026-11", valor: 148.176, fuente: "INEGI, boletín 788/26" }, factor: r4(148.176 / 136.013), meses_por_periodo: 1, unidad: "pesos por hogar al mes" },
	tamano_hogar, escolaridad, patrimonio, exposicion: { horas_dia_por_persona: horas, horas_ref, estratos: EST, estrato_por_decil_nacional: [1, 1, 2, 2, 2, 2, 3, 3, 3, 4].map((i) => EST[i - 1]), estrato_nota: "Supuesto de mapeo: los estratos de la vivienda de la ENDUTIH no son deciles; deciles I-II → bajo, III-VI → medio bajo, VII-IX → medio alto, X → alto (proporciones cercanas a las de la muestra de la ENDUTIH)." },
	formalidad, uso_tiempo, politica, salario_minimo, cola_alta, efectos, fuentes_sha256: fuentes,
};
mkdirSync("mins/datos-pais/mx-inegi-2024", { recursive: true });
writeFileSync("mins/datos-pais/mx-inegi-2024/calibracion.json", JSON.stringify(out, null, 1) + "\n");
console.log("calibracion mx-inegi-2024:", Object.keys(fuentes).length, "tablas; α =", alfa, "; factor INPC", out.precios.factor);
