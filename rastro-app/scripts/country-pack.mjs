// Construye el paquete de país para la sala /data: un population.json por versión de reglas.
// Lee solo archivos del repo (calibración, reglas, salidas de medir-*, corridas). Sin red. Ningún número escrito a mano:
// los valores oficiales, simulados y las tolerancias salen de los archivos; aquí solo hay etiquetas y textos.
// Uso: node scripts/country-pack.mjs            → escribe runs/_country/
//      node scripts/country-pack.mjs --check    → reconstruye en memoria y compara con lo escrito (exit 1 si difiere)
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = fileURLToPath(new URL("../", import.meta.url));
export const ROOT = join(APP, "..");
export const OUT = join(APP, "runs", "_country");
export const PACK = "mx-inegi-2024";
export const VERSIONS = ["0.7", "0.8", "0.9", "1.0", "1.1"];
export const DEFAULT_VERSION = "1.1";
export const MIN_CASES = 30;
export const FORMAT = "rastro-country-population-1";
const CAL_DIR = `mins/datos-pais/${PACK}`;

const PLACES = { cdmx: "Mexico City", ciudad_grande: "Large city", ciudad_chica: "Small city", rural: "Rural" };
const PLACES_ES = { cdmx: "Ciudad de México", ciudad_grande: "Ciudad grande", ciudad_chica: "Ciudad chica", rural: "Rural" };
const ZONES = { "1_bajo": "Low (marginalised)", "2_medio_bajo": "Lower-middle", "3_medio_alto": "Upper-middle", "4_alto": "High" };
const ZONES_ES = { "1_bajo": "Baja (marginada)", "2_medio_bajo": "Media baja", "3_medio_alto": "Media alta", "4_alto": "Alta" };
const SECTORS_EN = [
	"Agriculture, livestock, forestry, fishing and hunting", "Mining", "Electricity, water and gas", "Construction", "Manufacturing",
	"Wholesale trade", "Retail trade", "Transport, post and storage", "Mass media", "Finance and insurance", "Real estate and rental",
	"Professional, scientific and technical services", "Corporate", "Business support and waste services", "Education", "Health and social care",
	"Leisure, culture and sport", "Lodging and food", "Other services (except government)", "Government",
];
const CHANNELS = ["tv", "radio", "internet", "whatsapp", "facebook", "youtube", "tiktok", "instagram"];
const HABITS = { dejo_comprar_en_linea: ["Stopped buying online", "Dejó de comprar en línea"], dejo_salir_noche: ["Stopped going out at night", "Dejó de salir de noche"], dejo_efectivo: ["Stopped carrying cash", "Dejó de llevar efectivo"] };

// Fuentes: nombre, URL y licencia son metadatos; la cifra oficial con que se comprobó se lee de *_origen.txt.
const SOURCES = [
	{ id: "censo2020", name: "INEGI, Population and Housing Census 2020 (ITER, results by locality)", year: "2020", url: "https://www.inegi.org.mx/contenidos/programas/ccpv/2020/datosabiertos/iter/iter_00_cpv2020_csv.zip", licence: "INEGI, Términos de libre uso", origin: "datos/mexico/tablas/censo2020_origen.txt" },
	{ id: "enigh2024", name: "INEGI, National Household Income and Expenditure Survey (ENIGH) 2024, microdata", year: "2024", url: "https://www.inegi.org.mx/contenidos/programas/enigh/nc/2024/microdatos/", licence: "INEGI, Términos de libre uso", origin: "datos/mexico/tablas/enigh2024_origen.txt" },
	{ id: "endutih2024", name: "INEGI, ICT Availability and Use Survey (ENDUTIH) 2024, open data", year: "2024", url: "https://www.inegi.org.mx/contenidos/programas/endutih/2024/datosabiertos/conjunto_de_datos_endutih_2024_csv.zip", licence: "INEGI, Términos de libre uso", origin: "datos/mexico/tablas/endutih2024_origen.txt" },
	{ id: "enoe2026t3", name: "INEGI, National Occupation and Employment Survey (ENOE), Q3 2026, microdata", year: "2026", url: "https://www.inegi.org.mx/contenidos/programas/enoe/15ymas/microdatos/enoe_2026_trim3_csv.zip", licence: "INEGI, Términos de libre uso", origin: "datos/mexico/tablas/enoe2026t3_origen.txt" },
	{ id: "envipe2026", name: "INEGI, National Victimisation and Public Safety Survey (ENVIPE) 2026, microdata", year: "2026", url: "https://www.inegi.org.mx/contenidos/programas/envipe/2026/microdatos/bd_envipe_2026_csv.zip", licence: "INEGI, Términos de libre uso", origin: "datos/mexico/tablas/envipe2026_origen.txt" },
	{ id: "denue2026", name: "INEGI, National Statistical Directory of Economic Units (DENUE), 25-Nov-2026", year: "2026", url: "https://www.inegi.org.mx/contenidos/masiva/denue/", licence: "INEGI, Términos de libre uso", origin: "datos/mexico/tablas/denue2026_origen.txt" },
	{ id: "prep2024", name: "INE, Preliminary Electoral Results Programme (PREP) 2024, by polling station", year: "2024", url: "https://prep2024.ine.mx/publicacion/nacional/assets/20240603_2005_PREP.zip", licence: "INE, open data terms", origin: "datos/mexico/tablas/prep2024_origen.txt" },
	{ id: "inpc", name: "INEGI, National Consumer Price Index (INPC), Nov-2026 bulletin", year: "2026", url: "https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/inpc/inpc_2q2026_12.pdf", licence: "INEGI, Términos de libre uso", origin: null },
	{ id: "wid2026", name: "World Inequality Lab, World Inequality Report 2026, Mexico sheet", year: "2024", url: "https://wir2026.wid.world/www-site/uploads/2026/09/World_Inequality_Report_2026.pdf", licence: "CC BY-NC-SA 4.0", origin: null },
	{ id: "dof-sm2026", name: "DOF, CONASAMI minimum wage resolution for 2026", year: "2026", url: "https://dof.gob.mx/", licence: "Official text (not protected, LFDA art. 14)", origin: null },
	{ id: "zonas2024", name: "INEGI socioeconomic stratum of the block (ENIGH 2024, ENVIPE 2026, ENDUTIH 2024), joined by Rastro", year: "2024", url: "https://www.inegi.org.mx/", licence: "INEGI, Términos de libre uso", origin: "datos/mexico/tablas/zonas_canales_origen.txt" },
	{ id: "rastro-rules", name: "Rastro rules file (declared assumptions, not data)", year: "2026", url: null, licence: "MIT (Rastro)", origin: null },
];
// T04 · docs/contest/RIGHTS.md §2.1. Si el archivo está en el árbol, se lee de ahí; si no, se usa esta copia exacta.
const ATTRIBUTION = "**Data sources.** Fuente: INEGI, Censo de Población y Vivienda 2020; Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2024; Encuesta Nacional sobre Disponibilidad y Uso de Tecnologías de la Información en los Hogares (ENDUTIH) 2024; Encuesta Nacional de Ocupación y Empleo (ENOE), 3.er trimestre 2026; Encuesta Nacional de Victimización y Percepción sobre Seguridad Pública (ENVIPE) 2026; Directorio Estadístico Nacional de Unidades Económicas (DENUE), 25-nov-2026; Índice Nacional de Precios al Consumidor (INPC). PREP 2024, INE, https://prep2024.ine.mx/publicacion/nacional/base-datos, consultado 2026-12-13. Líneas de pobreza por ingresos, octubre 2024, CONEVAL. World Inequality Report 2026, World Inequality Lab, CC BY-NC-SA 4.0. Rastro aggregated, reordered and transformed these data; the analysis is Rastro's and is not an official position of INEGI, INE or CONEVAL, nor endorsed by them.";

