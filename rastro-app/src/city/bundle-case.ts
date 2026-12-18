// T11 · Caso de la ciudad leído de un run bundle (rastro-app/runs/<id>/, contrato run-bundle-1).
// Mismo mundo y mismas casas que el caso «bolsillo» (semilla 419). Antes de mostrar nada se
// comprueba por ID, y por la edad (el único dato que comparten los dos lados), que cada Min del
// bundle es la persona que vive en esa casa. Sin modelos ni red: solo lee los archivos del bundle
// y verifica su sha256 contra bundle.json.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DIMS as REPORT_DIMS, type Row as ReportRow } from "../report/segments.ts";
import { runsDir } from "../server/routes/runs.ts";
import { addressCode, addressOf, SCHEME } from "./address.ts";
import { loadCase, paginate } from "./store.ts";

export class BundleCaseError extends Error {}

const ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;
const MIN = /^MIN-\d{4}-\d{5}$/;
const root = fileURLToPath(new URL("../../", import.meta.url));
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const DICT = JSON.parse(
	readFileSync(new URL("../bundle/dictionary.json", import.meta.url), "utf8"),
) as { labels: Record<string, Record<string, { en?: string; es?: string }>> };

export type Row = Record<string, unknown> & {
	min_id: string;
	age: number;
	round: number | null;
	heard_from: string | null;
	layer: string | null;
	reaction: string;
	intent: number;
};
interface Manifest {
	id: string;
	title: string;
	seed: number;
	size: number;
	rules: { version: string };
	messages: { id: string; text?: string }[];
	files: { path: string; sha256: string }[];
}

// ---- Archivos del bundle -------------------------------------------------

function manifest(id: string): Manifest {
	if (!ID.test(id)) throw new BundleCaseError(`Unknown run: ${id}`);
	const file = join(runsDir(root), id, "bundle.json");
	if (!existsSync(file)) throw new BundleCaseError(`Unknown run: ${id}`);
	return JSON.parse(readFileSync(file, "utf8"));
}
export function isBundle(id: string) {
	try {
		manifest(id);
		return true;
	} catch {
		return false;
	}
}
function readChecked(m: Manifest, path: string) {
	const entry = m.files.find((f) => f.path === path);
	if (!entry) throw new BundleCaseError(`Run ${m.id} has no ${path}`);
	const data = readFileSync(join(runsDir(root), m.id, path));
	if (sha(data) !== entry.sha256)
		throw new BundleCaseError(`${m.id}/${path} does not match bundle.json`);
	return data.toString("utf8");
}
const jsonl = (s: string) =>
	s
		.split("\n")
		.filter(Boolean)
		.map((l) => JSON.parse(l));

// ---- Las casas de la ciudad (semilla 419) --------------------------------

export interface CityBase {
	seed: number;
	codes: string[];
	ages: (number | null)[];
	slots: Map<string, number>;
}
let base: CityBase | null = null;
// Las direcciones son las del caso «bolsillo»: mismo código (domicilios-1), mismo orden.
export function cityBase(): CityBase {
	if (base) return base;
	const c = loadCase("bolsillo");
	const codes = c.order.map((id) => c.codes.get(id) as string);
	const ages = c.people.map((p) =>
		typeof p.min?.age === "number" ? (p.min.age as number) : null,
	);
	base = { seed: c.seed, codes, ages, slots: new Map(codes.map((k, i) => [k, i])) };
	return base;
}

// Misma persona: mismo ID en las dos listas (biyección) y la misma edad.
export function identity(rows: readonly Row[], seed: number, b: CityBase) {
	const problems: string[] = [];
	if (seed !== b.seed) problems.push(`seed ${seed} is not the city's seed ${b.seed}`);
	if (rows.length !== b.codes.length)
		problems.push(`${rows.length} Mins in the run, ${b.codes.length} homes in the city`);
	const seen = new Set<string>();
	let same = 0;
	for (const r of rows) {
		if (seen.has(r.min_id)) {
			problems.push(`${r.min_id} appears twice in the run`);
			continue;
		}
		seen.add(r.min_id);
		const slot = b.slots.get(r.min_id);
		if (slot === undefined) problems.push(`${r.min_id} does not live in the city`);
		else if (b.ages[slot] !== r.age)
			problems.push(`${r.min_id} is ${r.age} in the run and ${b.ages[slot]} in the city`);
		else same++;
	}
	return {
		ok: problems.length === 0,
		checked: rows.length,
		same,
		fields: ["min_id", "age"],
		problems: problems.slice(0, 5),
		problemCount: problems.length,
	};
}

