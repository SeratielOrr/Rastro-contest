// Control de población por lugar. Módulo puro y determinista, sin DOM.
// Cuando la simulación use el lugar de cada Min, cambia esta bandera a true.
export const placesActive = true;
// Roles en el hogar (género y dinero). Activos con `places`: sin lugares no cambian nada.
// «Como en México»: la mujer cuida con las probabilidades del dato (ENIGH 2024).
export const rolesActive = true;
export const ROLES = [
	["mexico", "Como en México (quien cuida, sobre todo ellas)"],
	["neutral", "Neutral, sin roles por género"],
	["comparar", "Comparar las dos"],
];

export const PLACES = [
	{ key: "cdmx", label: "Ciudad de México" },
	{ key: "ciudad_grande", label: "Ciudad grande" },
	{ key: "ciudad_chica", label: "Ciudad chica" },
	{ key: "rural", label: "Rural" },
];
const KEYS = PLACES.map((p) => p.key);
const FALLBACK = { cdmx: 8.2, ciudad_grande: 42.8, ciudad_chica: 29.1, rural: 19.8 };
export const MIN_MINS = 400;
export const EFFECTS_NOTE =
	"No se infiere personalidad ni voto de cada Min a partir del lugar.";

const money = (k) => k.startsWith("ingreso");
const hours = (k) => k.includes("horas");

// Enteros que suman 'total' (mayor residuo; empate por el orden de los lugares).
function largest(total, values) {
	const clean = values.map((v) => (Number.isFinite(+v) && +v > 0 ? +v : 0));
	const sum = clean.reduce((a, b) => a + b, 0);
	if (!sum) return clean.map((_, i) => (i === 0 ? total : 0));
	const raw = clean.map((v) => (v * total) / sum);
	const base = raw.map(Math.floor);
	const rest = total - base.reduce((a, b) => a + b, 0);
	raw
		.map((v, i) => ({ i, r: v - base[i] }))
		.sort((a, b) => b.r - a.r || a.i - b.i)
		.slice(0, rest)
		.forEach((x) => base[x.i]++);
	return base;
}
const toMix = (list) => Object.fromEntries(KEYS.map((k, i) => [k, list[i]]));

export function normalize(mix) {
	return toMix(largest(100, KEYS.map((k) => mix?.[k])));
}
export function countryMix(data) {
	return normalize(
		Object.fromEntries(
			KEYS.map((k) => [k, data?.lugares?.[k]?.pct_adultos_pais ?? FALLBACK[k]]),
		),
	);
}
// Mueve un lugar y reparte el resto en proporción a los otros tres.
export function setOne(mix, key, value) {
	const v = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
	const others = KEYS.filter((k) => k !== key);
	const total = others.reduce((a, k) => a + (+mix[k] || 0), 0);
	const next = { [key]: v };
	for (const k of others)
		next[k] = total ? ((+mix[k] || 0) * (100 - v)) / total : (100 - v) / 3;
	return normalize(next);
}
export function presets(data) {
	return [
		{ id: "pais", label: "Como el país", mix: countryMix(data) },
		{
			id: "cdmx",
			label: "Solo Ciudad de México",
			mix: { cdmx: 100, ciudad_grande: 0, ciudad_chica: 0, rural: 0 },
		},
		{
			id: "ciudades",
			label: "Solo ciudades",
			mix: { cdmx: 10, ciudad_grande: 53, ciudad_chica: 37, rural: 0 },
		},
		{
			id: "rural",
			label: "Solo rural",
			mix: { cdmx: 0, ciudad_grande: 0, ciudad_chica: 0, rural: 100 },
		},
		{
			id: "iguales",
			label: "Partes iguales, para comparar",
			mix: { cdmx: 25, ciudad_grande: 25, ciudad_chica: 25, rural: 25 },
		},
	];
}
export const same = (a, b) => KEYS.every((k) => a?.[k] === b?.[k]);
export const presetOf = (data, mix) =>
	presets(data).find((p) => same(p.mix, mix))?.id ?? "custom";
// Reparto de mayor residuo: los Mins por lugar siempre suman la población.
export const minsFor = (mix, population) =>
	toMix(largest(population, KEYS.map((k) => mix[k])));

const value = (indicadores, mix, k) =>
	KEYS.reduce((a, l) => a + mix[l] * (indicadores.lugares[l].ficha[k] ?? 0), 0) / 100;

