import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { checkReading } from "../critique/check.ts";
import type { AudienceEvent } from "../metrics/audience.ts";
import { measureAudience } from "../metrics/audience.ts";

const directory = new URL("../../spec/v1/", import.meta.url);
const ajv = new Ajv2020({ strict: true, allErrors: true });
const file = (path: string) =>
	JSON.parse(readFileSync(new URL(path, directory), "utf8"));
const types = [
	"arista",
	"comunidad",
	"evento",
	"experimento",
	"frases",
	"hilo",
	"lectura",
	"persona",
] as const;
type Entity = (typeof types)[number];
const validators = new Map(
	types.map((type) => [
		type,
		ajv.compile(file(`contratos/${type}.schema.json`)),
	]),
);
export const fixture = (filename: string) => file(`ejemplos/${filename}.json`);
export function shape(type: Entity, obj: unknown, label: string = type) {
	const check = validators.get(type);
	if (!check?.(obj))
		throw new Error(`${label} ${ajv.errorsText(check?.errors)}`);
}
export interface Profile {
	id: string;
	home: string;
	also: string[];
	sampling: string;
	traits: Record<string, number>;
	budget: number | null;
}
interface Thread {
	run: string;
	arm: string;
	root: string;
	posts: string[];
	id: string;
	community: string;
}
interface Link {
	src: string;
	dst: string;
}
interface PublicEvent extends AudienceEvent {
	text: string;
	thread: string | null;
}
interface Group {
	id: string;
	primary_count: number;
	bridges: string[];
}
export interface Bundle {
	people: Profile[];
	groups: Group[];
	edges: Link[];
	events: PublicEvent[];
	thread: Thread;
}
export const loadBundle = (arm: "A" | "B"): Bundle => ({
	people: fixture("mesa/personas"),
	groups: fixture("mesa/comunidades"),
	edges: fixture("mesa/aristas"),
	events: fixture(`mesa/eventos-${arm}`),
	thread: fixture(`mesa/hilo-${arm}`),
});
const mesa = { id: "mesa", seed: 419 };
export const mesaRun = `${mesa.id}${mesa.seed}`;
interface MesaInputs {
	spec: {
		id: string;
		seeds: number[];
		population: number;
		exposed: number;
		rounds: number;
		communities: { id: string; count: number }[];
		facts: { id: string }[];
	};
	A: Bundle;
	B: Bundle;
}
export function loadMesa(): MesaInputs {
	return {
		spec: fixture("mesa/experimento"),
		A: loadBundle("A"),
		B: loadBundle("B"),
	};
}
function index<T extends { id: string }>(items: T[], type: Entity) {
	const result = new Map<string, T>();
	for (const [i, obj] of items.entries()) {
		shape(type, obj, `${type}[${i}]`);
		if (result.has(obj.id)) throw new Error(`${type} ID duplicado ${obj.id}`);
		result.set(obj.id, obj);
	}
	return result;
}
// Este primer validador comprueba las referencias de la mesa de un solo hilo.
export function checkBundle({ people, groups, edges, events, thread }: Bundle) {
	const members = index(people, "persona");
	const communities = index(groups, "comunidad");
	const records = index(events, "evento");
	shape("hilo", thread);
	const links = new Set<string>();
	for (const p of people) {
		if (
			!communities.has(p.home) ||
			p.also.some((a) => a === p.home || !communities.has(a))
		)
			throw new Error(`persona.home ${p.id}`);
		const total = Object.values(p.traits).reduce((a, b) => a + b, 0);
		if (p.sampling === "budget" && total !== p.budget)
			throw new Error(`persona.traits suma incorrecta ${p.id}`);
	}
	for (const edge of edges) {
		shape("arista", edge);
		const src = members.get(edge.src),
			dst = members.get(edge.dst);
		const id = `${edge.src}>${edge.dst}`;
		if (!src || !dst || src === dst || links.has(id))
			throw new Error(`arista inválida ${id}`);
		const group = communities.get(src.home);
		if (
			src.home !== dst.home &&
			(!src.also.includes(dst.home) || !group?.bridges.includes(src.id))
		)
			throw new Error(`arista sin puente ${id}`);
		links.add(id);
	}
	for (const group of groups) {
		if (
			group.primary_count !== people.filter((p) => p.home === group.id).length
		)
			throw new Error(`comunidad.primary_count ${group.id}`);
		for (const p of group.bridges)
			if (
				members.get(p)?.home !== group.id ||
				!edges.some((e) => e.src === p && members.get(e.dst)?.home !== group.id)
			)
				throw new Error(`comunidad.bridges ${p}`);
	}
	const audience = measureAudience(events);
	const published = new Set<string>();
	for (const e of events) {
		if (
			e.arm !== thread.arm ||
			e.run !== thread.run ||
			e.community !== members.get(e.person)?.home
		)
			throw new Error(`evento.mundo o actor ${e.id}`);
		if (e.thread !== null && e.thread !== thread.id)
			throw new Error(`evento.thread ${e.id}`);
		if (e.action === "expose" && e.reason === "social") {
			const source = records.get(e.parent ?? "");
			if (!source || !links.has(`${source.person}>${e.person}`))
				throw new Error(`evento.parent sin arista ${e.id}`);
		}
		if (
			[
				"comment",
				"reply",
				"share",
				"criticize",
				"ask",
				"defend",
				"recommend",
			].includes(e.action)
		) {
			if (e.thread !== thread.id) throw new Error(`hilo inexistente ${e.id}`);
			if (
				e.action === "reply" &&
				(e.parent === null || !published.has(e.parent))
			)
				throw new Error(`reply sin publicación previa del hilo ${e.id}`);
			published.add(e.id);
		}
	}
	const messages = [...published];
	if (
		thread.root !== messages[0] ||
		records.get(thread.root)?.community !== thread.community ||
		JSON.stringify(messages) !== JSON.stringify(thread.posts)
	)
		throw new Error("hilo.posts inconsistente");
	return audience;
}
export function verifyMesa({ spec, A: data, B: other } = loadMesa()) {
	shape("experimento", fixture("nimbo"));
	shape("experimento", spec);
	if (
		spec.id !== mesa.id ||
		spec.seeds.length !== 1 ||
		spec.seeds[0] !== mesa.seed
	)
		throw new Error("experimento.id/seeds de la mesa");
	const A = checkBundle(data),
		B = checkBundle(other);
	const counts = new Map(spec.communities.map((c) => [c.id, c.count]));
	if (counts.size !== spec.communities.length)
		throw new Error("experimento.communities con ID repetido");
	// Las dos bitácoras pueden ser coherentes por separado y venir del mismo brazo.
	for (const [arm, bundle, audience] of [
		["A", data, A],
		["B", other, B],
	] as const) {
		if (bundle.thread.arm !== arm || bundle.thread.run !== mesaRun)
			throw new Error(`mundo esperado ${mesaRun}/${arm}`);
		if (bundle.events.some((e) => e.round > spec.rounds))
			throw new Error(`experimento.rounds excedido en ${arm}`);
		if (
			spec.population !== bundle.people.length ||
			spec.exposed !== audience.initial
		)
			throw new Error(`experimento.population/exposed en ${arm}`);
		if (
			counts.size !== bundle.groups.length ||
			bundle.groups.some((g) => counts.get(g.id) !== g.primary_count)
		)
			throw new Error(`experimento.communities incompatible con ${arm}`);
	}
	const targets = (b: Bundle) =>
		b.events
			.filter((e) => e.action === "expose" && e.reason === "direct")
			.map((e) => e.person)
			.sort();
	if (JSON.stringify(targets(data)) !== JSON.stringify(targets(other)))
		throw new Error("cohortes directas distintas");
	const reading = fixture("mesa/lectura"),
		phrases = fixture("mesa/frases");
	shape("lectura", reading);
	shape("frases", phrases);
	checkReading(
		reading,
		[...data.events, ...other.events],
		spec.facts.map((f: { id: string }) => f.id),
		[...data.thread.posts, ...other.thread.posts],
	);
	for (const row of reading.findings) {
		const b = row.arm === "A" ? data : other;
		if (!spec.facts.some((f) => f.id === row.fact_id))
			throw new Error("lectura.fact_id");
		const path: string[] = row.path;
		if (
			path.length < 2 ||
			!path.every(
				(id, i) =>
					b.thread.posts.includes(id) &&
					(!i || b.events.find((e) => e.id === id)?.parent === path[i - 1]),
			)
		)
			throw new Error("lectura.path");
		if (!row.counterevidence.every((id: string) => b.thread.posts.includes(id)))
			throw new Error("lectura.counterevidence");
	}
	for (const p of phrases.messages)
		if (!data.events.some((e) => e.id === p.event_id && e.text === p.text))
			throw new Error("frases.event_id");
	return { A, B };
}
