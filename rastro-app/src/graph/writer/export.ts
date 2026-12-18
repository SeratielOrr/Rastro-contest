import { shape } from "../../contracts/verify.ts";
import { measureAudience } from "../../metrics/audience.ts";
import { type Observation, publication } from "../../metrics/funnel.ts";
import { hashWorld, TRAITS, type WorldSnapshot } from "../../world/index.ts";
import { checkSeed } from "../../world/random.ts";

type Arm = "A" | "B";
type RecordEvent = Observation & { origin: string };
interface Thread {
	id: string;
	posts: readonly string[];
	closed?: boolean;
	run?: string;
	arm?: string;
	root?: string;
	community?: string;
}
interface Log {
	events: readonly RecordEvent[];
	threads: readonly Thread[];
}
export interface GraphInput {
	run: string;
	world: WorldSnapshot;
	spec: {
		rounds: number;
		headlines: Record<Arm, string>;
		facts: readonly { id: string; text: string }[];
	};
	A: Log;
	B: Log;
}

const identifier = /^[a-z][a-z0-9_-]{0,39}$/;
const arms = ["A", "B"] as const;

function verifyPopulation(world: WorldSnapshot) {
	checkSeed(world.seed);
	if (hashWorld(world) !== world.hash)
		throw new Error("Huella de población incorrecta");
	const people = new Map(world.people.map((p) => [p.id, p]));
	const groups = new Map(world.groups.map((g) => [g.id, g]));
	const paths = new Set<string>();
	const count = new Map<string, number>();
	const external = new Set<string>();
	if (
		people.size !== world.people.length ||
		groups.size !== world.groups.length ||
		new Set(world.direct).size !== world.direct.length ||
		!world.direct.length
	)
		throw new Error("Población o cohorte incoherente");
	for (const p of world.people) {
		shape("persona", p);
		if (
			!groups.has(p.home) ||
			p.also.some((g) => g === p.home || !groups.has(g)) ||
			TRAITS.reduce((n, k) => n + p.traits[k], 0) !== p.budget
		)
			throw new Error(`Persona incoherente ${p.id}`);
		count.set(p.home, (count.get(p.home) ?? 0) + 1);
	}
	for (const e of world.edges) {
		shape("arista", e);
		const src = people.get(e.src),
			dst = people.get(e.dst);
		const pair = `${e.src}>${e.dst}`;
		if (!src || !dst || src === dst || paths.has(pair))
			throw new Error(`Arista inválida ${pair}`);
		if (src.home !== dst.home) {
			if (
				!src.also.includes(dst.home) ||
				!groups.get(src.home)?.bridges.includes(src.id)
			)
				throw new Error(`Arista sin puente ${pair}`);
			external.add(src.id);
		}
		paths.add(pair);
	}
	for (const g of world.groups) {
		shape("comunidad", g);
		if (
			count.get(g.id) !== g.primary_count ||
			g.bridges.some((id) => people.get(id)?.home !== g.id || !external.has(id))
		)
			throw new Error(`Comunidad incoherente ${g.id}`);
	}
	return { people, paths };
}

function verifyArm(
	input: GraphInput,
	arm: Arm,
	base: ReturnType<typeof verifyPopulation>,
) {
	const { events, threads } = input[arm];
	measureAudience(events);
	const previous = new Map<string, RecordEvent>();
	const pending = new Set(input.world.direct);
	const posts = new Map<string, string[]>();
	for (const h of threads) {
		if (
			typeof h.id !== "string" ||
			!identifier.test(h.id) ||
			posts.has(h.id) ||
			!h.posts.length ||
			(h.closed !== undefined && typeof h.closed !== "boolean") ||
			(h.run !== undefined && h.run !== input.run) ||
			(h.arm !== undefined && h.arm !== arm)
		)
			throw new Error(`Hilo inválido ${arm}/${h.id}`);
		posts.set(h.id, []);
	}
	for (const e of events) {
		shape("evento", e);
		if (
			e.run !== input.run ||
			e.arm !== arm ||
			e.round > input.spec.rounds ||
			base.people.get(e.person)?.home !== e.community
		)
			throw new Error(`Evento fuera de su mundo ${arm}/${e.id}`);
		const thread = e.thread === null ? undefined : posts.get(e.thread);
		if (e.thread !== null && !thread)
			throw new Error(`Hilo inexistente ${e.thread}`);
		const parent = e.parent === null ? undefined : previous.get(e.parent);
		if (e.action === "expose") {
			if (e.reason === "direct" && (e.round !== 1 || !pending.delete(e.person)))
				throw new Error(`Destinatario directo inesperado ${e.id}`);
			if (
				e.reason === "social" &&
				(!parent ||
					parent.thread !== e.thread ||
					!base.paths.has(`${parent.person}>${e.person}`))
			)
				throw new Error(`Entrega sin hilo o arista válida ${e.id}`);
		}
		if (publication.has(e.action)) {
			if (!thread) throw new Error(`Publicación sin hilo ${e.id}`);
			if (
				e.action === "reply" &&
				(!parent ||
					!publication.has(parent.action) ||
					parent.thread !== e.thread)
			)
				throw new Error(
					`Respuesta sin publicación anterior en el hilo ${e.id}`,
				);
			thread.push(e.id);
		}
		previous.set(e.id, e);
	}
	if (pending.size) throw new Error(`Cohorte directa incompleta en ${arm}`);
	for (const h of threads) {
		const root = h.posts[0];
		if (
			!root ||
			JSON.stringify(posts.get(h.id)) !== JSON.stringify(h.posts) ||
			(h.root !== undefined && root !== h.root) ||
			(h.community !== undefined &&
				previous.get(root)?.community !== h.community)
		)
			throw new Error(`Publicaciones incoherentes en ${arm}/${h.id}`);
	}
}