// Nombre en inglés de cada prueba de medir-*. La clave es el nombre exacto en español que escribe el script.
export const CHECK_EN = {
	"lugar: reparto de Mins por lugar = Censo (dada su edad), ±2 puntos": "Place: share of Mins by place = Census (given their age), ±2 points",
	"lugar: el ingreso mediano por hogar sube de rural a CDMX": "Place: median household income rises from rural to Mexico City",
	"peso por edad: con el peso, la parte de 60+ = Censo (±1 punto)": "Age weight: with the weight, the 60+ share = Census (±1 point)",
	"deciles: ingreso medio por lugar y decil = ENIGH 2024 × INPC (±1 %)": "Deciles: mean income by place and decile = ENIGH 2024 × INPC (±1 %)",
	"margen: margen por lugar y decil = (monetario − gasto) / corriente (±0.01), con negativos": "Margin: margin by place and decile = (cash income − spending) / current income (±0.01), negatives allowed",
	"margen: hay hogares con disponible negativo (ENIGH: 29 % gasta más de lo que recibe en efectivo)": "Margin: some households have negative disposable income (ENIGH: 29 % spend more than their cash income)",
	"patrimonio: vivienda propia por lugar = ENIGH 2024 (±3 puntos)": "Assets: home ownership by place = ENIGH 2024 (±3 points)",
	"patrimonio: colchón 0 → 1 → baja el temor al riesgo": "Assets: cushion 0 → 1 lowers fear of risk",
	"hogares: hay hogares de 5 o más (ENIGH: 22.4 %)": "Households: there are households of 5 or more (ENIGH: 22.4 %)",
	"exposición: decil del país I → X → sube la probabilidad de ver el mensaje (Bolsillo)": "Exposure: national decile I → X raises the chance of seeing the message (Bolsillo)",
	"doble jornada (salud congelada): quien cuida y tiene trabajo pagado → baja el tiempo": "Double shift (health frozen): a carer with paid work has less time",
	"supuesto de Alan (salud congelada): quien cuida sin trabajo pagado → sube el tiempo": "Alan's assumption (health frozen): a carer without paid work has more time",
	"cobertura: empleado enfermo grave, formalidad rural → CDMX → sube su disponible": "Coverage: a seriously ill employee, rural → Mexico City formality, gets more disposable income",
	"política: media por lugar = PREP 2024 por sección (±0.03)": "Politics: mean by place = PREP 2024 by section (±0.03)",
	"política: no se correlaciona con el ingreso dentro del lugar (|ρ| < 0.1)": "Politics: no correlation with income within a place (|ρ| < 0.1)",
	"escolaridad: secundaria → superior → sube el ingreso (vía la fórmula)": "Schooling: lower secondary → university raises income (through the formula)",
	"salario mínimo: ningún empleado con piso gana menos de 1 SM": "Minimum wage: no employee with the floor earns less than 1 minimum wage",
	"salario mínimo (informativa): ocupados hasta 1 SM y de 1 a 2 SM frente a la ENOE 3T-2026 (45.2 % y 32.5 %) y la ENIGH 2024 (29.6 % y 32.1 %)": "Minimum wage (informative): workers up to 1 and 1–2 minimum wages vs ENOE Q3-2026 (45.2 % and 32.5 %) and ENIGH 2024 (29.6 % and 32.1 %)",
	"cola alta: la parte del ingreso del 1 % de arriba queda entre la ENIGH (7.3 %) y el WID (25.6 %), meta ≥ 15 %": "Top tail: income share of the top 1 % lies between ENIGH (7.3 %) and WID (25.6 %), target ≥ 15 %",
	"cola alta: hay personas que ganan más que el ingreso medio de un hogar completo": "Top tail: some people earn more than the mean income of a whole household",
	"negativos: parte de hogares con disponible < 0 = ENIGH (gasto > ingreso monetario) ±3 puntos": "Negatives: share of households with disposable income < 0 = ENIGH (spending > cash income) ±3 points",
	"hogares: cada tamaño (1, 2, 3, 4, 5+) = ENIGH 2024 ±3 puntos": "Households: each size (1, 2, 3, 4, 5+) = ENIGH 2024 ±3 points",
	"cola alta (0.9): la parte del 1 % de arriba = objetivo de la calibración ±3 puntos": "Top tail (0.9): top 1 % share = calibration target ±3 points",
	"1.0 no cambia genotipo, fenotipo, hogares ni grupos de 0.9 (sha256 iguales)": "1.0 does not change 0.9's genotype, phenotype, households or groups (same sha256)",
	"posición de los ocupados con pago = ENIGH 2024 (fuente de la ocupación de los Mins) ±5 puntos": "Job position of paid workers = ENIGH 2024 (source of the Mins' occupation) ±5 points",
	"ningún Min gana (ingreso equivalente ENOE) más que el tope p99 de su oficio": "No Min earns (ENOE-equivalent income) more than the p99 cap of their occupation",
	"ingreso del Min más alto → mediana de su oficio más alta (ρ > 0.3)": "Higher Min income → higher median of their occupation (ρ > 0.3)",
	"ejemplo de Alan: ningún trabajador de limpieza (SINCO 962) está en el 1 % de ingreso de los Mins": "Alan's example: no cleaner (SINCO 962) is in the Mins' top 1 % of income",
	"reparto por sector = ENOE ±3 puntos en cada sector": "Share by sector = ENOE ±3 points in every sector",
	"Mins por estado dentro de cada lugar = Censo 2020 (error absoluto medio < 1 punto)": "Mins by state within each place = Census 2020 (mean absolute error < 1 point)",
	"parte que siente insegura su colonia = ENVIPE 2026 por lugar ±4 puntos": "Share who feel their neighbourhood is unsafe = ENVIPE 2026 by place ±4 points",
	"colonia segura → insegura → sube la parte que dejó de comprar en línea": "Safe → unsafe neighbourhood raises the share who stopped buying online",
	"hábitos por miedo (comprar en línea, salir de noche, efectivo) = ENVIPE 2026 nacional ±3 puntos (sin peso por edad)": "Habits dropped out of fear (online shopping, going out at night, cash) = ENVIPE 2026 national ±3 points (no age weight)",
	"todo asalariado está en un centro; todo hogar con menores en una escuela si hay maestros en su lugar; todo hogar tiene tienda": "Every employee is in a workplace; every household with children is in a school if there are teachers in its place; every household has a shop",
	"con las capas de trabajo, escuela y comercio → suben los contactos por Min frente a 0.9": "With the work, school and shop layers, contacts per Min rise vs 0.9",
	"la capa 1.0 es determinista (dos construcciones, mismo sha256)": "The 1.0 layer is deterministic (two builds, same sha256)",
	"1.1 no cambia genotipo, hogares, fenotipo, grupos ni conexiones de 1.0 (sha256 iguales); oficio y posición iguales": "1.1 does not change 1.0's genotype, households, phenotype, groups or links (same sha256); same occupation and position",
	"zona por lugar y decil = ENIGH 2024 (error absoluto medio < 3 puntos)": "Zone by place and decile = ENIGH 2024 (mean absolute error < 3 points)",
	"decil más alto → zona más alta (ρ de Spearman > 0.3)": "Higher decile → higher zone (Spearman ρ > 0.3)",
	"casos raros: hogares del decil 10 en zona baja y del decil 1 en zona alta = ENIGH 2024 (dentro del IC95 binomial)": "Rare cases: decile-10 households in a low zone and decile-1 households in a high zone = ENIGH 2024 (inside the binomial 95 % CI)",
	"colonia insegura por lugar × zona = ENVIPE 2026 ±6 puntos (celdas con 200+ casos en la ENVIPE y 60+ Mins)": "Unsafe neighbourhood by place × zone = ENVIPE 2026 ±6 points (cells with 200+ ENVIPE cases and 60+ Mins)",
	"colonia insegura por lugar sigue = ENVIPE ±4 puntos (como en 1.0)": "Unsafe neighbourhood by place still = ENVIPE ±4 points (as in 1.0)",
	"zona baja → alta: sube la confianza en vecinos y baja la confianza en el Ministerio Público (ENVIPE: 61.5 → 77.3 y 70.6 → 47.8)": "Low → high zone: trust in neighbours rises and trust in the public prosecutor falls (ENVIPE: 61.5 → 77.3 and 70.6 → 47.8)",
	"uso de cada canal por zona × edad = ENDUTIH 2024 ±5 puntos (celdas con 100+ Mins)": "Use of each channel by zone × age = ENDUTIH 2024 ±5 points (cells with 100+ Mins)",
	"más edad → menos TikTok; zona más alta → más Instagram y más internet (ENDUTIH)": "Older → less TikTok; higher zone → more Instagram and more internet (ENDUTIH)",
	"la capa 1.1 es determinista (dos construcciones, mismo sha256)": "The 1.1 layer is deterministic (two builds, same sha256)",
};
// Razón de una línea ya escrita en los informes, para pruebas rojas o con una diferencia conocida.
const REASONS = {
	"zona por lugar y decil = ENIGH 2024 (error absoluto medio < 3 puntos)": ["Neighbouring households share 70 % of the zone draw (a declared assumption); the grouping was not calibrated. The tolerance was not moved.", "mins/reglas-1.1.json zona.nota; mins/1.0/INFORME-1.0.md §7 item 10"],
	"colonia insegura por lugar × zona = ENVIPE 2026 ±6 puntos (celdas con 200+ casos en la ENVIPE y 60+ Mins)": ["One cell lands just outside its tolerance; listed as not achieved. The tolerance was not moved.", "mins/1.0/INFORME-1.0.md §7 item 10"],
	"uso de cada canal por zona × edad = ENDUTIH 2024 ±5 puntos (celdas con 100+ Mins)": ["One cell (TikTok, 18–29, low zone) lands just outside; apps are drawn without correlation between them (declared assumption). The tolerance was not moved.", "mins/1.0/INFORME-1.0.md §7 item 10; mins/reglas-1.1.json zona.supuestos"],
	"posición de los ocupados con pago = ENIGH 2024 (fuente de la ocupación de los Mins) ±5 puntos": ["Passes against ENIGH, but not against ENOE: occupation comes from ENIGH since 0.7, so Mins have more employees and fewer own-account workers than ENOE. Fixing it changes the genotype and reopens the gate.", "mins/1.0/INFORME-1.0.md §7 item 1"],
	"cola alta: la parte del ingreso del 1 % de arriba queda entre la ENIGH (7.3 %) y el WID (25.6 %), meta ≥ 15 %": ["Fixed in 0.9: the Pareto floor is scaled until the calibration target is met.", "mins/REPORTE-reglas-0.9.md"],
	"negativos: parte de hogares con disponible < 0 = ENIGH (gasto > ingreso monetario) ±3 puntos": ["Fixed in 0.9: the margin is spread between households of the same place and decile.", "mins/REPORTE-reglas-0.9.md"],
	"hogares: cada tamaño (1, 2, 3, 4, 5+) = ENIGH 2024 ±3 puntos": ["Fixed in 0.9: extra children start from 1 child (fixed grid).", "mins/REPORTE-reglas-0.9.md"],
	"salario mínimo (informativa): ocupados hasta 1 SM y de 1 a 2 SM frente a la ENOE 3T-2026 (45.2 % y 32.5 %) y la ENIGH 2024 (29.6 % y 32.1 %)": ["Informative only: a Min's income is total income, not only labour income, so it sits between ENOE and ENIGH.", "mins/corridas-*/medir-07.json (detail)"],
};