// ---- Dimensiones (capas de filtro) ---------------------------------------

export interface BundleDim {
	key: string;
	label: string;
	// Clave en exact.json («por»), si exact.json tiene esa dimensión.
	exact?: string;
	labels?: string;
	report?: boolean;
	value(r: Row): string | undefined;
}
const ARRIVED: Record<string, string> = {
	ad: "Saw the ad",
	contact: "Through a contact",
	none: "Not reached",
};
const REPORT_LABELS: Record<string, string> = {
	sector: "sector",
	division: "division",
	position: "position",
	place: "place",
	colony: "colony",
	zone: "zone",
};
export const BUNDLE_DIMS: BundleDim[] = [
	{
		key: "arrived",
		label: "How it arrived",
		value: (r) => (r.round === null ? "none" : r.round === 0 ? "ad" : "contact"),
	},
	{
		key: "link",
		label: "Contact link",
		labels: "layer",
		value: (r) => (r.round !== null && r.round > 0 && r.layer ? r.layer : undefined),
	},
	...REPORT_DIMS.map((d) => ({
		key: d.key,
		label: d.label,
		exact: d.exact,
		labels: REPORT_LABELS[d.key],
		report: true,
		value: (r: Row) => d.value(r as unknown as ReportRow),
	})),
	// Canal principal: solo si el bundle trae «channel» (propuesta T11-1 para bundle.mjs); exact.json ya tiene «medio».
	{ key: "channel", label: "Main channel", exact: "medio", value: (r) => r.channel as string | undefined },
	{ key: "occupation", label: "Occupation", exact: "oficio", labels: "occupation", value: (r) => (r.occupation as string | null) ?? "(sin oficio)" },
	{ key: "state", label: "State", value: (r) => r.state as string | undefined },
	{
		key: "rare_case",
		label: "Rare case",
		exact: "caso_raro",
		value: (r) => (r.zone === undefined ? undefined : ((r.rare_case as string | null) ?? "ninguno")),
	},
	{
		key: "trusts_prosecutor",
		label: "Trusts the public prosecutor",
		exact: "confia_mp",
		value: (r) =>
			typeof r.trusts_prosecutor === "boolean"
				? r.trusts_prosecutor
					? "confía en el MP"
					: "no confía en el MP"
				: undefined,
	},
	{ key: "gap", label: "Main gap", labels: "gap", value: (r) => r.gap as string },
	{ key: "change", label: "Change asked", labels: "change", value: (r) => r.change as string },
	{ key: "reaction", label: "Reaction", labels: "reaction", value: (r) => r.reaction },
];
const DIM = new Map(BUNDLE_DIMS.map((d) => [d.key, d]));
export function labelOf(map: string | undefined, value: string) {
	if (map === undefined && ARRIVED[value]) return ARRIVED[value] as string;
	return (map && DICT.labels[map]?.[value]?.en) || value;
}

// ---- El caso -------------------------------------------------------------

interface Delivery {
	from: number;
	to: number;
	round: number;
	layer: string | null;
}
export interface BundleCase {
	id: string;
	title: string;
	rules: string;
	message: string;
	version: string;
	seed: number;
	days: number;
	codes: string[];
	slots: Map<string, number>;
	rows: Row[];
	round: Int8Array;
	reads: Uint8Array;
	speaks: Uint8Array;
	support: Uint8Array;
	criticism: Uint8Array;
	adopter: Uint8Array;
	deliveries: Delivery[];
	received: Int32Array;
	sent: Map<number, number[]>;
	exact: { total: Record<string, unknown>; por: Record<string, Record<string, Record<string, unknown>>> };
	identity: ReturnType<typeof identity>;
	filters: { dim: string; label: string; report: boolean; values: { value: string; label: string; n: number }[] }[];
	members: Map<string, Uint8Array>;
}