// Construye un único lote en memoria. La publicación y sus reintentos pertenecen al escritor.
export function exportGraph(input: GraphInput): string {
	const { run, world, spec } = input;
	if (
		typeof run !== "string" ||
		!identifier.test(run) ||
		!Number.isInteger(spec.rounds) ||
		spec.rounds < 1 ||
		spec.rounds > 50
	)
		throw new Error("Ejecución o rondas inválidas");
	const base = verifyPopulation(world);
	for (const arm of arms) {
		if (typeof spec.headlines[arm] !== "string" || !spec.headlines[arm])
			throw new Error(`Falta el titular de ${arm}`);
		verifyArm(input, arm, base);
	}
	const nodes: string[] = [];
	const edges: string[] = [];
	const ids = new Set<string>();
	function node(type: string, slug: string, data: Record<string, unknown>) {
		if (ids.has(slug)) throw new Error(`Clave repetida ${slug}`);
		ids.add(slug);
		nodes.push(JSON.stringify({ type, data: { slug, ...data } }));
	}
	function link(edge: string, from: string, to: string, data = {}) {
		if (!ids.has(from) || !ids.has(to))
			throw new Error(`Extremo ausente en ${edge}`);
		edges.push(JSON.stringify({ edge, from, to, data }));
	}

	// Las mayúsculas separan ámbitos sin ambigüedad. Los ID originales son minúsculos.
	const person = (id: string) => `${run}-Person-${id}`;
	const group = (id: string) => `${run}-Community-${id}`;
	node("Run", run, {
		seed: world.seed,
		population: world.people.length,
		turns: spec.rounds,
		digest: world.hash,
	});
	for (const f of spec.facts) {
		if (
			typeof f.id !== "string" ||
			!identifier.test(f.id) ||
			typeof f.text !== "string" ||
			!f.text
		)
			throw new Error("Hecho inválido");
		const slug = `${run}-Fact-${f.id}`;
		node("Fact", slug, { body: f.text });
		link("BasedOn", run, slug);
	}
	for (const g of world.groups)
		node("Community", group(g.id), { label: g.name, people: g.primary_count });
	for (const p of world.people) {
		const slug = person(p.id);
		node("Person", slug, {
			alias: p.id,
			names: TRAITS,
			traits: TRAITS.map((k) => p.traits[k]),
			budget: p.budget,
		});
		link("Home", slug, group(p.home));
		for (const also of p.also) link("AlsoIn", slug, group(also));
	}
	for (const e of world.edges)
		link("CanReach", person(e.src), person(e.dst), { weight: e.weight });
	for (const arm of arms) {
		const variant = `${run}-${arm}`;
		const thread = (id: string) => `${variant}-thread-${id}`;
		const event = (id: string) => `${variant}-event-${id}`;
		node("World", variant, { variant: arm, headline: spec.headlines[arm] });
		link("VariantOf", variant, run);
		for (const h of input[arm].threads) {
			node("Thread", thread(h.id), { closed: h.closed ?? false });
			link("BelongsTo", thread(h.id), variant);
		}
		for (const e of input[arm].events) {
			const slug = event(e.id);
			node("Event", slug, {
				ordinal: e.seq,
				turn: e.round,
				action: e.action,
				stage: e.stage,
				body: e.text,
				origin: e.origin,
				stance: e.stance,
				reason: e.reason,
				posted: publication.has(e.action),
			});
			link("InWorld", slug, variant);
			link("ByPerson", slug, person(e.person));
			link("Located", slug, group(e.community));
			if (e.parent !== null) link("Parent", slug, event(e.parent));
			if (e.thread !== null) link("InThread", slug, thread(e.thread));
		}
	}
	return `${nodes.join("\n")}\n${edges.join("\n")}\n`;
}
