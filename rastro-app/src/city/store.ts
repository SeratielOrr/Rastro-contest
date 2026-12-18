import { readFileSync } from "node:fs";
import { campaignPlan } from "../campaign/standard.ts";
import { runCampaign } from "../campaign/run.ts";
import { eventHash } from "../runs/compare.ts";
import { manual } from "../server/data.ts";
import {
	type Address,
	addressCode,
	addressOf,
	assignHomes,
	capacity,
	SCHEME,
} from "./address.ts";
import {
	byId,
	type CityEvent,
	CRITICISM,
	type History,
	indexHistory,
	kindOf,
	SUPPORT,
} from "./history.ts";
import { type Cut, diffusion, inboxOf, within } from "./inbox.ts";

type Arm = "A" | "B";
export const ARMS: readonly Arm[] = ["A", "B"];

// Casos locales. Ninguno consulta proveedores de modelos.
export const CASES = {
	mesa: { label: "Mesa de seis", population: 6 },
	"bolsillo-90": { label: "Bolsillo · 90 Mins", population: 90 },
	"bolsillo-300": { label: "Bolsillo · 300 Mins", population: 300 },
	"bolsillo-1000": { label: "Bolsillo · 1,000 Mins", population: 1000 },
	bolsillo: { label: "Bolsillo · 10,000 Mins", population: 10000 },
	// La misma campaña con la mezcla de lugares de México y los roles en el hogar
	// (como en México y neutral). Datos: src/campaign/mx-2024-lugares.json.
	"bolsillo-mexico": { label: "Bolsillo · 10,000 Mins en México", population: 10000 },
} as const;
export type CaseKey = keyof typeof CASES;
export const isCase = (k: unknown): k is CaseKey =>
	typeof k === "string" && Object.hasOwn(CASES, k);

const root = new URL("../../", import.meta.url);
export function bolsilloConfig(population: number) {
	if (population === 10000)
		return JSON.parse(
			readFileSync(
				new URL("evidence/campaign/configuration.json", root),
				"utf8",
			),
		);
	const base = JSON.parse(
		readFileSync(new URL("spec/campaign/example.json", root), "utf8"),
	);
	// Misma cobertura que la prueba de referencia: 60 % a 2 MXN por contacto.
	return campaignPlan({
		...base,
		population,
		budgetMXN: (population * 60 * 2) / 100,
	}).campaign;
}

export interface Profile {
	id: string;
	home: string;
	alias: string;
	sprite?: string;
	traits?: Record<string, number>;
	modifiers?: Record<string, number>;
	context?: Record<string, unknown>;
	state?: Record<string, unknown>;
	min?: Record<string, unknown> & { code?: string; availableMXN?: number };
}

interface Source {
	mode: string;
	run: string;
	seed: number;
	headlines: Record<Arm, string>;
	people: Profile[];
	groups: { id: string; name: string }[];
	campaign?: {
		days: number;
		start: string;
		priceMXN: number;
		budgetMXN: number;
		unitCostMXN: number;
		segments: { id: string; name: string; count: number; direct: number }[];
		name: string;
	};
	A: { events: CityEvent[]; threads: unknown[]; metrics: unknown };
	B: { events: CityEvent[]; threads: unknown[]; metrics: unknown };
}

const FLAGS = [
	"exposed",
	"direct",
	"social",
	"read",
	"engaged",
	"posted",
	"support",
	"criticism",
	"intent",
] as const;
type Flag = (typeof FLAGS)[number];
const NONE = 1e9;

interface ArmIndex {
	history: History;
	hash: string;
	// first[flag][slot] = secuencia del primer evento con ese hecho (NONE si nunca).
	// La secuencia crece con el día, así que un corte por día o por salto es un límite de secuencia.
	first: Record<Flag, Int32Array>;
	// Entregas sociales: autor de la publicación entregada y receptor.
	deliveries: { event: CityEvent; from: number; to: number; cross: boolean }[];
	received: Map<number, number[]>;
	// Última secuencia de cada día (índice = día).
	lastSeq: number[];
}