export function format(k, v) {
	if (money(k)) return "$" + Math.round(v).toLocaleString("es-MX");
	return hours(k) ? v.toFixed(1) + " h" : v.toFixed(1) + " %";
}
// Una fila por indicador: tu mezcla contra el país.
export function card(indicadores, mix) {
	const pais = countryMix(indicadores);
	return Object.entries(indicadores.indicadores).map(([key, info]) => {
		const v = value(indicadores, mix, key),
			c = value(indicadores, pais, key),
			d = v - c,
			small = Math.abs(d) < 0.05;
		const rel = Math.round((100 * d) / (c || 1)) || 0;
		const r1 = small ? 0 : d;
		return {
			key,
			label: info.etiqueta,
			value: v,
			country: c,
			diff: small ? 0 : d,
			tone: Math.abs(d) / (Math.abs(c) || 1) < 0.03 ? "zero" : d > 0 ? "up" : "down",
			valueText: format(key, v),
			countryText: format(key, c),
			diffText: money(key)
				? (rel >= 0 ? "+" : "") + rel + " %"
				: (r1 >= 0 ? "+" : "") + r1.toFixed(1) + (hours(key) ? " h" : " pts"),
			source: info.fuente,
		};
	});
}
export function warnings(mix, population) {
	const out = [];
	PLACES.forEach(({ key, label }) => {
		const n = (mix[key] * population) / 100;
		if (n === 0)
			out.push({ key, kind: "zero", text: `No habrá Mins de ${label}.` });
		else if (n < MIN_MINS)
			out.push({
				key,
				kind: "small",
				text: `${label} tendrá ${Math.round(n)} Mins: su lectura tiene ±${(196 * Math.sqrt(0.25 / n)).toFixed(0)} puntos de error.`,
			});
	});
	if (KEYS.every((k) => mix[k] === 25)) {
		const pais = countryMix();
		out.push({
			key: "compare",
			kind: "info",
			text: `Esta mezcla sirve para comparar lugares. El total del país se recalcula con pesos (CDMX ×${(pais.cdmx / 25).toFixed(2)}, rural ×${(pais.rural / 25).toFixed(2)}).`,
		});
	}
	return out;
}
export function effects(indicadores, mix) {
	const pais = countryMix(indicadores);
	const v = (k) => value(indicadores, mix, k),
		dv = (k) => v(k) - value(indicadores, pais, k),
		out = [];
	if (dv("pct_alcanza_1500") < -1.5)
		out.push(
			`Menos Mins pueden pagar. A ${(100 - v("pct_alcanza_1500")).toFixed(0)} % no les sobran 1,500 MXN al mes (país: ${(100 - value(indicadores, pais, "pct_alcanza_1500")).toFixed(0)} %). Espera menos intención en productos de pago, sobre todo los caros.`,
		);
	if (dv("pct_alcanza_1500") > 1.5)
		out.push(
			"Más Mins pueden pagar. El precio frenará menos la intención.",
		);
	if (dv("pct_hogares_decil_X") > 3)
		out.push(
			`Población más rica: ${v("pct_hogares_decil_X").toFixed(0)} % de hogares en el decil más alto del país (país: 10 %).`,
		);
	if (dv("pct_usa_internet") < -2)
		out.push(
			`Menos alcance digital: usa internet el ${v("pct_usa_internet").toFixed(0)} % y con ${v("horas_internet_dia").toFixed(1)} h al día. Una campaña solo digital llegará a menos gente.`,
		);
	if (dv("pct_usa_internet") > 2)
		out.push(
			"Más alcance digital y más horas en pantalla; la conversación se mueve más rápido, pero hay más competencia por la atención (hipótesis).",
		);
	if (dv("pct_adultos_licenciatura_o_mas") < -4)
		out.push(
			"Menos escolaridad: los mensajes con jerga o muchos pasos se entenderán menos (cuida la claridad). Todavía no está modelado en los Mins.",
		);
	if (dv("pct_ocupados_formales") < -5)
		out.push(
			"Más trabajo informal: ingreso más variable; pagar por adelantado se siente más riesgoso.",
		);
	if (!out.length)
		out.push(
			"La población se parece a la del país: la mezcla casi no debería mover el resultado.",
		);
	return out;
}

// Qué se guarda en la campaña: la mezcla si la persona activó lugares (o si no es la del
// país); nada si no los activó y la mezcla es la del país. Sin «places» no hay lugares ni roles.
export function placesValue(mix, country, on) {
	const same = Object.keys(mix).every((k) => mix[k] === country[k]);
	return on || !same ? { ...mix } : undefined;
}