export function buildBundleCase(id: string): BundleCase {
	const m = manifest(id);
	const decisions = readChecked(m, "decisions.jsonl");
	const diffusion = readChecked(m, "diffusion.jsonl");
	const exact = JSON.parse(readChecked(m, "exact.json"));
	const raw = jsonl(decisions) as Row[];
	const b = cityBase();
	const ident = identity(raw, m.seed, b);
	if (!ident.ok)
		throw new BundleCaseError(
			`The run ${id} does not describe the people of this city: ${ident.problems.join("; ")}`,
		);
	const n = b.codes.length;
	const rows = new Array<Row>(n);
	for (const r of raw) rows[b.slots.get(r.min_id) as number] = r;
	const flag = (f: (r: Row) => boolean) => Uint8Array.from(rows, (r) => (f(r) ? 1 : 0));
	const round = Int8Array.from(rows, (r) => (r.round === null ? -1 : r.round));
	const deliveries: Delivery[] = [];
	const received = new Int32Array(n).fill(-1);
	const sent = new Map<number, number[]>();
	for (const e of jsonl(diffusion) as { round: number; from: string | null; to: string; layer: string | null }[]) {
		if (e.from === null) continue;
		const from = b.slots.get(e.from),
			to = b.slots.get(e.to);
		if (from === undefined || to === undefined)
			throw new BundleCaseError(`Delivery ${e.from} → ${e.to} names a Min outside the city`);
		received[to] = deliveries.length;
		const list = sent.get(from) ?? [];
		list.push(deliveries.length);
		sent.set(from, list);
		deliveries.push({ from, to, round: e.round, layer: e.layer });
	}
	const filters = BUNDLE_DIMS.map((d) => {
		const counts = new Map<string, number>();
		for (const r of rows) {
			const v = d.value(r);
			if (v !== undefined && v !== null) counts.set(v, (counts.get(v) ?? 0) + 1);
		}
		return {
			dim: d.key,
			label: d.label,
			report: Boolean(d.report),
			values: [...counts.entries()]
				.sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))
				.map(([value, count]) => ({ value, label: labelOf(d.labels, value), n: count })),
		};
	}).filter((f) => f.values.length);
	return {
		id: m.id,
		title: m.title,
		rules: m.rules.version,
		message: m.messages[0]?.text ?? "",
		version: `run:${m.id}/${SCHEME.version}/${sha(decisions).slice(0, 8)}${sha(diffusion).slice(0, 8)}`,
		seed: m.seed,
		days: Math.max(0, ...deliveries.map((d) => d.round)) + 1,
		codes: b.codes,
		slots: b.slots,
		rows,
		round,
		reads: flag((r) => r.reaction !== "ignore"),
		speaks: flag((r) => ["share", "comment_support", "comment_critique"].includes(r.reaction)),
		support: flag((r) => r.reaction === "share" || r.reaction === "comment_support"),
		criticism: flag((r) => r.reaction === "comment_critique"),
		adopter: flag((r) => r.intent >= 0.5),
		deliveries,
		received,
		sent,
		exact,
		identity: ident,
		filters,
		members: new Map(),
	};
}

const LIMIT = 2;
const cache = new Map<string, BundleCase>();
export function loadBundleCase(id: string): BundleCase {
	// Clave = carpeta de runs + id: otra RASTRO_RUNS_DIR (pruebas, corridas del usuario) no reutiliza el caso.
	const key = `${runsDir(root)}|${id}`;
	const hit = cache.get(key);
	if (hit) {
		cache.delete(key);
		cache.set(key, hit);
		return hit;
	}
	const built = buildBundleCase(id);
	cache.set(key, built);
	while (cache.size > LIMIT) cache.delete(cache.keys().next().value as string);
	return built;
}