export interface CityCase {
	key: CaseKey;
	label: string;
	version: string;
	run: string;
	seed: number;
	mode: string;
	days: number;
	start: string | null;
	headlines: Record<Arm, string>;
	groups: { id: string; name: string }[];
	people: Profile[];
	// slot -> perfil, y ID -> slot.
	order: string[];
	slots: Map<string, number>;
	codes: Map<string, string>;
	campaign: Source["campaign"] | null;
	arms: Record<Arm, ArmIndex>;
}

const codeOf = (p: Profile, seed: number) =>
	(p.min?.code as string | undefined) ??
	`MIN-${String(seed).padStart(4, "0")}-${p.id.replace(/^p/, "").padStart(5, "0")}`;

export function buildCase(key: CaseKey, source: Source): CityCase {
	const days =
		source.campaign?.days ??
		Math.max(...source.A.events.concat(source.B.events).map((e) => e.round));
	const people = source.people;
	const order = source.groups.map((g) => g.id);
	const homes = assignHomes(people, order);
	const byPerson = new Map(people.map((p) => [p.id, p]));
	const codes = new Map(people.map((p) => [p.id, codeOf(p, source.seed)]));
	const arms = {} as Record<Arm, ArmIndex>;
	for (const arm of ARMS) {
		const events = source[arm].events;
		const before = eventHash(events);
		const history = indexHistory(events, { run: source.run, arm, days });
		const first = Object.fromEntries(
			FLAGS.map((f) => [f, new Int32Array(people.length).fill(NONE)]),
		) as Record<Flag, Int32Array>;
		const mark = (f: Flag, slot: number, day: number) => {
			const list = first[f];
			if ((list[slot] ?? NONE) > day) list[slot] = day;
		};
		const deliveries: ArmIndex["deliveries"] = [];
		const received = new Map<number, number[]>();
		for (const e of events) {
			const slot = homes.slots.get(e.person);
			if (slot === undefined) throw Error(`Min sin domicilio ${e.person}`);
			const d = e.seq;
			if (e.action === "expose") {
				mark("exposed", slot, d);
				if (e.reason === "direct") mark("direct", slot, d);
				else {
					mark("social", slot, d);
					const post = e.parent ? byId(history, e.parent) : undefined;
					const from = post ? homes.slots.get(post.person) : undefined;
					if (from === undefined) throw Error(`Entrega sin autor ${e.id}`);
					const fromHome = byPerson.get(post?.person ?? "")?.home;
					deliveries.push({
						event: e,
						from,
						to: slot,
						cross: fromHome !== byPerson.get(e.person)?.home,
					});
					const list = received.get(slot) ?? [];
					list.push(e.seq);
					received.set(slot, list);
				}
			} else if (e.action === "read" && e.stage === "headline")
				mark("read", slot, d);
			else if (e.action === "intent") mark("intent", slot, d);
			const kind = kindOf(e);
			if (kind === "text") mark("posted", slot, d);
			if (kind === "text" || e.action === "like" || e.action === "dislike")
				mark("engaged", slot, d);
			if (SUPPORT.has(e.action)) mark("support", slot, d);
			if (CRITICISM.has(e.action)) mark("criticism", slot, d);
		}
		const lastSeq = history.dayEnd.map((n) =>
			n ? (events[n - 1]?.seq ?? 0) : 0,
		);
		arms[arm] = { history, hash: before, first, deliveries, received, lastSeq };
	}
	const version = `${source.run}/${SCHEME.version}/${arms.A.hash.slice(0, 8)}${arms.B.hash.slice(0, 8)}`;
	return {
		key,
		label: CASES[key].label,
		version,
		run: source.run,
		seed: source.seed,
		mode: source.mode,
		days,
		start: source.campaign?.start ?? null,
		headlines: source.headlines,
		groups: source.groups,
		people: homes.order.map((id) => byPerson.get(id) as Profile),
		order: homes.order,
		slots: homes.slots,
		codes,
		campaign: source.campaign ?? null,
		arms,
	};
}

