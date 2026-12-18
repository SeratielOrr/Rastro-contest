export type Goal = "awareness" | "engagement" | "intent";
export type Mode = "auto" | "manual";
export type Weights = Record<
	"reach" | "attention" | "engagement" | "intent",
	number
>;
export type Segment = {
	id: string;
	name: string;
	description: string;
	weight: number;
	count: number;
	direct: number;
	fit: number;
	minAge?: number;
	maxAge?: number;
	interests?: string[];
	openness?: number;
	income?: number;
	margin?: number;
};
export type Cues = { clarity: number; proof: number; pressure: number };
export type Place = "cdmx" | "ciudad_grande" | "ciudad_chica" | "rural";
export type Places = Record<Place, number>;
export type Roles = "mexico" | "neutral" | "comparar";
export const placeKeys: Place[] = [
	"cdmx",
	"ciudad_grande",
	"ciudad_chica",
	"rural",
];
export type Campaign = {
	places?: Places;
	roles?: Roles;
	topics?: string[];
	ageFocus?: [number, number];
	signals?: Record<"A" | "B", Cues>;
	signalMode?: Mode;
	delivery?: "coverage" | "budget";
	budgetMXN?: number;
	unitCostMXN?: number;
	version: "camp-1";
	name: string;
	brief: string;
	goal: Goal;
	start: string;
	days: number;
	population: number;
	seed: number;
	bridges: boolean;
	coverage: number;
	priceMXN: number;
	cta: string;
	headlines: { A: string; B: string };
	promise: string;
	mode: Mode;
	scoring?: Mode;
	segments: Segment[];
	weights: Weights;
};
export const presets: Record<Goal, Weights> = {
	awareness: { reach: 50, attention: 30, engagement: 15, intent: 5 },
	engagement: { reach: 20, attention: 25, engagement: 45, intent: 10 },
	intent: { reach: 10, attention: 20, engagement: 15, intent: 55 },
};
const topicSets: Record<string, string[]> = {
	learning: ["aprendizaje", "ahorro", "hábitos"],
	business: ["negocios", "productividad", "tecnología"],
	events: ["fotografía", "eventos", "comunidad"],
	commerce: ["consumo", "ofertas", "experiencias"],
	general: ["tecnología", "bienestar", "practicidad"],
};
function interests(input: unknown) {
	check(
		Array.isArray(input) && input.length >= 1 && input.length <= 8,
		"Indica de uno a ocho intereses, separados por comas.",
	);
	const words = input.map((x) => str(x, 30, "cada interés"));
	check(
		new Set(words.map(key)).size === words.length &&
			!words.some((w) => w.includes(",") || w.includes("|")),
		"Separa los intereses por comas, sin barras verticales ni términos repetidos.",
	);
	return words;
}
const groups = ["fest", "foto", "org"];
const mix: Record<Goal, number[]> = {
	awareness: [30, 40, 30],
	engagement: [40, 40, 20],
	intent: [55, 30, 15],
};
const audience = [
	{
		key: "learning",
		label: "Aprendizaje",
		match:
			/\b(educacion|aprender|curso|ahorro|ahorrar|estudiantes?|finanzas|financiera|escuela|clases?|taller|idiomas?)\b/,
		rows: [
			["Aprendices activos", "Ya buscan una forma de aprender y practicar."],
			[
				"Principiantes",
				"Exploran opciones y necesitan un primer paso sencillo.",
			],
			["Facilitadores", "Recomiendan herramientas y revisan qué aportan."],
		],
	},
	{
		key: "business",
		label: "Equipos y negocios",
		match:
			/\b(b2b|negocios?|empresa|pymes?|equipos?|inventario|ventas|crm|facturas?|saas)\b/,
		rows: [
			["Usuarios frecuentes", "Resuelven esta tarea de manera habitual."],
			["Responsables de equipo", "Valoran el impacto en el trabajo del grupo."],
			["Compradores", "Comparan el coste y la facilidad de adopción."],
		],
	},
	{
		key: "events",
		label: "Eventos y fotografía",
		match:
			/\b(fotos?|fotografias?|eventos?|recuerdos?|festival|album|conciertos?)\b/,
		rows: [
			["Organizadores", "Coordinan el evento y buscan una solución común."],
			[
				"Asistentes",
				"Participan en la experiencia cuando les resulta sencilla.",
			],
			["Colaboradores", "Ayudan a otras personas y recomiendan recursos."],
		],
	},
	{
		key: "commerce",
		label: "Comercio y consumo",
		match:
			/\b(tienda|restaurante|cafeteria|comida|venta|compras?|entregas?|productos?|menu|ropa)\b/,
		rows: [
			["Clientes habituales", "Ya eligen ofertas parecidas con regularidad."],
			["Comparadores", "Buscan alternativas antes de elegir."],
			["Visitantes nuevos", "Acaban de descubrir la categoría."],
		],
	},
	{
		key: "general",
		label: "Etapa de adopción",
		match: /.*/,
		rows: [
			["Público afín", "Ya busca una solución a esta necesidad."],
			["Exploradores", "Compara alternativas y pide ejemplos concretos."],
			["Público distante", "Conoce poco la propuesta y necesita más contexto."],
		],
	},
] as const;

