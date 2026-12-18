// Item 240 · La lente Historia sobre una corrida empaquetada: una cadena real de la
// red de difusión (quién se lo pasó a quién), contada día por día, con los Mins de esa
// corrida. Solo lee archivos de runs/<id>/; no simula ni llama a modelos.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;
const MAX_CHAIN = 10;

type Row = Record<string, unknown> & { min_id: string };
type Delivery = { round: number; from: string | null; to: string; layer: string | null };

interface Manifest {
	id: string;
	title: string;
	size: number;
	seed: number;
	rules: { version: string };
	messages: { id: string; text: string }[];
}

type Labels = Record<string, Record<string, { en?: string; es?: string }>>;
const dictionary = JSON.parse(
	readFileSync(new URL("../bundle/dictionary.json", import.meta.url), "utf8"),
) as { labels: Labels };

const readJSON = <T>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;
const lines = <T>(path: string) =>
	readFileSync(path, "utf8")
		.split("\n")
		.filter(Boolean)
		.map((line) => JSON.parse(line) as T);

function labelOf(dim: string, value: unknown): string {
	const key = String(value ?? "");
	return dictionary.labels[dim]?.[key]?.es ?? key;
}

export interface StoryEvent {
	id: string;
	run: string;
	arm: "A" | "B";
	seq: number;
	round: number;
	person: string;
	community: string;
	action: string;
	stage: null;
	thread: string | null;
	parent: string | null;
	text: string;
	origin: "template";
	stance: number;
	reason: string;
	from?: string | null;
	layer?: string | null;
	label?: string;
	vars?: Record<string, string>;
	note?: { key: string; vars?: Record<string, string> };
	stop?: boolean;
}

interface Arm {
	events: StoryEvent[];
	threads: { id: string; root: string | null; posts: string[] }[];
	chain: string[];
	// Sin cadena social: cuántos Mins vieron el anuncio directo y cuántos muestra la Historia.
	chainless?: { shown: number; total: number };
}

export interface Story {
	mode: "run";
	story: true;
	run: string;
	title: string;
	size: number;
	seed: number;
	rules: string;
	days: number;
	hasB: boolean;
	// Brazo que muestra la lente al abrir: el anuncio de la corrida elegida.
	defaultArm: "A" | "B";
	headlines: { A: string; B: string };
	messages: { A: { id: string; text: string }; B: { id: string; text: string } };
	card: { name: string; brief: string; promise: string; price: number; cta: string };
	facts: { id: string; text: string }[];
	people: Record<string, unknown>[];
	groups: { id: string; name: string; dim: string; total: number }[];
	labels: Record<string, Record<string, string>>;
	exact: Record<string, unknown>;
	chain: { A: string[]; B: string[] };
	A: Arm;
	B: Arm;
}

interface RunData {
	manifest: Manifest;
	byId: Map<string, Row>;
	deliveries: Delivery[];
	exact: { total?: Record<string, unknown> };
	index: { dims: Record<string, Record<string, number[]>> };
	proposal: { card?: Record<string, unknown> };
}

function manifestOf(dir: string, id: string): Manifest | null {
	if (!ID.test(id)) return null;
	const file = join(dir, id, "bundle.json");
	return existsSync(file) ? readJSON<Manifest>(file) : null;
}

// La otra variante del mismo experimento: bolsillo-a ↔ bolsillo-b, -a-1.1c ↔ -b-1.1c.
export function siblingOf(dir: string, id: string): string | null {
	const m = /(^|-)[ab](-|$)/.exec(id);
	if (!m) return null;
	const at = m.index + (m[1]?.length ?? 0);
	const other = id.slice(0, at) + (id[at] === "a" ? "b" : "a") + id.slice(at + 1);
	return manifestOf(dir, other) ? other : null;
}

function loadRun(dir: string, id: string): RunData {
	const manifest = manifestOf(dir, id);
	if (!manifest) throw new Error(`Unknown run: ${id}`);
	const base = join(dir, id);
	const rows = lines<Row>(join(base, "decisions.jsonl"));
	return {
		manifest,
		byId: new Map(rows.map((row) => [row.min_id, row])),
		deliveries: lines<Delivery>(join(base, "diffusion.jsonl")),
		exact: readJSON<{ total?: Record<string, unknown> }>(join(base, "exact.json")),
		index: readJSON<{ dims: Record<string, Record<string, number[]>> }>(join(base, "index", "segments.json")),
		proposal: existsSync(join(base, "proposal.json")) ? readJSON<{ card?: Record<string, unknown> }>(join(base, "proposal.json")) : {},
	};
}