// Mezcla del país en enteros (Censo 2020), la misma que «Como el país» en el formulario.
export const COUNTRY_PLACES = { cdmx: 8, ciudad_grande: 43, ciudad_chica: 29, rural: 20 };
export function sourceOf(key: CaseKey): Source {
	if (key === "mesa") return manual() as unknown as Source;
	if (key === "bolsillo-mexico")
		return runCampaign(
			campaignPlan({
				...bolsilloConfig(10000),
				places: COUNTRY_PLACES,
				roles: "mexico",
			}).campaign,
		) as unknown as Source;
	return runCampaign(
		bolsilloConfig(CASES[key].population),
	) as unknown as Source;
}

// Caché limitada: el caso de 10,000 ocupa cerca de 200 MB en memoria.
const LIMIT = 2;
const cache = new Map<CaseKey, CityCase>();
export function loadCase(key: CaseKey): CityCase {
	const hit = cache.get(key);
	if (hit) {
		cache.delete(key);
		cache.set(key, hit);
		return hit;
	}
	const built = buildCase(key, sourceOf(key));
	cache.set(key, built);
	while (cache.size > LIMIT) {
		const oldest = cache.keys().next().value as CaseKey;
		cache.delete(oldest);
	}
	return built;
}
export const cachedCases = () => [...cache.keys()];

export function address(c: CityCase, id: string): Address | null {
	const slot = c.slots.get(id);
	return slot === undefined ? null : addressOf(slot);
}

// ---- Lecturas -------------------------------------------------------------

export type Level = "barrio" | "manzana" | "edificio";
const unit = { barrio: 1000, manzana: 100, edificio: 10 } as const;

