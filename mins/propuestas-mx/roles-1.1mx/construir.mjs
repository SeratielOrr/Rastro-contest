// T18 · Construye, sin red, el paquete de roles de México (formato calibracion-1, bloque «roles_pareja») y las reglas 1.1mx.
// Datos: datos/mexico/tablas/genero2024_*.csv (ENIGH 2024, INEGI; script datos/mexico/scripts/genero2024.py). Supuestos: solo en las reglas.
// Uso: node mins/propuestas-mx/roles-1.1mx/construir.mjs  → datos-pais/mx-inegi-2024/calibracion-roles.json, reglas-1.1mx.json y reglas-1.1c-mx.json (en esta carpeta).
// Otro país: copia calibracion-roles.json, llena «roles_pareja» con tus tablas y cambia roles_mx.archivo en las reglas (LEEME.md).
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url)), RAIZ = join(AQUI, "../../..");
const T = (f) => join(RAIZ, "datos/mexico/tablas", f);
const leer = (f) => readFileSync(T(f), "utf8").replace(/\r\n/g, "\n");
const csv = (f) => { const [cab, ...filas] = leer(f).trim().split("\n"); const k = cab.split(","); return filas.map((l) => Object.fromEntries(l.split(",").map((v, i) => [k[i], v]))); };
// Igual que r() de parametros_mins.py (round de Python a n decimales; aquí no hay empates en los datos: lo comprueba prueba-roles-mx.mjs).
const r = (x, n = 4) => { const f = 10 ** n; return Math.round(Number(x) * f) / f; };
const sha = (b) => createHash("sha256").update(b).digest("hex");
const LUG = ["cdmx", "ciudad_grande", "ciudad_chica", "rural"], ARR = ["los_dos", "solo_el", "solo_ella", "ninguno"];
const FUENTES = ["genero2024_arreglos_pareja.csv", "genero2024_arreglos_por_decil.csv", "genero2024_quien_cuida_si_los_dos_trabajan.csv", "genero2024_empleo_y_menores_de_6.csv", "genero2024_trabajo_domestico_pagado_por_decil.csv"];

export function paquete() {
	const ap = csv(FUENTES[0]), apd = csv(FUENTES[1]), qc = csv(FUENTES[2]), em = csv(FUENTES[3]), td = csv(FUENTES[4]);
	const arreglos = (lg, hijos) => { const e = ap.filter((x) => x.lugar === lg && x.hijos === hijos), s = e.reduce((n, x) => n + Number(x.pct_parejas), 0);
		return Object.fromEntries(ARR.map((a) => { const x = e.find((y) => y.arreglo === a); return [a, { p: r(Number(x.pct_parejas) / s), aporte_ella: r(Number(x.aporte_ella_pct_ingreso_propio) / 100), horas_pagadas_ella: r(x.horas_pagadas_ella, 1), horas_pagadas_el: r(x.horas_pagadas_el, 1), horas_no_pagadas_ella: r(x.horas_no_pagadas_ella, 1), horas_no_pagadas_el: r(x.horas_no_pagadas_el, 1), n_muestra: Number(x.n_muestra) }]; })); };
	const quien = (lg) => Object.fromEntries(["I-III", "IV-VII", "VIII-X"].map((g) => { const e = qc.find((x) => x.lugar === lg && x.deciles === g), n = (k) => Number(e[k]);
		return [g, { otro_adulto: r((n("pct_otra_mujer_adulta_sin_empleo") + n("pct_otro_hombre_adulto_sin_empleo")) / 100), pagado: r((n("pct_trabajadora_del_hogar_pagada") + n("pct_guarderia_pagada")) / 100), nadie: r((n("pct_solo_adolescente_15_17") + n("pct_nadie_en_casa")) / 100), n_muestra: n("n_muestra") }]; }));
	const empleo = (lg) => Object.fromEntries(em.filter((x) => x.sexo === "mujer" && x.lugar === lg).map((x) => [x.menores_de_6, r(Number(x.pct_trabaja) / 100)]));
	const calib = JSON.parse(readFileSync(join(RAIZ, "mins/datos-pais/mx-inegi-2024/calibracion.json"), "utf8"));
	return {
		formato: "calibracion-1",
		id: "mx-inegi-2024-roles",
		pais: "México",
		es_ejemplo: true,
		nota: "Bloque de extensión «roles_pareja» del paquete de país mx-inegi-2024 (formato calibracion-1). Lo lee solo el modo «mx» de las reglas 1.1mx (propuesta T18, no oficial). Cifras de la ENIGH 2024 (INEGI), parejas jefe(a)–cónyuge de distinto sexo, ella menor de 60. Generado por mins/propuestas-mx/roles-1.1mx/construir.mjs; no se edita a mano.",
		lugares: LUG,
		roles_pareja: {
			arreglos: Object.fromEntries(LUG.map((lg) => [lg, { todas: arreglos(lg, "todos"), con_menores_12: arreglos(lg, "con_menores_12") }])),
			arreglos_nota: "p: los_dos, solo_el, solo_ella, ninguno suman 1 (pct_parejas renormalizado). aporte_ella: parte del ingreso propio de la pareja que aporta ella. Horas por semana. n_muestra: parejas en la muestra (sin ponderar). Fuente: genero2024_arreglos_pareja.csv.",
			decil_con_menores: apd.map((x) => Object.fromEntries(ARR.map((a) => [a, r(Number(x[a]) / 100)]))),
			decil_nota: "Parejas con menores de 12, por decil nacional de hogares (genero2024_arreglos_por_decil.csv).",
			empleo_mujer_por_menores_6: Object.fromEntries(LUG.map((lg) => [lg, empleo(lg)])),
			empleo_nota: "Parte de las mujeres en pareja que trabaja, por número de menores de 6 (genero2024_empleo_y_menores_de_6.csv). El módulo solo lo usa si el hogar trae menores_6; los hogares de 1.1 no lo traen.",
			cubre_por_lugar: Object.fromEntries(LUG.map((lg) => [lg, quien(lg)])),
			cubre_nota: "Quién cubre el cuidado cuando los dos trabajan y hay menores de 12, por lugar y grupo de deciles (genero2024_quien_cuida_si_los_dos_trabajan.csv). otro_adulto = otra mujer u otro hombre adulto sin empleo; pagado = trabajadora del hogar o guardería; nadie = solo un adolescente de 15-17 o nadie en casa. En cdmx I-III hay 25 casos y IV-VII 102: dato frágil.",
			gasto_cuidado_mes_por_decil: td.map((x) => r(x.gasto_mensual_mediano_si_pagan, 0)),
			gasto_nota: "Mediana mensual del gasto en trabajo doméstico pagado, por decil nacional, pesos de 2024-08 (genero2024_trabajo_domestico_pagado_por_decil.csv). Se lleva a pesos de hoy con factor_precios.",
			factor_precios: calib.precios.factor,
			factor_precios_nota: "Copiado de calibracion.json → precios.factor (INPC 2024-08 → 2026-11).",
		},
		fuentes: { encuesta: "INEGI, ENIGH 2024, nueva serie, microdatos (https://www.inegi.org.mx/contenidos/programas/enigh/nc/2024/microdatos/)", script: "datos/mexico/scripts/genero2024.py", contraste: "ENUT 2024 solo para contraste (no entra al cálculo)" },
		fuentes_sha256: Object.fromEntries(FUENTES.map((f) => [f, sha(leer(f))])),
		fuentes_sha256_nota: "sha256 del texto con fin de línea LF (igual en un clon con o sin autocrlf).",
	};
}