interface Chain {
	nodes: string[];
	edges: Delivery[];
}

const better = (a: Chain, b: Chain) =>
	a.nodes.length > b.nodes.length ||
	(a.nodes.length === b.nodes.length && a.nodes.join(",") < b.nodes.join(","));

// La cadena más larga de la red social, con desempate por id: misma corrida, misma cadena.
function chainOf(deliveries: Delivery[]): Chain {
	const children = new Map<string, Delivery[]>();
	for (const edge of deliveries) {
		if (!edge.from) continue;
		const list = children.get(edge.from) ?? [];
		list.push(edge);
		children.set(edge.from, list);
	}
	for (const list of children.values()) list.sort((a, b) => a.round - b.round || a.to.localeCompare(b.to));
	const memo = new Map<string, Chain>();
	const open = new Set<string>();
	const longest = (node: string): Chain => {
		const hit = memo.get(node);
		if (hit) return hit;
		if (open.has(node)) return { nodes: [node], edges: [] };
		open.add(node);
		let best: Chain = { nodes: [node], edges: [] };
		for (const edge of children.get(node) ?? []) {
			const sub = longest(edge.to);
			if (sub.nodes.includes(node)) continue;
			const candidate = { nodes: [node, ...sub.nodes], edges: [edge, ...sub.edges] };
			if (better(candidate, best)) best = candidate;
		}
		open.delete(node);
		memo.set(node, best);
		return best;
	};
	let best: Chain = { nodes: [], edges: [] };
	const starts = [...new Set(deliveries.filter((e) => e.from).map((e) => e.from as string))].sort();
	for (const start of starts) {
		const candidate = longest(start);
		if (better(candidate, best)) best = candidate;
	}
	return {
		nodes: best.nodes.slice(0, MAX_CHAIN),
		edges: best.edges.slice(0, MAX_CHAIN - 1),
	};
}

const REACTION: Record<string, string> = {
	share: "share",
	comment_support: "defend",
	comment_critique: "criticize",
	ignore: "ignore",
	read_silent: "read",
};

const aliasOf = (id: string) => `Min ${id.split("-")[2] ?? id}`;

// El anuncio A o B se reconoce por el id o el texto del mensaje, no por el id de la corrida.
function adLetter(manifest: Manifest | null): "A" | "B" | null {
	if (!manifest) return null;
	const text = `${manifest.messages[0]?.id ?? ""} ${manifest.messages[0]?.text ?? ""}`;
	if (/anuncio\s*a/i.test(text)) return "A";
	if (/anuncio\s*b/i.test(text)) return "B";
	return null;
}