const r1 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(10 * x) / 10);
const r3 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(1000 * x) / 1000);
const pct = (a, b) => (b ? (100 * a) / b : null);
const sha8 = (s) => createHash("sha256").update(s).digest("hex").slice(0, 8);

function reader() {
	const seen = new Map();
	const raw = (rel) => {
		const buf = readFileSync(join(ROOT, rel));
		if (!seen.has(rel)) seen.set(rel, createHash("sha256").update(buf).digest("hex"));
		return buf;
	};
	const text = (rel) => {
		const b = raw(rel);
		try {
			return new TextDecoder("utf-8", { fatal: true }).decode(b);
		} catch {
			return new TextDecoder("windows-1252").decode(b);
		}
	};
	const csv = (rel) => {
		const [head, ...rest] = text(rel).split(/\r?\n/).filter(Boolean);
		const k = head.split(",");
		return rest.map((l) => Object.fromEntries(l.split(",").map((v, i) => [k[i], v])));
	};
	const jsonl = (rel) => text(rel).split("\n").filter(Boolean).map((l) => JSON.parse(l));
	return {
		text,
		csv,
		json: (rel) => JSON.parse(text(rel)),
		jsonl,
		has: (rel) => existsSync(join(ROOT, rel)),
		inputs: () => [...seen].sort(([a], [b]) => (a < b ? -1 : 1)).map(([path, sha256]) => ({ path, sha256 })),
	};
}