const SUPUESTOS = {
	nota: "Roles «como en México» (propuesta T18 sobre las reglas 1.1; no oficial; decisión D1 de Alan, 13-dic: «un análisis que hicimos con México»). Puerto del bloque roles_06 de 0.6mx (mexico-datos) que lee los datos del paquete de país (archivo) y deja aquí solo supuestos y efectos.",
	estado: "propuesta; no reemplaza a 1.1 ni a la oficial 0.8",
	modo: "mx",
	modos: ["neutral", "mx"],
	env: "MINS_ROLES",
	modo_nota: "neutral: las reglas 1.1 tal cual (roles.reparto 55/45 sin leer el sexo; quien cuida gana 0.4, +0.15 de tiempo, doble jornada −0.031). mx: arreglo de la pareja por lugar, hijos y decil del dato; en pareja de distinto sexo cuida (o trabaja menos) la mujer con las probabilidades del dato; en mismo sexo se sortea sin leer el sexo; quien solo cuida gana 0.04. MINS_ROLES (neutral | mx) sobreescribe.",
	archivo: "mins/propuestas-mx/roles-1.1mx/datos-pais/mx-inegi-2024/calibracion-roles.json",
	claves: { arreglo: "vida.roles06.arreglo", quien: "vida.roles06.quien", cubre: "vida.roles06.cubre" },
	claves_nota: "Las mismas claves de sorteo de 0.6mx: con los mismos datos, el mismo hogar recibe el mismo arreglo que en mexico-datos.",
	decil_del_arreglo: "decil del hogar DENTRO de su lugar con el ingreso antes de los roles (decisión de Alan en 0.6mx: con el decil nacional el nivel del lugar se contaría dos veces). quienCubre usa el decil nacional final (h.decil_nacional de 1.1).",
	decide: "Quién decide las compras: sorteo 50/50 con roles.sorteo_decide (como en 0.6mx).",
	papeles: { los_dos: { cuida: "trabaja_y_cuida", otro: "trabaja" }, uno_y_medio: { cuida: "cuida_y_trabaja_poco", otro: "provee" }, solo_uno: { cuida: "cuida", otro: "provee" }, ninguno: { cuida: "cuida", otro: "sin_empleo" } },
	ficha: { trabaja_y_cuida: "trabaja y además cuida la casa", trabaja: "trabaja; su pareja también trabaja", cuida_y_trabaja_poco: "cuida la casa y trabaja pocas horas", cuida: "cuida la casa", provee: "aporta el ingreso de la casa", sin_empleo: "ninguno de los dos tiene empleo" },
	ficha_nota: "Texto nuevo que lee Snap en la línea HOGAR («Rol en la casa: …»), fijado antes de la puerta. Con modo neutral la línea es la de 1.1.",
	uno_y_medio: { umbral_horas: 30, horas_completo: 45, horas_poco: 15, f_max: 0.75, nota: "SUPUESTO (de 0.6mx): las horas pagadas de ella en «los dos trabajan» son una mezcla de jornada completa (45 h) y poca (15 h); f = (45 − media del lugar) / 30, tope 0.75. Pendiente medir en la ENIGH la parte de ellas con menos de 30 h." },
	menores_6: { mezcla: { 0: 0.35, 1: 0.4, "2+": 0.25 }, piso: 0.05, nota: "SUPUESTO (de 0.6mx). Solo se usa si el hogar trae menores_6 (los de 1.1 no lo traen)." },
	efectos: {
		horas_ref_total: 55.5, tiempo_por_hora: 0.0081, energia_por_hora_exceso: 0.01, ingreso_cuida_solo_uno: 0.04, nivel_ninguno: 0.6,
		fijos: { "solo_uno/cuida": { tiempo: 0.15, energia: 0.05 }, "ninguno/cuida": { tiempo: 0.15, energia: 0.05 }, "ninguno/sin_empleo": { tiempo: 0, energia: 0 } },
		nota: "Iguales a roles_06 de 0.6mx. tiempo = tiempo_por_hora × (horas_ref_total − horas del papel); horas_ref_total = 55.5 h (él cuando los dos trabajan, ENIGH 2024). ingreso_cuida_solo_uno = 0.04 es el dato (aporte de ella en «solo_el», 2.4 % a 5.7 % según lugar e hijos; decisión de Alan 13-dic en 0.6mx). SUPUESTOS: energia_por_hora_exceso, nivel_ninguno y los fijos (+0.15 tiempo, +0.05 energía para quien cuida sin empleo, supuesto de Alan [internal message]; la ENUT apunta en sentido contrario).",
		aporte: "En los_dos y uno_y_medio quien cuida recibe el multiplicador odds = a/(1−a) con a = aporte_ella del lugar (todas o con_menores_12), con la razón de ingresos base de la pareja; el otro recibe 1.",
	},
	cubre: { grupos_decil: { "I-III": [1, 3], "IV-VII": [4, 7], "VIII-X": [8, 10] }, colchon: 1, rel_otro_adulto: ["padre_mayor", "hijo"], ocupaciones_sin_empleo: ["hogar", "retiro", "sin_empleo"], efectos_adultos: { otro_adulto: { tiempo: 0, energia: 0 }, pagado: { tiempo: 0, energia: 0 }, nadie: { tiempo: -0.03, energia: -0.02 } }, nota: "pagado solo si el disponible del hogar alcanza (colchon 1); si no, nadie. Lo paga todo el hogar en proporción al disponible positivo (decisión de Alan en 0.6mx). efectos_adultos.nadie es SUPUESTO." },
	supuestos: ["uno_y_medio.*", "menores_6.mezcla", "efectos.energia_por_hora_exceso", "efectos.nivel_ninguno", "efectos.fijos", "cubre.efectos_adultos.nadie", "efectos.ingreso_cuida_solo_uno = 0.04 se aplica como multiplicador del ingreso base de quien solo cuida"],
};

// base: versión de reglas sobre la que va roles_mx (1.1 → 1.1mx; 1.1c, reglas del concurso → 1.1c-mx).
export const BASES = { "1.1": "1.1mx", "1.1c": "1.1c-mx" };
export function reglas(base = "1.1") {
	const R = JSON.parse(readFileSync(join(RAIZ, `mins/reglas-${base}.json`), "utf8")), v = BASES[base];
	return { ...R, version: v, nota: `Reglas ${v} (T18, propuesta): reglas ${base} + bloque roles_mx (roles «como en México», modo mx por defecto). Todo lo demás es ${base} sin cambios. ` + R.nota, roles_mx: SUPUESTOS };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	const P = join(AQUI, "datos-pais/mx-inegi-2024/calibracion-roles.json");
	mkdirSync(dirname(P), { recursive: true });
	const a = JSON.stringify(paquete(), null, 1) + "\n";
	writeFileSync(P, a); console.log("calibracion-roles.json " + sha(a));
	for (const [base, v] of Object.entries(BASES)) { const b = JSON.stringify(reglas(base), null, 1) + "\n"; writeFileSync(join(AQUI, `reglas-${v}.json`), b); console.log(`reglas-${v}.json ` + sha(b)); }
}