type Row = Record<string, unknown>;
export class CampaignError extends Error {}
function check(value: unknown, message: string): asserts value {
	if (!value) throw new CampaignError(message);
}
function obj(x: unknown, keys: string[]): Row {
	check(
		x && typeof x === "object" && !Array.isArray(x),
		"Se esperaba un objeto de campaña.",
	);
	check(
		Object.keys(x).every((k) => keys.includes(k)),
		"Hay campos que no pertenecen a camp-1.",
	);
	return x as Row;
}
function str(x: unknown, max: number, key: string, multi = false) {
	check(typeof x === "string", `Falta ${key}.`);
	const text = x.replace(/\r\n?/g, "\n").trim();
	check(
		text.length > 0 &&
			[...text].length <= max &&
			!/[\p{Cs}\p{Cc}]/u.test(text.replace(/[\n\t]/gu, "")) &&
			(multi || !/[\n\t\u2028\u2029]/u.test(text)),
		`Revisa ${key}. Se permiten entre 1 y ${max} caracteres${multi ? "" : " en una línea"}.`,
	);
	return text;
}
function int(x: unknown, min: number, max: number, key: string) {
	check(
		typeof x === "number" && Number.isSafeInteger(x) && x >= min && x <= max,
		`${key} debe ser un entero de ${min} a ${max}.`,
	);
	return x;
}
function policy(x: unknown): Mode {
	check(
		x === "auto" || x === "manual",
		"Selecciona el modo sugerido o manual.",
	);
	return x;
}
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
function parsePlaces(x: unknown): Places {
	const row = obj(x, placeKeys);
	const values = placeKeys.map((k) =>
		int(row[k], 0, 100, "Cada porcentaje de lugar"),
	);
	check(
		sum(values) === 100,
		"Los porcentajes de los lugares deben sumar 100 %.",
	);
	return Object.fromEntries(placeKeys.map((k, i) => [k, values[i]])) as Places;
}
function parseRoles(x: unknown): Roles {
	check(
		x === "mexico" || x === "neutral" || x === "comparar",
		"Elige los roles en el hogar: como en México, neutral o comparar.",
	);
	return x;
}