// Tolerancia escrita en el nombre de la prueba («±3 puntos», «< 3 puntos», «±1 %», «±0.01»).
export function tolerance(name) {
	const m = name.match(/±\s*(\d+(?:\.\d+)?)\s*(puntos?|%)?/);
	if (m) return { op: "±", value: Number(m[1]), unit: m[2] === "%" ? "%" : m[2] ? "points" : "abs", text: m[0] };
	const l = name.match(/(\|ρ\|\s*<|<|>)\s*(\d+(?:\.\d+)?)\s*(puntos?)?/);
	if (l) return { op: l[1].replace(/\s/g, ""), value: Number(l[2]), unit: l[3] ? "points" : "abs", text: l[0] };
	return null;
}

function readChecks(io, v) {
	const out = [];
	for (const script of ["medir-07", "medir-10", "medir-11"]) {
		const rel = `mins/corridas-${v}/${script}.json`;
		if (!io.has(rel)) continue;
		for (const p of io.json(rel).pruebas) {
			const reason = REASONS[p.nombre];
			out.push({
				id: `${script}:${sha8(p.nombre)}`,
				script,
				output: rel,
				name: CHECK_EN[p.nombre] ?? null,
				name_es: p.nombre,
				pass: p.pasa === true,
				informative: /informativa/.test(p.nombre),
				tolerance: tolerance(p.nombre),
				detail_es: p.detalle,
				reason: reason ? { text: reason[0], from: reason[1] } : null,
			});
		}
	}
	return out;
}

// Una fila: dato oficial frente a simulado. Si hay tolerancia numérica, pasa o no con la diferencia sin redondear.
function row(o) {
	const diffRaw = o.official !== null && o.official !== undefined && o.simulated !== null && o.simulated !== undefined ? (o.relative ? (100 * (o.simulated - o.official)) / o.official : o.simulated - o.official) : null;
	const tol = o.tol ?? null;
	let pass = null;
	if (tol && diffRaw !== null && tol.op === "±") pass = Math.abs(diffRaw) <= tol.value + 1e-9;
	else if (o.checkPass !== undefined) pass = o.checkPass;
	const n = o.n ?? null, nOff = o.n_official ?? null;
	return {
		id: o.id,
		group: o.group,
		label: o.label,
		label_es: o.label_es,
		unit: o.unit,
		official: o.official === null || o.official === undefined ? null : o.round ? o.round(o.official) : r1(o.official),
		simulated: o.simulated === null || o.simulated === undefined ? null : o.round ? o.round(o.simulated) : r1(o.simulated),
		diff: diffRaw === null ? null : o.relative ? r1(diffRaw) : o.round ? o.round(diffRaw) : r1(diffRaw),
		diff_unit: o.relative ? "%" : o.unit === "%" ? "points" : o.unit,
		tolerance: tol ? tol.text : null,
		pass,
		n,
		n_official: nOff,
		unreliable: (n !== null && n < MIN_CASES) || (nOff !== null && nOff < MIN_CASES),
		source: o.source,
		kind: o.kind ?? "data",
		check: o.check ?? null,
	};
}

const findCheck = (checks, prefix) => checks.find((c) => c.name_es.startsWith(prefix)) ?? null;
const parseDetail = (c) => {
	try {
		return c ? JSON.parse(c.detail_es) : null;
	} catch {
		return null;
	}
};