// «dim:value», el mismo formato que usan el informe (T08) y /api/runs/:id/decisions.
export function membersOf(c: BundleCase, segment: string | undefined) {
	if (!segment) return null;
	const hit = c.members.get(segment);
	if (hit) return hit;
	const cut = segment.indexOf(":");
	const d = cut > 0 ? DIM.get(segment.slice(0, cut)) : undefined;
	const value = segment.slice(cut + 1);
	if (!d || !c.filters.some((f) => f.dim === d.key && f.values.some((v) => v.value === value)))
		throw new BundleCaseError(`Unknown segment: ${segment}. Use dimension:value, for example place:rural.`);
	const list = Uint8Array.from(c.rows, (r) => (d.value(r) === value ? 1 : 0));
	c.members.set(segment, list);
	return list;
}

// ---- Lecturas (mismas formas que el caso de campaña) ---------------------

const UNIT = { barrio: 1000, manzana: 100, edificio: 10 } as const;
type Level = keyof typeof UNIT;
const empty = () => ({
	residents: 0,
	reached: 0,
	direct: 0,
	social: 0,
	readers: 0,
	authors: 0,
	support: 0,
	criticism: 0,
	intent: 0,
	engaged: 0,
	silent: 0,
	deliveries: 0,
});
type Tally = ReturnType<typeof empty>;
// Corte de tiempo: el día d muestra las rondas 0..d-1 (ronda 0 = vio el anuncio).
const reachedBy = (c: BundleCase, s: number, upto: number) => {
	const r = c.round[s] as number;
	return r >= 0 && r <= upto;
};
function tallyInto(t: Tally, c: BundleCase, s: number, upto: number) {
	t.residents++;
	if (!reachedBy(c, s, upto)) return;
	t.reached++;
	if (c.round[s] === 0) t.direct++;
	else {
		t.social++;
		t.deliveries++;
	}
	if (c.reads[s]) t.readers++;
	if (c.speaks[s]) {
		t.authors++;
		t.engaged++;
	} else t.silent++;
	if (c.support[s]) t.support++;
	if (c.criticism[s]) t.criticism++;
	if (c.adopter[s]) t.intent++;
}
export function bundleTally(
	c: BundleCase,
	upto: number,
	level: Level,
	scope = { from: 0, to: c.rows.length },
	segment?: string,
) {
	const keep = membersOf(c, segment);
	const rows = new Map<number, Tally>();
	const total = empty();
	for (let s = scope.from; s < Math.min(scope.to, c.rows.length); s++) {
		if (keep && !keep[s]) continue;
		const k = Math.floor(s / UNIT[level]);
		let row = rows.get(k);
		if (!row) {
			row = empty();
			rows.set(k, row);
		}
		tallyInto(row, c, s, upto);
		tallyInto(total, c, s, upto);
	}
	return {
		level,
		total,
		cells: [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([index, t]) => ({ index, ...t })),
	};
}

export function bundleBrief(c: BundleCase, s: number) {
	const code = c.codes[s] as string;
	return {
		id: code,
		code,
		alias: `Min ${code.slice(-5)}`,
		sprite: null,
		segment: "run",
		slot: s,
		address: addressCode(addressOf(s)),
	};
}
export function bundleStatus(c: BundleCase, s: number, upto: number) {
	const on = reachedBy(c, s, upto);
	return {
		exposed: on,
		direct: on && c.round[s] === 0,
		social: on && (c.round[s] as number) > 0,
		posted: on && Boolean(c.speaks[s]),
		support: on && Boolean(c.support[s]),
		criticism: on && Boolean(c.criticism[s]),
		intent: on && Boolean(c.adopter[s]),
		read: on && Boolean(c.reads[s]),
	};
}