function eventsFor(arm: "A" | "B", run: RunData, chain: Chain): Arm {
	const events: StoryEvent[] = [];
	let seq = 0;
	const push = (
		fields: Omit<StoryEvent, "id" | "run" | "arm" | "seq" | "thread" | "stage" | "text" | "origin" | "stance"> &
			Partial<Pick<StoryEvent, "stance">>,
	) => {
		seq += 1;
		const event: StoryEvent = {
			id: arm.toLowerCase() + seq,
			seq,
			run: run.manifest.id,
			arm,
			thread: "T1",
			stage: null,
			text: "",
			origin: "template",
			stance: 0,
			...fields,
		};
		events.push(event);
		return event;
	};
	const home = (id: string) => String(run.byId.get(id)?.place ?? "");
	const reaction = (min: string, parent: string, round: number, stop: boolean) => {
		const row = run.byId.get(min);
		if (!row) return;
		const gap = String(row.gap ?? "");
		const change = String(row.change ?? "");
		const note =
			gap && gap !== "ninguno"
				? { key: "Objeción: {x}", vars: { x: labelOf("gap", gap) } }
				: change && change !== "ninguno_no"
					? { key: "Pide: {x}", vars: { x: labelOf("change", change) } }
					: undefined;
		push({
			round,
			person: min,
			community: home(min),
			action: REACTION[String(row.reaction)] ?? "read",
			parent,
			reason: "reaction",
			label: labelOf("reaction", row.reaction),
			...(note ? { note } : {}),
			...(stop ? { stop: true } : {}),
			stance: Number(row.intent) || 0,
		});
	};
	const finish = (nodes: string[], chainless?: { shown: number; total: number }): Arm => {
		const posts = events.filter((e) =>
			["comment", "reply", "ask", "criticize", "defend", "share", "recommend"].includes(e.action),
		);
		return {
			events,
			threads: posts.length ? [{ id: "T1", root: posts[0]?.id ?? null, posts: posts.map((e) => e.id) }] : [],
			chain: nodes,
			...(chainless ? { chainless } : {}),
		};
	};
	const seed = chain.nodes[0];
	// Sin cadena social no hay reenvíos: se cuenta el anuncio directo y la reacción de cada Min que lo vio,
	// con los datos que ya están en la corrida (diffusion.jsonl y decisions.jsonl). Nada se inventa.
	// La muestra se limita igual que la cadena (MAX_CHAIN, desempate por id) para que una corrida de
	// 10,000 Mins sin reenvíos no genere 20,000 entradas.
	if (!seed) {
		const firstContact = new Map<string, Delivery>();
		for (const delivery of run.deliveries) {
			if (!delivery.from && !firstContact.has(delivery.to))
				firstContact.set(delivery.to, delivery);
		}
		const witnesses = [...firstContact.keys()].sort();
		const shown = witnesses.slice(0, MAX_CHAIN);
		for (const min of shown) {
			const day = (firstContact.get(min)?.round ?? 0) + 1;
			const expose = push({
				round: day,
				person: min,
				community: home(min),
				action: "expose",
				parent: null,
				reason: "direct",
				from: null,
				layer: null,
				label: "Recibe el anuncio",
			});
			reaction(min, expose.id, day, false);
		}
		return finish([], { shown: shown.length, total: witnesses.length });
	}
	const first = push({
		round: 1,
		person: seed,
		community: home(seed),
		action: "expose",
		parent: null,
		reason: "direct",
		from: null,
		layer: null,
		label: "Recibe el anuncio",
	});
	reaction(seed, first.id, 1, chain.edges.length === 0);
	let previous = first;
	for (const [i, edge] of chain.edges.entries()) {
		const from = chain.nodes[i];
		const to = chain.nodes[i + 1];
		if (!from || !to) continue;
		const day = edge.round + 1;
		const share = push({
			round: day,
			person: from,
			community: home(from),
			action: "share",
			parent: previous.id,
			reason: "social",
			layer: edge.layer,
			label: "Lo comparte con {quien}",
			vars: { quien: aliasOf(to) },
		});
		const expose = push({
			round: day,
			person: to,
			community: home(to),
			action: "expose",
			parent: share.id,
			reason: "social",
			from,
			layer: edge.layer,
			label: "Recibe un mensaje de {quien}",
			vars: { quien: aliasOf(from) },
		});
		reaction(to, expose.id, day, i === chain.edges.length - 1);
		previous = expose;
	}
	return finish(chain.nodes);
}

function personOf(row: Row): Record<string, unknown> {
	const min = row.min_id;
	const num = (key: string) => (Number.isFinite(Number(row[key])) ? Number(row[key]) : null);
	return {
		id: min,
		alias: aliasOf(min),
		sprite: "brote",
		home: String(row.place ?? ""),
		traits: {},
		context: { need: "", interests: [] },
		modifiers: {},
		state: {},
		data: {
			age: num("age"),
			place: row.place ?? null,
			state: row.state ?? null,
			colony: row.colony ?? null,
			zone: row.zone ?? null,
			sector: row.sector ?? null,
			division: row.division ?? null,
			occupation: row.occupation ?? null,
			position: row.position ?? null,
			income_quintile: row.income_quintile ?? null,
			income_mxn: num("income_mxn"),
			available_mxn: num("available_mxn"),
			can_afford: row.can_afford === true,
			gap: row.gap ?? null,
			change: row.change ?? null,
			reaction: row.reaction ?? null,
			intent: num("intent"),
			recommend: num("recommend"),
			trusts: row.trusts ?? null,
			channel: row.channel ?? null,
			internet: row.internet === true,
			heard_from: row.heard_from ?? null,
			round: row.round ?? null,
			layer: row.layer ?? null,
			contacts: num("contacts"),
			critiques_received: num("critiques_received"),
			saw_ad: row.saw_ad === true,
		},
	};
}

const cache = new Map<string, { key: string; value: Story }>();

function stamp(dir: string, ids: string[]): string {
	return ids
		.flatMap((id) => ["bundle.json", "decisions.jsonl", "diffusion.jsonl", "exact.json", "index/segments.json", "proposal.json"].map((f) => join(dir, id, f)))
		.map((file) => (existsSync(file) ? `${statSync(file).mtimeMs}:${statSync(file).size}` : "-"))
		.join("|");
}