function who(io, v, checks, calib, real) {
	const rows = [];
	const m7 = io.json(`mins/corridas-${v}/medir-07.json`), AD = m7.antes_despues;
	const nMins = io.text(`mins/corridas-${v}/bolsillo-10000/genotipos.jsonl`).split("\n").filter(Boolean).length;
	// Edad
	const cAge = findCheck(checks, "peso por edad");
	for (const k of ["18-29", "30-59", "60+"]) rows.push(row({ id: `age-${k}`, group: "age", label: `Age ${k}`, label_es: `Edad ${k}`, unit: "%", official: AD.edad.censo[k], simulated: AD.edad.mins_0_7_con_peso[k], n: nMins, source: "censo2020", tol: k === "60+" ? cAge?.tolerance : null, check: k === "60+" ? cAge?.id : null }));
	// Lugar
	const cPlace = findCheck(checks, "lugar: reparto"), dPlace = parseDetail(cPlace);
	if (dPlace) for (const l of calib.lugares) rows.push(row({ id: `place-${l}`, group: "place", label: PLACES[l], label_es: PLACES_ES[l], unit: "%", official: dPlace[l][1], simulated: dPlace[l][0], n: nMins, source: "censo2020", tol: cPlace.tolerance, check: cPlace.id }));
	// Hogares por tamaño
	const cHh = findCheck(checks, "hogares: cada tamaño");
	for (const k of ["1", "2", "3", "4", "5+"]) rows.push(row({ id: `household-${k}`, group: "household", label: `${k} ${k === "1" ? "person" : "people"}`, label_es: `${k} ${k === "1" ? "persona" : "personas"}`, unit: "%", official: AD.hogares.enigh_2024[k], simulated: AD.hogares["0.7"][k], n: AD.hogares.n_0_7, source: "enigh2024", tol: cHh?.tolerance, check: cHh?.id ?? null }));
	// Ocupación por tramo (dato de realismo.json, ENIGH 2024)
	const OCC = [["studies-18-24", "Studying, 18–24", "Estudia, 18-24", "18-24", "estudia", "estudia_18_24"], ["home-18-24", "Home duties, 18–24", "Hogar, 18-24", "18-24", "hogar", "hogar_18_24"], ["unemployed-25-59", "Without a job, 25–59", "Sin empleo, 25-59", "25-59", "sin_empleo", "sin_empleo_25_59"], ["retired-67", "Retired, 67+", "Retiro, 67+", "67+", "retiro", "retiro_67"]];
	for (const [id, en, es, band, k, dk] of OCC) rows.push(row({ id: `occupation-${id}`, group: "occupation", label: en, label_es: es, unit: "%", official: real.dato[dk], simulated: AD.ocupacion["0.7"][band]?.[k] ?? 0, source: "enigh2024" }));
	// Ingreso por decil y lugar, y margen
	const cDec = findCheck(checks, "deciles:"), cMar = findCheck(checks, "margen: margen por lugar");
	for (const l of calib.lugares)
		for (const d of m7.deciles_lugar[l]) {
			const nOff = calib.deciles[l][d.d - 1].n_muestra;
			rows.push(row({ id: `income-${l}-${d.d}`, group: "income", label: `${PLACES[l]}, decile ${d.d}`, label_es: `${PLACES_ES[l]}, decil ${d.d}`, unit: "MXN", official: d.oficial, simulated: d.simulado, relative: true, round: Math.round, n: d.hogares, n_official: nOff, source: "enigh2024", tol: cDec?.tolerance, check: cDec?.id ?? null }));
			rows.push(row({ id: `margin-${l}-${d.d}`, group: "margin", label: `${PLACES[l]}, decile ${d.d}`, label_es: `${PLACES_ES[l]}, decil ${d.d}`, unit: "ratio", official: d.margen_oficial, simulated: d.margen_simulado, round: r3, n: d.hogares, n_official: nOff, source: "enigh2024", tol: cMar?.tolerance, check: cMar?.id ?? null }));
		}
	// Gasta más de lo que recibe
	const cNeg = findCheck(checks, "negativos:"), ef = calib.efectos.hogares_gasto_mayor_monetario;
	rows.push(row({ id: "negative-national", group: "negative", label: "All places", label_es: "Todo el país", unit: "%", official: 100 * ef.nacional, simulated: AD.ingreso["0.7"].negativos, n: AD.hogares.n_0_7, source: "enigh2024", tol: cNeg?.tolerance, check: cNeg?.id ?? null }));
	for (const l of calib.lugares) rows.push(row({ id: `negative-${l}`, group: "negative", label: PLACES[l], label_es: PLACES_ES[l], unit: "%", official: 100 * ef[l], simulated: AD.ingreso.por_lugar[l].negativos, n: AD.ingreso.por_lugar[l].hogares, source: "enigh2024" }));
	// El 1 % de arriba
	if (m7.cola_alta) {
		const cTop = findCheck(checks, "cola alta (0.9)") ?? findCheck(checks, "cola alta: la parte");
		rows.push(row({ id: "top1-wid", group: "top1", label: "Income share of the top 1 % (WID)", label_es: "Parte del ingreso del 1 % de arriba (WID)", unit: "%", official: m7.cola_alta.top1_wid, simulated: m7.cola_alta.top1_pct, source: "wid2026", tol: cTop?.tolerance?.op === "±" ? cTop.tolerance : null, checkPass: cTop?.pass, check: cTop?.id ?? null }));
		rows.push(row({ id: "top1-enigh", group: "top1", label: "Income share of the top 1 % (ENIGH households)", label_es: "Parte del ingreso del 1 % de arriba (hogares ENIGH)", unit: "%", official: m7.cola_alta.top1_enigh, simulated: m7.cola_alta.top1_pct, source: "enigh2024" }));
	}
	// Vivienda propia y política
	const cHome = findCheck(checks, "patrimonio: vivienda"), dHome = parseDetail(cHome);
	if (dHome) for (const l of calib.lugares) rows.push(row({ id: `home-${l}`, group: "home", label: PLACES[l], label_es: PLACES_ES[l], unit: "%", official: dHome[l][1], simulated: dHome[l][0], source: "enigh2024", tol: cHome.tolerance, check: cHome.id }));
	const cPol = findCheck(checks, "política: media"), dPol = parseDetail(cPol);
	if (dPol) for (const l of calib.lugares) rows.push(row({ id: `politics-${l}`, group: "politics", label: PLACES[l], label_es: PLACES_ES[l], unit: "share", official: dPol[l][1], simulated: dPol[l][0], round: r3, source: "prep2024", tol: cPol.tolerance, check: cPol.id }));
	// Salario mínimo (informativa)
	if (m7.salario_minimo) {
		const S = m7.salario_minimo, cSm = findCheck(checks, "salario mínimo (informativa)");
		rows.push(row({ id: "minwage-enoe", group: "minwage", label: "Workers earning up to 1 minimum wage (ENOE)", label_es: "Ocupados hasta 1 SM (ENOE)", unit: "%", official: 100 * S.enoe.hasta_1, simulated: S.ocupados_hasta_1, source: "enoe2026t3", check: cSm?.id ?? null }));
		rows.push(row({ id: "minwage-enigh", group: "minwage", label: "Workers earning up to 1 minimum wage (ENIGH)", label_es: "Ocupados hasta 1 SM (ENIGH)", unit: "%", official: 100 * S.enigh_2024.hasta_1, simulated: S.ocupados_hasta_1, source: "enigh2024", check: cSm?.id ?? null }));
	}
	return { rows, nMins };
}

// Posición de los ocupados con pago según la ENIGH, desde las tablas: proporción nacional por tramo
// (empleo, patrón, independiente) pesada con la población de la ENOE por tramo (método de PREGUNTAS P18).
export function positionFromTables(io) {
	const o = io.csv("datos/mexico/tablas/enigh2024_ocupacion_por_tramo_mins.csv"), pob = {};
	for (const x of io.csv("datos/mexico/tablas/enoe2026t3_posicion_lugar.csv")) pob[x.tramo] = (pob[x.tramo] ?? 0) + Number(x.personas);
	const K = { asalariado: "empleo", empleador: "patron", por_su_cuenta: "independiente" }, sum = {};
	for (const [pos, k] of Object.entries(K)) sum[pos] = Object.keys(pob).reduce((a, t) => a + pob[t] * Number(o.find((x) => x.tramo_mins === t && x.ocupacion === k)?.nacional ?? 0), 0);
	const tot = Object.values(sum).reduce((a, b) => a + b, 0);
	return Object.fromEntries(Object.keys(K).map((p) => [p, (100 * sum[p]) / tot]));
}

// Cómo se calcula cada grupo cuya definición no es la obvia (P1-3 actualización D).
export const HOW = {
	margin: ["(cash income − cash spending) / current income. The margin column of datos/mexico/tablas/enigh2024_deciles_dentro_de_lugar.csv divides by cash income instead, so it reads lower (rural decile 1: −0.793 there, −0.541 here).", "(ingreso monetario − gasto monetario) / ingreso corriente. La columna de margen de datos/mexico/tablas/enigh2024_deciles_dentro_de_lugar.csv divide entre el monetario, por eso se ve más baja (rural decil 1: −0.793 ahí, −0.541 aquí)."],
	age: ["Adults 18–74: the Census pyramid in the calibration stops at the 70–74 group. With 75+ included, the 60+ share would be 16.3 %, not 13.3 %.", "Adultos de 18 a 74: la pirámide del Censo en la calibración termina en 70-74. Con 75+, la parte de 60+ sería 16.3 %, no 13.3 %."],
	place: ["Official = the share expected given the Mins' ages (Census place by age), as mins/scripts/medir-07.mjs checks it; not the plain Census adult share (Mexico City 8.2 %).", "Oficial = la parte esperada dada la edad de los Mins (lugar por edad del Censo), como la prueba medir-07; no la parte simple de adultos del Censo (CDMX 8.2 %)."],
	sector: ["Shares of workers in SCIAN sectors 1–20; ENOE's sector 21 (not specified) is left out of the total (with it, manufacturing would be 16.0 instead of 16.2).", "Partes de los ocupados en los sectores SCIAN 1-20; el «21 No especificado» de la ENOE queda fuera del total (con él, manufactura sería 16.0 en vez de 16.2)."],
};