const pct = (x: unknown) => (typeof x === "number" ? `${Math.round(x * 100)}%` : "—");
const yes = (x: unknown) => (x === true ? "yes" : x === false ? "no" : "—");
const mxn = (x: unknown) => (typeof x === "number" ? `${x.toLocaleString("en-US")} MXN` : "—");
// Campos de la ficha (1.x) con su etiqueta en inglés. El valor oficial queda en «raw».
export function cardFields(r: Row) {
	const L = (map: string, v: unknown) => (typeof v === "string" ? labelOf(map, v) : "—");
	const f = (label: string, value: string, raw?: unknown) => ({ label, value, raw: raw ?? null });
	const hh = `${L("household_type", r.household_type)}${r.minors ? ` · ${r.minors} under 18` : ""}`;
	return {
		profile: [
			f("Age", String(r.age)),
			f("Type of place", L("place", r.place), r.place),
			f("State", String(r.state ?? "—")),
			f("Zone", L("zone", r.zone), r.zone),
			f("Neighbourhood safety", L("colony", r.colony), r.colony),
			f("Household", hh, r.household_type),
			f("Work position", L("position", r.position), r.position),
			f("Sector", r.sector ? L("sector", r.sector) : "Not in paid work", r.sector),
			f("Occupation division", r.division ? L("division", r.division) : "—", r.division),
			f("Occupation", r.occupation ? L("occupation", r.occupation) : "—", r.occupation),
			f("Monthly income", mxn(r.income_mxn)),
			f("Income quintile", String(r.income_quintile ?? "—")),
			f("Money available", mxn(r.available_mxn)),
			f("Trusts most", L("trusts", r.trusts), r.trusts),
			f("Internet", yes(r.internet)),
			...(typeof r.channel === "string" ? [f("Main channel", String(r.channel), r.channel)] : []),
			f("Stopped buying online", yes(r.stopped_buying_online)),
			...(r.rare_case ? [f("Rare case", String(r.rare_case))] : []),
		],
		decision: [
			f("Reaction", L("reaction", r.reaction), r.reaction),
			f("Intent", pct(r.intent)),
			f("Can afford it", yes(r.can_afford)),
			f("Main gap", L("gap", r.gap), r.gap),
			f("Change asked", L("change", r.change), r.change),
			f("Would recommend", pct(r.recommend)),
		],
	};
}

export function bundleMin(c: BundleCase, id: string, upto: number) {
	const s = c.slots.get(id);
	if (s === undefined) return null;
	const r = c.rows[s] as Row;
	const d = c.received[s] as number;
	const got = d >= 0 ? (c.deliveries[d] as Delivery) : null;
	return {
		person: bundleBrief(c, s),
		address: addressOf(s),
		status: bundleStatus(c, s, upto),
		row: r,
		card: cardFields(r),
		arrived: r.round === null ? "none" : r.round === 0 ? "ad" : "contact",
		received: got && {
			from: bundleBrief(c, got.from),
			round: got.round,
			layer: got.layer,
			link: got.layer ? labelOf("layer", got.layer) : null,
			visible: got.round <= upto,
		},
		sent: (c.sent.get(s) ?? []).map((i) => {
			const x = c.deliveries[i] as Delivery;
			return {
				to: bundleBrief(c, x.to),
				round: x.round,
				layer: x.layer,
				link: x.layer ? labelOf("layer", x.layer) : null,
				visible: x.round <= upto,
			};
		}),
		identity: { field: "age", run: r.age, city: cityBase().ages[s] ?? null },
	};
}

export function bundleRoutes(
	c: BundleCase,
	upto: number,
	level: Level,
	scope = { from: 0, to: c.rows.length },
	segment?: string,
) {
	const keep = membersOf(c, segment);
	const size = UNIT[level];
	const groups = new Map<string, { from: number; to: number; count: number; cross: number; events: string[] }>();
	for (const [i, d] of c.deliveries.entries()) {
		if (d.round > upto) continue;
		if (keep && !keep[d.from] && !keep[d.to]) continue;
		const inside = (s: number) => s >= scope.from && s < scope.to;
		if (!inside(d.from) && !inside(d.to)) continue;
		const from = Math.floor(d.from / size),
			to = Math.floor(d.to / size);
		const k = `${from}>${to}`;
		const g = groups.get(k) ?? { from, to, count: 0, cross: 0, events: [] };
		g.count++;
		g.events.push(`d${i}`);
		groups.set(k, g);
	}
	return [...groups.values()].sort((a, b) => b.count - a.count || a.from - b.from || a.to - b.to);
}