export function storyFor(runsDir: string, id: string): Story | null {
	const a = manifestOf(runsDir, id);
	if (!a) return null;
	const bId = siblingOf(runsDir, id);
	const bManifest = bId ? manifestOf(runsDir, bId) : null;
	const key = stamp(runsDir, bId ? [id, bId] : [id]);
	const hit = cache.get(`${runsDir}|${id}`);
	if (hit?.key === key) return hit.value;

	const selected = loadRun(runsDir, id);
	const sibling = bId ? loadRun(runsDir, bId) : null;
	// Si la corrida elegida es la del anuncio B, A es la otra y la vista abre en B.
	const selectedIsB =
		adLetter(a) === "B" ||
		(adLetter(a) === null && adLetter(bManifest) === "A");
	const runA = selectedIsB && sibling ? sibling : selected;
	const runB = sibling ? (selectedIsB ? selected : sibling) : runA;
	const defaultArm: "A" | "B" = selectedIsB && sibling ? "B" : "A";
	const chainA = chainOf(runA.deliveries);
	const chainB = runB === runA ? chainA : chainOf(runB.deliveries);
	const armA = eventsFor("A", runA, chainA);
	const armB = eventsFor("B", runB, chainB);
	const hasB =
		!!sibling && (runB.manifest.messages[0]?.text ?? "") !== (runA.manifest.messages[0]?.text ?? "");

	const cast = [
		...new Set([
			...armA.chain,
			...armB.chain,
			...armA.events.map((e) => e.person),
			...armB.events.map((e) => e.person),
		]),
	].sort();
	const people = cast.map((min) => personOf(runA.byId.get(min) ?? runB.byId.get(min) ?? { min_id: min }));

	const places = new Set<string>([
		...Object.keys(runA.index.dims.place ?? {}),
		...Object.keys(runB.index.dims.place ?? {}),
	]);
	const groups = [...places].map((place) => ({
		id: place,
		name: labelOf("place", place),
		dim: "place",
		total: (runA.index.dims.place?.[place]?.length ?? 0) || (runB.index.dims.place?.[place]?.length ?? 0),
	}));

	const card = runA.proposal.card ?? {};
	const days = Math.max(
		1,
		...armA.events.map((e) => e.round),
		...armB.events.map((e) => e.round),
	);
	const labels = {
		place: Object.fromEntries([...places].map((p) => [p, labelOf("place", p)])),
		gap: Object.fromEntries(Object.keys(dictionary.labels.gap ?? {}).map((g) => [g, labelOf("gap", g)])),
		change: Object.fromEntries(Object.keys(dictionary.labels.change ?? {}).map((g) => [g, labelOf("change", g)])),
		layer: Object.fromEntries([...new Set([...runA.deliveries, ...runB.deliveries].map((d) => d.layer))].filter(Boolean).map((l) => [String(l), labelOf("layer", l)])),
		colony: Object.fromEntries([...new Set(people.map((p) => (p.data as Record<string, unknown>).colony))].filter(Boolean).map((c) => [String(c), labelOf("colony", c)])),
	};
	const story: Story = {
		mode: "run",
		story: true,
		run: id,
		title: a.title,
		size: a.size,
		seed: a.seed,
		rules: a.rules.version,
		days,
		hasB,
		defaultArm,
		headlines: {
			A: runA.manifest.messages[0]?.text ?? "",
			B: hasB ? (runB.manifest.messages[0]?.text ?? "") : (runA.manifest.messages[0]?.text ?? ""),
		},
		messages: {
			A: { id: runA.manifest.messages[0]?.id ?? "", text: runA.manifest.messages[0]?.text ?? "" },
			B: {
				id: runB.manifest.messages[0]?.id ?? "",
				text: hasB ? (runB.manifest.messages[0]?.text ?? "") : (runA.manifest.messages[0]?.text ?? ""),
			},
		},
		card: {
			name: String(card.name ?? "Bolsillo"),
			brief: String(card.brief ?? ""),
			promise: String(card.promise ?? ""),
			price: Number(card.price_mxn ?? 0),
			cta: String(card.cta ?? ""),
		},
		facts: [{ id: "f2", text: String(card.promise ?? "") }],
		people,
		groups,
		labels,
		exact: selected.exact.total ?? {},
		chain: { A: armA.chain, B: armB.chain },
		A: armA,
		B: armB,
	};
	cache.set(`${runsDir}|${id}`, { key, value: story });
	return story;
}