function work(io, v, checks) {
	const rows = [];
	const tRel = `mins/corridas-${v}/bolsillo-10000/trabajo.jsonl`;
	if (!io.has(tRel)) return { rows, T: null };
	const CT = io.json(`${CAL_DIR}/calibracion-1.0.json`), T = io.jsonl(tRel);
	// Posición: lo que escribe medir-10 (simulado, ENIGH y ENOE)
	const cPos = findCheck(checks, "posición de los ocupados");
	const fromTable = positionFromTables(io);
	if (cPos)
		for (const m of cPos.detail_es.matchAll(/(asalariado|empleador|por_su_cuenta) ([\d.]+) \(ENIGH ([\d.]+), ENOE ([\d.]+)\)/g)) {
			const name = { asalariado: ["Employee", "Asalariado"], empleador: ["Employer", "Empleador"], por_su_cuenta: ["Own account", "Por su cuenta"] }[m[1]];
			rows.push({
				...row({ id: `position-${m[1]}-enigh`, group: "position", label: `${name[0]} (vs ENIGH)`, label_es: `${name[1]} (frente a ENIGH)`, unit: "%", official: Number(m[3]), simulated: Number(m[2]), source: "enigh2024", tol: cPos.tolerance, check: cPos.id }),
				official_from_table: r1(fromTable[m[1]]),
				official_note: "The official value is a literal typed in mins/scripts/medir-10.mjs; the table figure is recomputed from datos/mexico/tablas/enigh2024_ocupacion_por_tramo_mins.csv, weighted by the ENOE population per age band (mins/1.0/PREGUNTAS.md P18).",
				official_note_es: "El valor oficial es el literal escrito en medir-10.mjs; el de tabla se recalcula de enigh2024_ocupacion_por_tramo_mins.csv pesado con la población por tramo de la ENOE (PREGUNTAS P18).",
			});
			rows.push(row({ id: `position-${m[1]}-enoe`, group: "position", label: `${name[0]} (vs ENOE, not checked)`, label_es: `${name[1]} (frente a ENOE, sin prueba)`, unit: "%", official: Number(m[4]), simulated: Number(m[2]), source: "enoe2026t3" }));
		}
	// Sector: como medir-10
	const cSec = findCheck(checks, "reparto por sector");
	const oc = T.filter((t) => ["asalariado", "empleador", "por_su_cuenta", "sin_pago"].includes(t.posicion));
	const sp = {};
	for (const r of CT.sector_posicion) if (r.scian <= 20) sp[r.scian] = (sp[r.scian] ?? 0) + r.ocupados;
	const totS = Object.values(sp).reduce((a, b) => a + b, 0);
	for (const s of Object.keys(sp).map(Number).sort((a, b) => a - b)) {
		const n = oc.filter((t) => t.sector === s).length;
		rows.push(row({ id: `sector-${s}`, group: "sector", label: SECTORS_EN[s - 1], label_es: CT.sectores[s - 1], unit: "%", official: pct(sp[s], totS), simulated: pct(n, oc.length), n, source: "enoe2026t3", tol: cSec?.tolerance, check: cSec?.id ?? null }));
	}
	return { rows, T, CT };
}

function safety(io, v, checks, T, CT) {
	const rows = [];
	if (!T) return rows;
	// En 1.1 la zona ajusta la colonia: manda la prueba de medir-11 («sigue = ENVIPE»); en 1.0, la de medir-10.
	const cCol = findCheck(checks, "colonia insegura por lugar sigue") ?? findCheck(checks, "parte que siente insegura");
	for (const l of CT.lugares) {
		const M = T.filter((t) => t.lugar === l);
		rows.push(row({ id: `unsafe-${l}`, group: "unsafe", label: PLACES[l], label_es: PLACES_ES[l], unit: "%", official: 100 * CT.seguridad.colonia_insegura[l]._lugar, simulated: pct(M.filter((t) => t.colonia === "insegura").length, M.length), n: M.length, source: "envipe2026", tol: cCol?.tolerance, check: cCol?.id ?? null }));
	}
	const cHab = findCheck(checks, "hábitos por miedo");
	for (const [k, [en, es]] of Object.entries(HABITS)) rows.push(row({ id: `habit-${k}`, group: "habits", label: en, label_es: es, unit: "%", official: CT.seguridad.nacional[k], simulated: pct(T.filter((t) => t.habitos[k]).length, T.length), n: T.length, source: "envipe2026", tol: cHab?.tolerance, check: cHab?.id ?? null }));
	// Conexiones: tamaño de la red (sin dato oficial que comparar)
	const res = io.json(`mins/corridas-${v}/bolsillo-10000/trabajo-resumen.json`);
	const g09 = io.text(`mins/corridas-${v}/bolsillo-10000/grupos.jsonl`).split("\n").filter(Boolean).length;
	const cLink = findCheck(checks, "con las capas de trabajo");
	rows.push(row({ id: "links-household-group", group: "links", label: "Household and group links (0.9 layers)", label_es: "Aristas de hogar y grupo (capas de 0.9)", unit: "count", official: null, simulated: g09, round: Math.round, source: "rastro-rules", kind: "assumption", check: cLink?.id ?? null }));
	for (const [k, n] of Object.entries(res.aristas)) rows.push(row({ id: `links-${k}`, group: "links", label: `${{ trabajo: "Work", jefe: "Boss", comercio: "Shop", salud: "Health", escuela: "School" }[k] ?? k} links`, label_es: `Aristas de ${k}`, unit: "count", official: null, simulated: n, round: Math.round, source: "denue2026", kind: "assumption", check: cLink?.id ?? null }));
	return rows;
}