// Una cadena (afirmación «chain» del informe): un tramo por cada par seguido, a nivel de edificio.
// Solo se marcan como entregados los tramos que existen en diffusion.jsonl.
export function bundleChain(c: BundleCase, ids: string[]) {
	if (ids.length < 2 || ids.length > 50)
		throw new BundleCaseError("A chain needs from 2 to 50 Min ids");
	const slots = ids.map((id) => {
		const s = MIN.test(id) ? c.slots.get(id) : undefined;
		if (s === undefined) throw new BundleCaseError(`Unknown Min in run ${c.id}: ${id}`);
		return s;
	});
	const routes = [];
	for (let j = 1; j < slots.length; j++) {
		const a = slots[j - 1] as number,
			b = slots[j] as number;
		const i = (c.sent.get(a) ?? []).find((k) => c.deliveries[k]?.to === b);
		const d = i === undefined ? null : (c.deliveries[i] as Delivery);
		routes.push({
			from: Math.floor(a / 10),
			to: Math.floor(b / 10),
			count: 1,
			cross: d ? 0 : 1,
			events: d ? [`d${i}`] : [],
			step: j,
			a: ids[j - 1] as string,
			b: ids[j] as string,
			delivered: Boolean(d),
			round: d?.round ?? null,
			layer: d?.layer ?? null,
			link: d?.layer ? labelOf("layer", d.layer) : null,
		});
	}
	const first = c.rows[slots[0] as number] as Row,
		last = c.rows[slots.at(-1) as number] as Row;
	return {
		level: "edificio" as const,
		ids,
		routes,
		delivered: routes.filter((r) => r.delivered).length,
		startsAtAd: first.round === 0,
		endsAdopting: last.intent >= 0.5,
	};
}

export function bundleSummary(c: BundleCase, day: number, segment?: string) {
	const upto = day - 1;
	const keep = membersOf(c, segment);
	const cut = segment ? segment.indexOf(":") : -1;
	const d = segment ? DIM.get(segment.slice(0, cut)) : undefined;
	const value = segment ? segment.slice(cut + 1) : "";
	const exactRow = !segment ? c.exact.total : d?.exact ? (c.exact.por[d.exact]?.[value] ?? null) : null;
	return {
		key: "run",
		label: c.title,
		version: c.version,
		run: c.id,
		seed: c.seed,
		days: c.days,
		start: null,
		population: c.rows.length,
		opening: "ciudad",
		scheme: SCHEME,
		headlines: { A: c.message, B: c.message },
		groups: [{ id: "run", name: "Mins of the run" }, ...(segment ? [{ id: segment, name: labelOf(d?.labels, value) }] : [])],
		campaign: null,
		locator: {
			ids: c.codes,
			segments: keep ? Array.from(keep, (k) => (k ? (segment as string) : "run")) : c.codes.map(() => "run"),
		},
		barrios: bundleTally(c, upto, "barrio", undefined, segment),
		manzanas: bundleTally(c, upto, "manzana", undefined, segment),
		bundle: {
			id: c.id,
			title: c.title,
			rules: c.rules,
			message: c.message,
			identity: c.identity,
			filters: c.filters,
			segment: segment ?? null,
			segmentLabel: segment ? `${d?.label}: ${labelOf(d?.labels, value)}` : null,
			// Para «Abrir en el informe»: solo las dimensiones que el informe (T08) tabula.
			report: Boolean(segment && d?.report),
			members: keep ? keep.reduce((a, k) => a + k, 0) : c.rows.length,
			exact: exactRow,
			exactTotal: c.exact.total,
		},
	};
}

// ---- Petición: /api/city/run/<op>?run=<id> ------------------------------

