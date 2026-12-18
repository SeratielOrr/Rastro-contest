// T08 · Segmentos y métricas del informe por sector. Mismas etiquetas que exacto.json (informe-sector-10.mjs)
// y que el índice de T05 (scripts/bundle.mjs SEGMENT_DIMS). Sin red, sin modelo.

export interface Row {
	min_id: string;
	intent: number;
	can_afford: boolean;
	reaction: string;
	gap: string;
	change: string;
	recommend: number;
	age_weight: number;
	round: number | null;
	heard_from: string | null;
	layer: string | null;
	sector: string | null;
	division: string | null;
	occupation?: string | null;
	position: string;
	income_quintile: string;
	place: string;
	state?: string;
	household_type: string;
	minors: number;
	colony: string;
	stopped_buying_online: boolean;
	zone?: string;
	age?: number;
	income_mxn?: number;
	[key: string]: unknown;
}

const POS_EXACT: Record<string, string> = {
	asalariado: "asalariado",
	empleador: "empleador (dueño)",
	por_su_cuenta: "por su cuenta",
	sin_pago: "sin pago",
	desocupado: "desocupado",
	no_activo: "no trabaja por pago",
};

export interface Dim {
	key: string;
	exact: string;
	prefix: string;
	label: string;
	official?: string;
	value(r: Row): string | undefined;
}

// Dimensión del bundle → clave en exacto.json → prefijo del id de segmento.
export const DIMS: Dim[] = [
	{ key: "sector", exact: "sector", prefix: "SEC", label: "Economic sector", official: "SCIAN", value: (r) => r.sector ?? "(no trabaja por pago)" },
	{ key: "division", exact: "division", prefix: "DIV", label: "Occupation division", official: "SINCO 2019", value: (r) => r.division ?? "(sin oficio)" },
	{ key: "position", exact: "posicion", prefix: "POS", label: "Work position", official: "ENOE", value: (r) => POS_EXACT[r.position] ?? r.position },
	{ key: "income_quintile", exact: "quintil", prefix: "INC", label: "Income quintile", value: (r) => r.income_quintile },
	{ key: "place", exact: "lugar", prefix: "PLC", label: "Type of place", value: (r) => r.place },
	{ key: "household", exact: "hogar", prefix: "HHD", label: "Household", value: (r) => r.household_type + (r.minors ? " con menores" : "") },
	{ key: "colony", exact: "colonia", prefix: "COL", label: "Neighbourhood safety", value: (r) => r.colony },
	{ key: "online", exact: "compra_linea", prefix: "ONL", label: "Buying online", value: (r) => (r.stopped_buying_online ? "dejó de comprar en línea" : "compra en línea sin miedo") },
	{ key: "zone", exact: "zona", prefix: "ZON", label: "Zone", value: (r) => r.zone },
];

export interface Metric {
	key: string;
	exact: string;
	label: string;
	value(r: Row): number;
}
export const METRICS: Metric[] = [
	{ key: "adoption", exact: "adopcion", label: "Adoption", value: (r) => r.intent },
	{ key: "can_afford", exact: "le_alcanza", label: "Can afford it", value: (r) => (r.can_afford ? 1 : 0) },
	{ key: "critique", exact: "critica", label: "Criticises in public", value: (r) => (r.reaction === "comment_critique" ? 1 : 0) },
	{ key: "share_or_support", exact: "comparte_o_apoya", label: "Shares or supports", value: (r) => (r.reaction === "share" || r.reaction === "comment_support" ? 1 : 0) },
	{ key: "reached_by_network", exact: "llego_por_red", label: "Reached through a contact", value: (r) => (r.round !== null && r.round > 0 ? 1 : 0) },
	{ key: "recommend", exact: "recomienda", label: "Would recommend", value: (r) => r.recommend },
];
export const METRIC = new Map(METRICS.map((m) => [m.key, m]));

// Huecos y cambios: los de informe-sector-10.mjs. «ninguno», «ninguno_no» y «ya_probaria» no cuentan como principal.
export const GAPS = ["precio", "ingreso_irregular", "desconfianza_fraude", "promesa_exagerada", "sin_tarjeta_efectivo", "no_lo_necesita", "sin_tiempo", "complicado"];
export const CHANGES = ["mas_barato", "prueba_sin_tarjeta", "pago_efectivo", "recomendacion", "promesa_honesta", "version_negocio", "mas_simple"];
export const NOT_MAIN = new Set(["ninguno", "ninguno_no", "ya_probaria"]);
// Un Min «adopta» cuando su intención es al menos 0.5 (solo para el final de una cadena).
export const ADOPTER = 0.5;

export interface Segment {
	id: string;
	dim: string;
	value: string;
	n: number;
	rows: number[];
}
export interface Catalogue {
	segments: Segment[];
	byId: Map<string, Segment>;
	byDim: Map<string, Segment[]>;
	of: Map<string, Set<string>>; // min_id → ids de sus segmentos
}

// Ids estables: prefijo + posición del valor en orden de texto (mismo mundo → mismos ids).
export function catalogue(rows: Row[]): Catalogue {
	const segments: Segment[] = [];
	const byDim = new Map<string, Segment[]>();
	const of = new Map<string, Set<string>>(rows.map((r) => [r.min_id, new Set<string>()]));
	for (const d of DIMS) {
		const groups = new Map<string, number[]>();
		rows.forEach((r, i) => {
			const v = d.value(r);
			if (v === undefined || v === null) return;
			const list = groups.get(v) ?? [];
			list.push(i);
			groups.set(v, list);
		});
		if (!groups.size) continue;
		const values = [...groups.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
		const list = values.map((value, k) => {
			const idx = groups.get(value) as number[];
			return { id: d.prefix + String(k + 1).padStart(2, "0"), dim: d.key, value, n: idx.length, rows: idx };
		});
		for (const s of list) for (const i of s.rows) of.get((rows[i] as Row).min_id)?.add(s.id);
		segments.push(...list);
		byDim.set(d.key, list);
	}
	return { segments, byId: new Map(segments.map((s) => [s.id, s])), byDim, of };
}

export const dimOf = (key: string) => DIMS.find((d) => d.key === key) as Dim;

// exacto.json (formato de informe-sector-10.mjs)
export interface ExactCell {
	n: number;
	hueco_principal: string;
	huecos: Record<string, number>;
	cambio_principal: string;
	cambios: Record<string, number>;
	[metric: string]: unknown;
}
export interface Exact {
	n: number;
	total: ExactCell;
	por: Record<string, Record<string, ExactCell>>;
}
export function exactCell(exact: Exact, seg: Segment): ExactCell | undefined {
	return exact.por[dimOf(seg.dim).exact]?.[seg.value];
}
export function exactMetric(cell: ExactCell | undefined, metric: string): number | undefined {
	const m = METRIC.get(metric);
	const v = m && cell ? cell[m.exact] : undefined;
	return typeof v === "number" ? v : undefined;
}