function zone(io, v, checks, T, calib) {
	const rows = [];
	const zRel = `mins/corridas-${v}/bolsillo-10000/zona.jsonl`;
	if (!io.has(zRel) || !T) return rows;
	const CZ = io.json(`${CAL_DIR}/calibracion-1.1.json`), Zr = io.jsonl(zRel), TB = new Map(T.map((t) => [t.id, t]));
	const Z = Zr.map((z) => ({ ...z, colonia: TB.get(z.id).colonia }));
	// Zona por lugar (hogares)
	const hh = new Map();
	for (const z of Z) if (!hh.has(z.hogar)) hh.set(z.hogar, z);
	const H = [...hh.values()];
	const cZone = findCheck(checks, "zona por lugar y decil");
	for (const l of calib.lugares) {
		const s = H.filter((h) => h.lugar === l);
		for (const zk of CZ.zonas) {
			const n = s.filter((h) => h.zona === zk).length;
			rows.push(row({ id: `zone-${l}-${zk}`, group: "zone", label: `${PLACES[l]} · ${ZONES[zk]}`, label_es: `${PLACES_ES[l]} · ${ZONES_ES[zk]}`, unit: "%", official: CZ.servicios[l][zk].pct_hogares, simulated: pct(n, s.length), n, n_official: CZ.servicios[l][zk].n_muestra, source: "enigh2024", check: cZone?.id ?? null }));
		}
	}
	// Colonia insegura por lugar × zona (mismas celdas que medir-11)
	const cCz = findCheck(checks, "colonia insegura por lugar × zona");
	for (const l of calib.lugares)
		for (const zk of CZ.zonas) {
			const c = CZ.seguridad_zona[l][zk], g = Z.filter((x) => x.lugar === l && x.zona === zk);
			if (g.length < 60 || c.fuente !== "lugar×zona") continue;
			rows.push(row({ id: `unsafe-zone-${l}-${zk}`, group: "unsafe-zone", label: `${PLACES[l]} · ${ZONES[zk]}`, label_es: `${PLACES_ES[l]} · ${ZONES_ES[zk]}`, unit: "%", official: 100 * c.ins_colonia, simulated: pct(g.filter((x) => x.colonia === "insegura").length, g.length), n: g.length, n_official: c.n_muestra, source: "envipe2026", tol: cCz?.tolerance, check: cCz?.id ?? null }));
		}
	// Canales por zona × edad (nacional), celdas con 100+ Mins como medir-11
	const cCh = findCheck(checks, "uso de cada canal");
	const tramo3 = (e) => (e <= 29 ? "18-29" : e <= 59 ? "30-59" : "60+");
	for (const zk of CZ.zonas)
		for (const t of ["18-29", "30-59", "60+"]) {
			const g = Z.filter((x) => x.zona === zk && tramo3(x.edad) === t);
			if (g.length < 100) continue;
			const ref = CZ.canales.nacional[zk][t];
			for (const k of CHANNELS) rows.push(row({ id: `channel-${zk}-${t}-${k}`, group: "channels", label: `${ZONES[zk]} · ${t} · ${k}`, label_es: `${ZONES_ES[zk]} · ${t} · ${k}`, unit: "%", official: 100 * ref[k], simulated: pct(g.filter((x) => (k === "internet" ? x.internet : x.canales[k])).length, g.length), n: g.length, n_official: ref.n_muestra, source: "endutih2024", tol: cCh?.tolerance, check: cCh?.id ?? null }));
		}
	return rows;
}

// Lo que no está calibrado: cada supuesto con su valor leído del archivo de reglas.
function assumptions(R) {
	const A = [];
	const add = (id, [title, title_es], [text, text_es], param, value) => value !== undefined && value !== null && A.push({ id, title, title_es, text, text_es, param, value, source: "rastro-rules" });
	add("network-closeness", ["Network closeness per layer", "Cercanía de la red por capa"], ["How strongly two linked Mins influence each other, per layer. There is no public data for it; these are starting values.", "Cuánto se influyen dos Mins conectados, por capa. No hay dato público; son valores de arranque."], "red.cercania + trabajo.conexiones.cercania", R.red?.cercania ? { ...R.red.cercania, ...(R.trabajo?.conexiones?.cercania ?? {}) } : undefined);
	add("network-scale", ["Workplace size at scale", "Tamaño de los centros a escala"], ["Each Min stands for thousands of adults, so a workplace holds only a few Mins. Sizes follow DENUE staff bands, but the Mins per band are chosen.", "Cada Min vale por miles de adultos, así que un centro junta a pocos Mins. Los tamaños siguen los estratos de personal del DENUE; los Mins por estrato se eligieron."], "trabajo.conexiones.mins_por_estrato", R.trabajo?.conexiones?.mins_por_estrato);
	add("zone-sharing", ["Shared zone between neighbours", "Zona compartida entre vecinos"], ["Households in the same block share part of their zone draw, so neighbours tend to live in the same zone. The share of each zone by decile is data; the grouping is not.", "Los hogares de la misma cuadra comparten parte del sorteo de zona. La parte de cada zona por decil es dato; la agrupación no."], "zona.mezcla_cuadra", R.zona?.mezcla_cuadra);
	add("fear-correlation", ["Fear habits move together", "Los miedos se mueven juntos"], ["A person's fear habits (cash, night, online) share a common fear factor. Each habit alone matches ENVIPE; how they move together is not calibrated.", "Los hábitos por miedo de una persona comparten un miedo común. Cada hábito cuadra con la ENVIPE; cómo se mueven juntos no se calibró."], "trabajo.seguridad.mezcla_miedo", R.trabajo?.seguridad?.mezcla_miedo);
	add("ad-channels", ["Who can see the ad", "Quién puede ver el anuncio"], ["The ad is assumed to be digital and seen only by people who use one of these channels. There is no public data on who sees which ad.", "Se supone que el anuncio es digital y solo lo ve quien usa alguno de estos canales. No hay dato público de quién ve qué anuncio."], "zona.campana.canales_anuncio", R.zona?.campana?.canales_anuncio);
	add("neighbourhood-wage", ["Neighbourhood effect on pay is not applied", "El efecto de vecindario en el sueldo no se aplica"], ["With the same income decile, people in a high zone earn more. That is data, but the Mins keep the income of their decile.", "Con el mismo decil, en zona alta se gana más. Es dato, pero los Mins conservan el ingreso de su decil."], "zona.supuestos", R.zona ? "not applied" : undefined);
	add("assets-cushion", ["Asset cushion lowers fear of risk", "El patrimonio baja el temor al riesgo"], ["Owning a home, a car, a card or wealth gives a cushion that lowers fear of risk. The weights and the effect size have no INEGI data (ENFIH 2019 would be needed).", "Vivienda, auto, tarjeta o riqueza dan un colchón que baja el temor al riesgo. Los pesos y el efecto no tienen dato del INEGI (haría falta la ENFIH 2019)."], "patrimonio.colchon, patrimonio.efecto_teme_riesgo", R.patrimonio ? { ...R.patrimonio.colchon, efecto_teme_riesgo: R.patrimonio.efecto_teme_riesgo } : undefined);
	add("carer-time", ["Carers have more free time", "Quien cuida tiene más tiempo libre"], ["Alan's declared assumption: whoever cares for the home has more free time and a little more mental energy. Time-use data (ENUT) points the other way for carers with paid work, which the double-shift rule covers.", "Supuesto declarado de Alan: quien cuida la casa tiene más tiempo libre y un poco más de energía mental. La ENUT apunta al revés para quien además trabaja con pago; eso lo cubre la doble jornada."], "roles.efectos.cuida", R.roles?.efectos?.cuida);
	add("exposure-weight", ["Internet hours change the chance of seeing a message", "Las horas de internet cambian la probabilidad de ver un mensaje"], ["Hours online come from ENDUTIH; how much one more hour raises the chance of seeing a message is a declared weight.", "Las horas salen de la ENDUTIH; cuánto sube la probabilidad de ver un mensaje por cada hora es un peso declarado."], "exposicion.datos.peso", R.exposicion?.datos?.peso);
	add("group-homophily", ["Friends look alike", "Los amigos se parecen"], ["Group links are drawn with this similarity between friends and this number of contacts per Min. Starting values, not data.", "Los grupos se sortean con esta semejanza entre amigos y estos contactos por Min. Valores de arranque, no datos."], "grupos.homofilia, grupos.contactos_por_min", R.grupos ? { homofilia: R.grupos.homofilia, contactos_por_min: R.grupos.contactos_por_min } : undefined);
	return A;
}