function int(q: URLSearchParams, key: string, min: number, max: number, def?: number) {
	const raw = q.get(key);
	if (raw === null) {
		if (def === undefined) throw new BundleCaseError(`Missing ${key}`);
		return def;
	}
	const n = Number(raw);
	if (!/^\d+$/.test(raw) || n < min || n > max) throw new BundleCaseError(`Check ${key}`);
	return n;
}
const LEVELS = new Set(["barrio", "manzana", "edificio"]);
function scopeOf(q: URLSearchParams) {
	const scope = q.get("scope") ?? "ciudad";
	if (scope === "ciudad") return { from: 0, to: 10000 };
	if (!LEVELS.has(scope)) throw new BundleCaseError("Unknown scope");
	const index = int(q, "index", 0, 9999, 0);
	const size = UNIT[scope as Level];
	return { from: index * size, to: (index + 1) * size };
}

export function bundleRequest(op: string | undefined, q: URLSearchParams) {
	const id = q.get("run") ?? "";
	if (op === "check") return { run: id, bundle: isBundle(id) };
	const level = (q.get("level") ?? "barrio") as Level;
	if (!LEVELS.has(level)) throw new BundleCaseError("Unknown level");
	const page = int(q, "page", 0, 100000, 0);
	const size = int(q, "size", 1, 200, 50);
	int(q, "day", 1, 1_000_000, 1);
	const c = loadBundleCase(id);
	const day = int(q, "day", 1, c.days, c.days);
	const upto = day - 1;
	const segment = q.get("segment") || undefined;
	membersOf(c, segment);
	const head = { version: c.version, case: "run", run: c.id, arm: "B", day };
	switch (op ?? "summary") {
		case "summary":
			return { ...head, ...bundleSummary(c, day, segment) };
		case "tally":
			return { ...head, ...bundleTally(c, upto, level, scopeOf(q), segment) };
		case "block": {
			const index = int(q, "index", 0, 99);
			const from = index * 100;
			return {
				...head,
				index,
				from,
				residents: Array.from({ length: Math.max(0, Math.min(100, c.rows.length - from)) }, (_, k) => ({
					...bundleBrief(c, from + k),
					status: bundleStatus(c, from + k, upto),
					voice: null,
					last: null,
				})),
			};
		}
		case "min": {
			const result = bundleMin(c, q.get("id") ?? "", upto);
			if (!result) throw new BundleCaseError(`Unknown Min in run ${c.id}: ${q.get("id")}`);
			return { ...head, ...result };
		}
		case "search": {
			const n = (q.get("q") ?? "").trim().toLowerCase();
			const out = [];
			if (n)
				for (let s = 0; s < c.rows.length && out.length < 20; s++) {
					const r = c.rows[s] as Row;
					const code = (c.codes[s] as string).toLowerCase();
					if (code === n || code.endsWith(n) || String(r.occupation ?? "").toLowerCase().includes(n))
						out.push(bundleBrief(c, s));
				}
			return { ...head, results: out };
		}
		case "routes":
			return { ...head, level, routes: bundleRoutes(c, upto, level, scopeOf(q), segment) };
		case "route": {
			const from = int(q, "from", 0, 9999),
				to = int(q, "to", 0, 9999);
			const u = UNIT[level];
			const rows = c.deliveries
				.map((d, i) => ({ d, i }))
				.filter(({ d }) => d.round <= upto && Math.floor(d.from / u) === from && Math.floor(d.to / u) === to)
				.map(({ d, i }) => ({
					delivery: { id: `d${i}`, round: d.round, layer: d.layer, link: d.layer ? labelOf("layer", d.layer) : null },
					author: bundleBrief(c, d.from),
					recipient: bundleBrief(c, d.to),
				}));
			return { ...head, ...paginate(rows, page, size) };
		}
		case "chain":
			return { ...head, ...bundleChain(c, (q.get("ids") ?? "").split(",").filter(Boolean)) };
		default:
			throw new BundleCaseError("A run has no threads: this view is only for the campaign cases");
	}
}