export interface Tally {
	residents: number;
	reached: number;
	direct: number;
	social: number;
	readers: number;
	authors: number;
	support: number;
	criticism: number;
	intent: number;
	engaged: number;
	silent: number;
	deliveries: number;
}
const empty = (): Tally => ({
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

export type When = Cut | number;
const asCut = (w: When): Cut => (typeof w === "number" ? { day: w } : w);
export function limit(c: CityCase, arm: Arm, when: When) {
	const cut = asCut(when);
	const end = c.arms[arm].lastSeq[Math.min(cut.day, c.days)] ?? 0;
	return cut.seq === undefined ? end : Math.min(end, cut.seq);
}

function tallyInto(
	t: Tally,
	c: CityCase,
	arm: Arm,
	slot: number,
	upto: number,
) {
	const f = c.arms[arm].first;
	const at = (k: Flag) => (f[k][slot] ?? NONE) <= upto;
	t.residents++;
	if (at("exposed")) {
		t.reached++;
		// Igual que el informe: las reacciones se cuentan entre los alcanzados.
		if (at("support")) t.support++;
		if (at("criticism")) t.criticism++;
		if (at("intent")) t.intent++;
		if (at("engaged")) t.engaged++;
		else t.silent++;
	}
	if (at("direct")) t.direct++;
	if (at("social")) t.social++;
	if (at("read")) t.readers++;
	if (at("posted")) t.authors++;
	for (const d of c.arms[arm].received.get(slot) ?? [])
		if (d <= upto) t.deliveries++;
}

export interface Filter {
	segment?: string;
	place?: string;
	role?: string;
}
// Lugar y papel en el hogar de un Min (solo en casos con lugares; si no, null).
export const placeOf = (p: Profile | undefined) =>
	(p?.min?.place as string | undefined) ?? null;
export const roleOf = (p: Profile | undefined) =>
	p?.min?.place ? ((p.min.roles as { role?: string } | undefined)?.role ?? "sin_pareja") : null;
const keep = (c: CityCase, slot: number, filter: Filter) => {
	const p = c.people[slot];
	return (
		(!filter.segment || p?.home === filter.segment) &&
		(!filter.place || placeOf(p) === filter.place) &&
		(!filter.role || roleOf(p) === filter.role)
	);
};

// Agregados de un nivel dentro de un ámbito (prefijo de plazas).
export function tally(
	c: CityCase,
	arm: Arm,
	when: When,
	level: Level,
	scope: { from: number; to: number } = { from: 0, to: c.order.length },
	filter: Filter = {},
) {
	const size = unit[level];
	const upto = limit(c, arm, when);
	const rows = new Map<number, Tally>();
	const total = empty();
	for (
		let slot = scope.from;
		slot < Math.min(scope.to, c.order.length);
		slot++
	) {
		if (!keep(c, slot, filter)) continue;
		const k = Math.floor(slot / size);
		let row = rows.get(k);
		if (!row) {
			row = empty();
			rows.set(k, row);
		}
		tallyInto(row, c, arm, slot, upto);
		tallyInto(total, c, arm, slot, upto);
	}
	return {
		level,
		total,
		cells: [...rows.entries()]
			.sort((a, b) => a[0] - b[0])
			.map(([index, t]) => ({ index, ...t })),
	};
}

export function scopeOf(level: "ciudad" | Level, index = 0) {
	if (level === "ciudad") return { from: 0, to: capacity() };
	const size = unit[level];
	return { from: index * size, to: (index + 1) * size };
}

// Rutas agregadas entre celdas de un nivel. Las entregas que no tocan el
// ámbito quedan fuera; las que lo cruzan conservan el extremo exterior.
export function routes(
	c: CityCase,
	arm: Arm,
	cut: Cut,
	level: Level,
	scope = scopeOf("ciudad"),
	filter: Filter & { thread?: string } = {},
) {
	const size = unit[level];
	const side = { place: filter.place, role: filter.role };
	const groups = new Map<
		string,
		{ from: number; to: number; count: number; cross: number; events: string[] }
	>();
	for (const d of c.arms[arm].deliveries) {
		if (!within(d.event, cut)) continue;
		if (filter.thread && d.event.thread !== filter.thread) continue;
		if (
			filter.segment &&
			c.people[d.from]?.home !== filter.segment &&
			c.people[d.to]?.home !== filter.segment
		)
			continue;
		if (
			(side.place || side.role) &&
			!keep(c, d.from, side) &&
			!keep(c, d.to, side)
		)
			continue;
		const inside = (s: number) => s >= scope.from && s < scope.to;
		if (!inside(d.from) && !inside(d.to)) continue;
		const from = Math.floor(d.from / size),
			to = Math.floor(d.to / size);
		const k = `${from}>${to}`;
		const g = groups.get(k) ?? { from, to, count: 0, cross: 0, events: [] };
		g.count++;
		if (d.cross) g.cross++;
		g.events.push(d.event.id);
		groups.set(k, g);
	}
	return [...groups.values()].sort(
		(a, b) => b.count - a.count || a.from - b.from || a.to - b.to,
	);
}

export function routeEvidence(
	c: CityCase,
	arm: Arm,
	cut: Cut,
	level: Level,
	from: number,
	to: number,
	page = 0,
	size = 20,
) {
	const u = unit[level];
	const rows = c.arms[arm].deliveries.filter(
		(d) =>
			within(d.event, cut) &&
			Math.floor(d.from / u) === from &&
			Math.floor(d.to / u) === to,
	);
	return paginate(
		rows.map((d) => {
			const post = d.event.parent
				? byId(c.arms[arm].history, d.event.parent)
				: undefined;
			return {
				delivery: d.event,
				post: post ?? null,
				author: brief(c, post?.person ?? ""),
				recipient: brief(c, d.event.person),
				cross: d.cross,
			};
		}),
		page,
		size,
	);
}

export function paginate<T>(rows: T[], page: number, size: number) {
	const s = Math.max(1, Math.min(200, Math.floor(size)));
	const pages = Math.max(1, Math.ceil(rows.length / s));
	const p = Math.max(0, Math.min(pages - 1, Math.floor(page)));
	return {
		page: p,
		size: s,
		pages,
		total: rows.length,
		rows: rows.slice(p * s, p * s + s),
	};
}

export function brief(c: CityCase, id: string) {
	const slot = c.slots.get(id);
	if (slot === undefined) return null;
	const p = c.people[slot] as Profile;
	const a = addressOf(slot);
	return {
		id,
		code: c.codes.get(id) ?? id,
		alias: p.alias,
		sprite: p.sprite ?? null,
		segment: p.home,
		slot,
		address: addressCode(a),
		...(placeOf(p) ? { place: placeOf(p), role: roleOf(p) } : {}),
	};
}

export type Status =
	"sin_exposicion" | "publico" | "recibio_sin_publicar" | "directo";
export function residentStatus(
	c: CityCase,
	arm: Arm,
	slot: number,
	when: When,
) {
	const f = c.arms[arm].first;
	const upto = limit(c, arm, when);
	const at = (k: Flag) => (f[k][slot] ?? NONE) <= upto;
	return {
		exposed: at("exposed"),
		direct: at("direct"),
		social: at("social"),
		posted: at("posted"),
		support: at("support"),
		criticism: at("criticism"),
		intent: at("intent"),
		read: at("read"),
	};
}

// Una manzana completa: diez edificios con sus viviendas.
export function block(c: CityCase, arm: Arm, cut: Cut, index: number) {
	const from = index * 100,
		to = Math.min(c.order.length, from + 100);
	const h = c.arms[arm].history;
	const residents = [];
	for (let slot = from; slot < to; slot++) {
		const id = c.order[slot] as string;
		const own = (h.byPerson.get(id) ?? [])
			.map((i) => h.events[i] as CityEvent)
			.filter((e) => within(e, cut));
		const voice = own.filter((e) => kindOf(e) === "text").at(-1) ?? null;
		const last = own.at(-1) ?? null;
		residents.push({
			...brief(c, id),
			status: residentStatus(c, arm, slot, cut),
			voice: voice && {
				id: voice.id,
				text: voice.text,
				thread: voice.thread,
				day: voice.round,
			},
			last: last && {
				id: last.id,
				action: last.action,
				day: last.round,
				thread: last.thread,
			},
		});
	}
	return { index, from, residents };
}

export function find(c: CityCase, q: string, limit = 20) {
	const n = q.trim().toLowerCase();
	if (!n) return [];
	const out = [];
	for (const [slot, p] of c.people.entries()) {
		const code = (c.codes.get(p.id) ?? "").toLowerCase();
		if (
			p.id === n ||
			code === n ||
			code.endsWith(n) ||
			p.alias.toLowerCase().includes(n)
		) {
			out.push(brief(c, p.id));
			if (out.length >= limit) break;
		}
		void slot;
	}
	return out;
}

export function profile(c: CityCase, arm: Arm, cut: Cut, id: string) {
	const slot = c.slots.get(id);
	if (slot === undefined) return null;
	const p = c.people[slot] as Profile;
	const h = c.arms[arm].history;
	const inbox = inboxOf(h, id, cut);
	const other = arm === "A" ? "B" : "A";
	const otherInbox = inboxOf(c.arms[other].history, id, cut);
	// Ausencias: días con entrega social aquí y ninguna en el otro mundo.
	const days = (x: typeof inbox) =>
		new Set(
			x.received
				.filter((r) => r.cause === "social")
				.map((r) => r.exposure.round),
		);
	const here = days(inbox),
		there = days(otherInbox);
	const price = c.campaign?.priceMXN ?? null;
	const available = (p.min?.availableMXN as number | undefined) ?? null;
	const lastAuthors = inbox.received
		.filter((r) => r.post?.thread)
		.map((r) => {
			const d = diffusion(h, r.post?.thread as string, cut);
			return {
				thread: d.thread,
				lastAuthor: d.lastAuthor && brief(c, d.lastAuthor),
			};
		});
	const first = inbox.firstContact;
	return {
		person: brief(c, id),
		address: addressOf(slot),
		traits: p.traits ?? null,
		modifiers: p.modifiers ?? null,
		context: p.context ?? null,
		state: p.state ?? null,
		min: p.min ?? null,
		payment:
			price === null || available === null
				? null
				: {
						priceMXN: price,
						availableMXN: available,
						canPay: available >= price,
					},
		status: residentStatus(c, arm, slot, cut),
		firstContact: first
			? {
					day: first.exposure.round,
					cause: first.cause,
					event: first.exposure.id,
					author: first.post ? brief(c, first.post.person) : null,
					post: first.post,
				}
			: null,
		inbox: {
			received: inbox.received.map((r) => ({
				...r,
				author: r.post ? brief(c, r.post.person) : null,
			})),
			published: inbox.published.map((x) => ({
				post: x.post,
				recipients: x.deliveries.map((d) => brief(c, d.person)),
			})),
			reactions: inbox.reactions,
			silent: inbox.silent.map((r) => r.exposure.id),
			stance: inbox.stance,
		},
		lastAuthors,
		compare: {
			other,
			missingThere: [...here]
				.filter((d) => !there.has(d))
				.sort((a, b) => a - b),
			missingHere: [...there].filter((d) => !here.has(d)).sort((a, b) => a - b),
		},
	};
}

export function thread(
	c: CityCase,
	arm: Arm,
	cut: Cut,
	id: string,
	page = 0,
	size = 50,
) {
	const h = c.arms[arm].history;
	if (!h.byThread.has(id)) return null;
	const d = diffusion(h, id, cut);
	const rows = (h.byThread.get(id) ?? [])
		.map((i) => h.events[i] as CityEvent)
		.filter((e) => within(e, cut))
		.map((e) => ({ event: e, kind: kindOf(e), who: brief(c, e.person) }));
	return {
		thread: id,
		root: d.root,
		posts: d.posts.length,
		deliveries: d.deliveries.length,
		recipients: d.recipients.length,
		unanswered: d.unanswered.map((e) => e.id),
		lastAuthor: d.lastAuthor && brief(c, d.lastAuthor),
		...paginate(rows, page, size),
	};
}

const hasPlaces = (c: CityCase) => c.people.some((p) => placeOf(p));
function byPlaceAndRole(c: CityCase, arm: Arm, when: When, filter: Filter) {
	const of = (key: "place" | "role", ids: string[]) =>
		ids.map((id) => ({
			id,
			...tally(c, arm, when, "barrio", undefined, { ...filter, [key]: id })
				.total,
		}));
	const uniq = (f: (p: Profile) => string | null) =>
		[...new Set(c.people.map(f))].filter((x): x is string => Boolean(x));
	return {
		places: of("place", uniq(placeOf)),
		roles: of("role", uniq(roleOf)),
		mode: "mexico",
	};
}

export function summary(
	c: CityCase,
	arm: Arm,
	when: When,
	filter: Filter = {},
) {
	const population = c.order.length;
	return {
		key: c.key,
		label: c.label,
		version: c.version,
		run: c.run,
		seed: c.seed,
		days: c.days,
		start: c.start,
		population,
		opening:
			population <= SCHEME.parkMax
				? "parque"
				: population <= SCHEME.colonyMax
					? "colonia"
					: population <= 1000
						? "barrio"
						: "ciudad",
		scheme: SCHEME,
		headlines: c.headlines,
		groups: c.groups,
		campaign: c.campaign && {
			name: c.campaign.name,
			priceMXN: c.campaign.priceMXN,
			budgetMXN: c.campaign.budgetMXN,
			unitCostMXN: c.campaign.unitCostMXN,
			segments: c.campaign.segments.map(({ id, name, count, direct }) => ({
				id,
				name,
				count,
				direct,
			})),
		},
		// Localizador compacto: ID en el orden de plazas y segmento por plaza.
		locator: {
			ids: c.order,
			segments: c.people.map((p) => p.home),
			...(hasPlaces(c)
				? { places: c.people.map(placeOf), roles: c.people.map(roleOf) }
				: {}),
		},
		// Solo en casos con lugares: cifras por lugar y por papel en el hogar (mismo corte y filtro).
		...(hasPlaces(c) ? { mexico: byPlaceAndRole(c, arm, when, filter) } : {}),
		barrios: tally(c, arm, when, "barrio", undefined, filter),
		manzanas: tally(c, arm, when, "manzana", undefined, filter),
	};
}

export function exportCase(c: CityCase) {
	return {
		version: c.version,
		run: c.run,
		scheme: SCHEME,
		addresses: c.order.map((id, slot) => [
			id,
			c.codes.get(id),
			addressCode(addressOf(slot)),
		]),
		A: { hash: c.arms.A.hash, events: c.arms.A.history.events },
		B: { hash: c.arms.B.hash, events: c.arms.B.history.events },
	};
}