// Índice de distancia del informe comparativo (§4): media de |Mins − dato| en las filas de edad, ocupación,
// tamaño de hogar (20 puntos por tamaño si no hay hogares), negativos y el 1 % de arriba (WID).
export function distanceIndex(real) {
	const D = real.dato, out = [];
	for (const v of Object.keys(real).filter((k) => k !== "dato")) {
		const o = real[v], e = [];
		for (const k of ["mayores_60", "estudia_18_24", "retiro_67", "sin_empleo_25_59"]) e.push(Math.abs(o[k] - D[k]));
		for (const k of ["1", "2", "3", "4", "5+"]) e.push(o.hogares ? Math.abs(o.hogares[k] - D.hogares[k]) : 20);
		e.push(Math.abs((o.negativos_hogares ?? o.negativos_mins) - D.negativos_hogares));
		e.push(Math.abs(o.top1_personas - D.top1.wid_personas));
		out.push({ version: v, points: r1(e.reduce((a, b) => a + b, 0) / e.length), rows: e.length, inherited_from: null });
	}
	return out;
}

function sources(io) {
	const fuentes = io.text("datos/mexico/fuentes.md");
	const m = fuentes.match(/Fecha de descarga de todo: \*\*(\d+)-(\w+)-(\d{4})\*\*/);
	const months = { ene: "01", feb: "02", mar: "03", abr: "04", may: "05", jun: "06", jul: "07", ago: "08", sep: "09", oct: "10", nov: "11", dic: "12" };
	const read = m ? `${m[3]}-${months[m[2]]}-${m[1].padStart(2, "0")}` : null;
	return SOURCES.map((s) => {
		let checked = [];
		if (s.origin) checked = io.text(s.origin).split(/\r?\n/).filter((l) => /comprobaci|referencia oficial|posici.n %|poblacion_nacional/i.test(l)).map((l) => l.trim());
		return { id: s.id, name: s.name, year: s.year, url: s.url, read: s.id === "rastro-rules" ? null : read, licence: s.licence, origin_file: s.origin, checked_against_es: checked };
	});
}

function attribution(io) {
	if (io.has("docs/contest/RIGHTS.md")) {
		const t = io.text("docs/contest/RIGHTS.md").match(/^> (\*\*Data sources\.\*\*.+)$/m);
		if (t) return { text: t[1], from: "docs/contest/RIGHTS.md §2.1 (T04)" };
	}
	return { text: ATTRIBUTION, from: "docs/contest/RIGHTS.md §2.1 (T04)" };
}

export function buildVersion(v, io = reader(), shared = {}) {
	const R = io.json(`mins/reglas-${v}.json`);
	const calib = io.json(R.calibracion.archivo);
	const real = io.json("mins/informe-comparativo/realismo.json");
	const checks = readChecks(io, v);
	const W = who(io, v, checks, calib, real);
	const J = work(io, v, checks);
	const S = safety(io, v, checks, J.T, J.CT);
	const Zr = zone(io, v, checks, J.T, calib);
	const distance = shared.distance ?? distanceHistory(io, real);
	const fails = checks.filter((c) => !c.pass);
	return {
		format: FORMAT,
		pack: { id: PACK, format: calib.formato, country: "Mexico", is_example: calib.es_ejemplo === true, layers: [R.calibracion.archivo, R.trabajo?.calibracion, R.zona?.calibracion].filter(Boolean), guide: "mins/GUIA-calibracion.md" },
		rules: { version: v, file: `mins/reglas-${v}.json` },
		min_cases: MIN_CASES,
		summary: { checks: checks.length, failed: fails.length, failed_names: fails.map((c) => c.name ?? c.name_es), mins: W.nMins, households: io.json(`mins/corridas-${v}/medir-07.json`).antes_despues.hogares.n_0_7 },
		distance: { index: "Mean absolute error vs official data, points (mins/informe-comparativo/INFORME.md §4)", history: distance, this_version: distance.find((d) => d.version === v) ?? null },
		sources: shared.sources ?? sources(io),
		attribution: shared.attribution ?? attribution(io),
		sections: { who: [...W.rows, ...J.rows], safety: [...S, ...Zr] },
		how: Object.fromEntries(Object.entries(HOW).map(([g, [en, es]]) => [g, { en, es }])),
		checks: [...checks].sort((a, b) => Number(a.pass) - Number(b.pass)),
		assumptions: assumptions(R),
		inputs: io.inputs(),
	};
}

// Historia del índice: 0.2–0.9 de realismo.json; 1.0 y 1.1 heredan de 0.9 solo si su prueba de «no cambia» pasa.
function distanceHistory(io, real) {
	const h = distanceIndex(real);
	const same = (v, script, prefix) => {
		const rel = `mins/corridas-${v}/${script}.json`;
		return io.has(rel) && io.json(rel).pruebas.some((p) => p.nombre.startsWith(prefix) && p.pasa);
	};
	const base = h.find((d) => d.version === "0.9");
	if (base && same("1.0", "medir-10", "1.0 no cambia genotipo")) {
		h.push({ ...base, version: "1.0", inherited_from: "0.9" });
		if (same("1.1", "medir-11", "1.1 no cambia genotipo")) h.push({ ...base, version: "1.1", inherited_from: "0.9" });
	}
	return h;
}

export function buildAll() {
	const io = reader();
	const real = io.json("mins/informe-comparativo/realismo.json");
	const shared = { distance: distanceHistory(io, real), sources: sources(io), attribution: attribution(io) };
	const files = {};
	for (const v of VERSIONS) files[`${PACK}/${v}/population.json`] = buildVersion(v, reader(), shared);
	files["index.json"] = {
		format: "rastro-country-index-1",
		default_pack: PACK,
		default_version: DEFAULT_VERSION,
		packs: [{ id: PACK, country: "Mexico", format: files[`${PACK}/${DEFAULT_VERSION}/population.json`].pack.format, versions: VERSIONS, guide: "mins/GUIA-calibracion.md" }],
		distance: shared.distance,
	};
	return files;
}

export const serialize = (o) => `${JSON.stringify(o, null, 1)}\n`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	const files = buildAll();
	const check = process.argv.includes("--check");
	let bad = 0;
	for (const [rel, obj] of Object.entries(files)) {
		const p = join(OUT, rel), s = serialize(obj);
		if (check) {
			const same = existsSync(p) && readFileSync(p, "utf8") === s;
			if (!same) bad++;
			console.log(`${same ? "ok " : "DIFF"} runs/_country/${rel}`);
		} else {
			mkdirSync(dirname(p), { recursive: true });
			writeFileSync(p, s);
			const h = createHash("sha256").update(s).digest("hex").slice(0, 16);
			const sum = obj.summary ? ` · ${obj.summary.checks} checks, ${obj.summary.failed} red` : "";
			console.log(`runs/_country/${rel} ${h}${sum}`);
		}
	}
	if (bad) process.exitCode = 1;
}