// Mayor resto. Desempate por orden de los tres asientos, fijo y visible.
export function apportion(total: number, weights: number[]) {
	const divisor = sum(weights);
	check(divisor > 0, "Elige al menos un segmento.");
	const cuts = weights.map((weight, i) => ({
		i,
		n: Math.floor((weight * total) / divisor),
		r: (weight * total) % divisor,
	}));
	const extra = total - sum(cuts.map((q) => q.n));
	const order = [...cuts].sort((a, b) => b.r - a.r || a.i - b.i);
	for (const q of order.slice(0, extra)) q.n++;
	return cuts.map((q) => q.n);
}
function chosenWeights(input: unknown, goal: Goal, scoring: Mode): Weights {
	if (scoring === "auto") return { ...presets[goal] };
	const keys = ["reach", "attention", "engagement", "intent"];
	const row = obj(input, keys);
	const values = keys.map((k) =>
		int(row[k], 0, 100, "Cada peso de evaluación"),
	);
	check(
		sum(values) === 100,
		"Los cuatro pesos de evaluación deben sumar 100 %.",
	);
	return Object.fromEntries(keys.map((k, i) => [k, values[i]])) as Weights;
}
function key(text: string) {
	return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
export function suggestCues(text: string): Cues {
	const t = key(text);
	const evidence =
		/\b(demo|demostracion|ejemplo|prueba|muestra|verifica|paso a paso|simulador|compara)\b/.test(
			t,
		);
	const urgent =
		/\b(ya|ahora|solo hoy|corre|urgente|ultima oportunidad|quedan|apurate)\b|!!/.test(
			t,
		);
	const hype =
		/\b(garantizad[ao]s?|infalible|siempre|nunca|perfect[ao]|mejor del mundo|sin riesgo|milagro)\b/.test(
			t,
		);
	const n = [...text].length;
	const noisy = /!!|\?\?|[A-ZÁÉÍÓÚÜÑ]{5}/u.test(text);
	return {
		clarity: Math.max(
			5,
			(n <= 65 ? 80 : n <= 110 ? 60 : 35) - (noisy ? 20 : 0),
		),
		proof: Math.max(
			0,
			35 + (evidence ? 40 : 0) + (/\d/.test(t) ? 10 : 0) - (hype ? 25 : 0),
		),
		pressure: 10 + (urgent ? 50 : 0) + (hype ? 30 : 0),
	};
}
function parseCues(x: unknown): Cues {
	const c = obj(x, ["clarity", "proof", "pressure"]);
	return {
		clarity: int(c.clarity, 0, 100, "Claridad"),
		proof: int(c.proof, 0, 100, "Respaldo"),
		pressure: int(c.pressure, 0, 100, "Presión"),
	};
}
function money(x: unknown, label: string) {
	check(
		typeof x === "number" &&
			Number.isFinite(x) &&
			x >= 0 &&
			x <= 1000000 &&
			x === Math.round(100 * x) / 100,
		`Revisa ${label} en MXN. Se admiten hasta dos decimales.`,
	);
	return x;
}
export function campaignPlan(input: unknown): {
	campaign: Campaign;
	basis: string;
} {
	const x = obj(input, [
		"places",
		"roles",
		"topics",
		"ageFocus",
		"signalMode",
		"signals",
		"budgetMXN",
		"unitCostMXN",
		"delivery",
		"version",
		"name",
		"brief",
		"goal",
		"start",
		"days",
		"population",
		"seed",
		"bridges",
		"coverage",
		"priceMXN",
		"cta",
		"headlines",
		"promise",
		"mode",
		"scoring",
		"segments",
		"weights",
	]);
	check(
		x.version === "camp-1",
		"Archivo incompatible. Se necesita la versión camp-1.",
	);
	const name = str(x.name, 60, "el nombre");
	const brief = str(x.brief, 8000, "la descripción", true);
	const promise = str(x.promise, 180, "la promesa");
	const cta = str(x.cta, 120, "la invitación");
	const h = obj(x.headlines, ["A", "B"]);
	const headlines = {
		A: str(h.A, 180, "el titular A"),
		B: str(h.B, 180, "el titular B"),
	};
	const signalMode = policy(x.signalMode ?? "auto");
	const signals =
		signalMode === "auto"
			? { A: suggestCues(headlines.A), B: suggestCues(headlines.B) }
			: (() => {
					const list = obj(x.signals, ["A", "B"]);
					return { A: parseCues(list.A), B: parseCues(list.B) };
				})();
	const start = str(x.start, 10, "la fecha de inicio");
	check(
		/^(19|20|21)\d\d-\d\d-\d\d$/.test(start) &&
			Number.isFinite(Date.parse(start)) &&
			new Date(start).toISOString().slice(0, 10) === start,
		"Revisa la fecha de inicio.",
	);
	const days = int(x.days, 1, 30, "La duración");
	const seed = int(x.seed, 0, 2147483647, "La semilla");
	const population = int(x.population, 90, 10000, "La población");
	check(
		[90, 300, 1000, 10000].includes(population),
		"Elige 90, 300, 1000 o 10 000 habitantes.",
	);
	const coverage = int(x.coverage, 10, 100, "La cobertura directa");
	const delivery = x.delivery ?? "coverage";
	check(
		delivery === "coverage" || delivery === "budget",
		"Selecciona cobertura o presupuesto.",
	);
	const budgetMXN =
		delivery === "coverage" ? 0 : money(x.budgetMXN, "la inversión");
	const unitCostMXN = money(x.unitCostMXN ?? 2, "el coste por contacto");
	check(unitCostMXN >= 0.01, "El coste por contacto debe ser positivo.");
	const directTotal =
		delivery === "budget"
			? Math.min(
					population,
					Math.floor(
						Math.round(budgetMXN * 100) / Math.round(unitCostMXN * 100),
					),
				)
			: Math.round((population * coverage) / 100);
	check(directTotal >= 1, "El presupuesto no cubre un contacto directo.");
	const priceMXN = x.priceMXN;
	check(
		typeof priceMXN === "number" &&
			Number.isFinite(priceMXN) &&
			priceMXN >= 0 &&
			priceMXN <= 1000000 &&
			priceMXN === Math.round(100 * priceMXN) / 100,
		"Usa un precio en MXN entre 0 y 1 000 000 con hasta dos decimales.",
	);
	const goal = x.goal,
		bridges = x.bridges;
	check(
		goal === "awareness" || goal === "engagement" || goal === "intent",
		"Objetivo desconocido.",
	);
	check(typeof bridges === "boolean", "Revisa los contactos entre segmentos.");
	const mode = policy(x.mode),
		scoring = policy(x.scoring ?? mode);
	const weights = chosenWeights(x.weights, goal, scoring);
	const context = key([name, promise, brief].join(" "));
	const preset = audience.find((a) => a.match.test(context)) ?? audience[4];
	const tags = topicSets[preset.key] ?? [
		"tecnología",
		"bienestar",
		"practicidad",
	];
	const topics = interests(x.topics ?? tags);
	const ages = x.ageFocus ?? [18, 90];
	check(
		Array.isArray(ages) && ages.length === 2,
		"Indica el intervalo objetivo de la oferta.",
	);
	const ageFocus: [number, number] = [
		int(ages[0], 18, 90, "La edad mínima objetivo"),
		int(ages[1], 18, 90, "La edad máxima objetivo"),
	];
	check(
		ageFocus[0] <= ageFocus[1],
		"El intervalo de edad objetivo está invertido.",
	);
	const places = x.places === undefined ? undefined : parsePlaces(x.places);
	const roles = x.roles === undefined ? undefined : parseRoles(x.roles);
	const raw =
		x.segments ??
		(mode === "auto" ? groups.map((id) => ({ id, weight: 1 })) : null);
	check(
		Array.isArray(raw) && raw.length === 3,
		"La plantilla necesita tres filas. Usa peso cero para excluir una.",
	);
	const segments: Segment[] = raw.map((item: unknown, i: number) => {
		const row = obj(item, [
			"id",
			"name",
			"description",
			"weight",
			"fit",
			"count",
			"direct",
			"minAge",
			"maxAge",
			"interests",
			"openness",
			"income",
			"margin",
		]);
		const id = groups[i];
		check(
			id && row.id === id,
			"Mantén el orden de los identificadores fest, foto y org.",
		);
		const weight = int(row.weight, 0, 100, "El peso de cada segmento");
		const match = preset.rows[i];
		const extra = [
			"viajes",
			"música",
			"deporte",
			"cultura",
			"juegos",
			"lectura",
			"cocina",
		].filter((k) => !topics.map(key).includes(key(k)));
		const picks = [...new Set([...topics.slice(0, 3 - i), ...extra])].slice(
			0,
			4,
		);
		if (mode === "auto" && match)
			return {
				id,
				minAge: 18,
				maxAge: 75,
				interests: picks,
				openness: [70, 50, 35][i],
				income: 18000,
				margin: 5,
				name: match[0],
				description: match[1],
				fit: [80, 55, 30][i] ?? 50,
				weight: weight ? (mix[goal][i] ?? 0) : 0,
				count: 0,
				direct: 0,
			};
		const minAge = int(row.minAge ?? 18, 18, 90, "La edad mínima");
		const maxAge = int(row.maxAge ?? 75, minAge, 90, "La edad máxima");
		return {
			id,
			minAge,
			maxAge,
			interests: interests(row.interests ?? picks),
			openness: int(row.openness ?? 50, 0, 100, "La apertura"),
			income: int(row.income ?? 18000, 0, 1000000, "El ingreso de referencia"),
			margin: int(row.margin ?? 5, 0, 100, "El margen de gasto"),
			name: str(row.name, 40, "el nombre de segmento"),
			description: str(row.description, 160, "el perfil del segmento"),
			fit: int(row.fit, 0, 100, "La afinidad"),
			weight,
			count: 0,
			direct: 0,
		};
	});
	check(
		new Set(segments.map((s) => key(s.name))).size === segments.length,
		"Los segmentos necesitan nombres distintos.",
	);
	const base = segments.map((s) => s.weight);
	if (mode === "manual")
		check(sum(base) === 100, "Los pesos de los segmentos deben sumar 100 %.");
	const percentages = apportion(100, base);
	const counts = apportion(population, percentages);
	const direct = apportion(directTotal, counts);
	for (const [i, segment] of segments.entries()) {
		segment.weight = percentages[i] ?? 0;
		segment.count = counts[i] ?? 0;
		segment.direct = direct[i] ?? 0;
		check(
			!segment.weight || segment.count > 0,
			"Aumenta la población o el peso del segmento para incluirlo.",
		);
	}
	return {
		campaign: {
			version: "camp-1",
			...(places ? { places } : {}),
			...(roles ? { roles } : {}),
			topics,
			ageFocus,
			name,
			brief,
			goal,
			start,
			days,
			population,
			seed,
			bridges,
			coverage,
			priceMXN,
			signalMode,
			signals,
			delivery,
			budgetMXN,
			unitCostMXN,
			cta,
			headlines,
			promise,
			mode,
			scoring,
			segments,
			weights,
		},
		basis: mode === "manual" ? "Segmentos definidos por ti" : preset.label,
	};
}
