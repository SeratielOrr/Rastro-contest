import { makePerson } from "./person.ts";
import {
	checkSeed,
	compare,
	ranked,
	RULES_VERSION,
	worldDraw,
} from "./random.ts";
import {
	type Group,
	seal,
	type WorldData,
	type WorldSnapshot,
} from "./snapshot.ts";

export interface WorldSpec {
	readonly population: number;
	readonly exposed: number;
	readonly budget: number;
	readonly communities: readonly {
		readonly id: string;
		readonly name: string;
		readonly count: number;
		readonly topics: readonly string[];
	}[];
}
const identifier = /^[a-z][a-z0-9_-]{0,39}$/;
const degree = 6;

function validate(spec: WorldSpec) {
	if (
		!Number.isInteger(spec.population) ||
		spec.population < 2 ||
		spec.population > 100000
	)
		throw new RangeError("population inválida");
	if (
		!Number.isInteger(spec.exposed) ||
		spec.exposed < 1 ||
		spec.exposed > spec.population
	)
		throw new RangeError("exposed debe estar entre 1 y population");
	if (!spec.communities.length || spec.communities.length > 50)
		throw new RangeError("Número de comunidades inválido");
	const ids = new Set<string>();
	let population = 0;
	for (const c of spec.communities) {
		if (!identifier.test(c.id) || ids.has(c.id))
			throw new Error("ID de comunidad inválido o repetido");
		if (!c.name || [...c.name].length > 60)
			throw new Error("Nombre de comunidad inválido");
		if (!Number.isInteger(c.count) || c.count < 1)
			throw new Error("Tamaño de comunidad inválido");
		if (
			!c.topics.length ||
			c.topics.length > 8 ||
			new Set(c.topics).size !== c.topics.length ||
			c.topics.some((t) => !identifier.test(t))
		)
			throw new Error("Temas de comunidad inválidos");
		ids.add(c.id);
		population += c.count;
	}
	if (population !== spec.population)
		throw new Error("population no coincide con las comunidades");
}

function at<T>(items: readonly T[], index: number): T {
	const value = items[index];
	if (value === undefined)
		throw new RangeError("Destino de muestreo fuera de rango");
	return value;
}

// Fisher–Yates parcial. El índice del emisor se omite sin copiar el grupo entero.
function localContacts(
	ids: string[],
	self: number,
	limit: number,
	seed: number,
): string[] {
	const source = at(ids, self);
	const swaps = new Map<number, number>();
	const destinations: string[] = [];
	for (let i = 0; i < Math.min(limit, ids.length - 1); i++) {
		const remaining = ids.length - 1 - i;
		const slot = Math.floor(
			worldDraw(seed, source, "edges.local", "home", i) * remaining,
		);
		const index = swaps.get(slot) ?? slot;
		swaps.set(slot, swaps.get(remaining - 1) ?? remaining - 1);
		destinations.push(at(ids, index < self ? index : index + 1));
	}
	return destinations;
}

// Asignar cupos proporcionales por mayor resto. Para Nimbo son 60 por grupo.
function directQuotas(spec: WorldSpec): Map<string, number> {
	const shares = spec.communities.map(({ id, count }) => ({
		id,
		base: Math.floor((count * spec.exposed) / spec.population),
		remainder: (count * spec.exposed) % spec.population,
	}));
	const extra = spec.exposed - shares.reduce((n, q) => n + q.base, 0);
	shares.sort((a, b) => b.remainder - a.remainder || compare(a.id, b.id));
	return new Map(shares.map((q, i) => [q.id, q.base + Number(i < extra)]));
}

export function makeWorld(
	spec: WorldSpec,
	seed: number,
	{ bridges = true } = {},
): WorldSnapshot {
	checkSeed(seed);
	validate(spec);
	const quotas = directQuotas(spec);
	const width = String(spec.population).length;
	let ordinal = 0;
	const communities = [...spec.communities].sort((a, b) => compare(a.id, b.id));
	const groups = communities.map(({ id, name, topics, count }) => {
		const ids = Array.from(
			{ length: count },
			() => `p${String(++ordinal).padStart(width, "0")}`,
		);
		const bridgeCount =
			bridges && communities.length > 1
				? Math.max(1, Math.round(count * 0.15))
				: 0;
		const group: Group = {
			id,
			name,
			topics: [...topics].sort(compare),
			primary_count: count,
			bridges: ranked(ids, (person) => worldDraw(seed, person, "bridge", id))
				.slice(0, bridgeCount)
				.sort(compare),
		};
		return { group, ids };
	});
	const data: WorldData = {
		version: RULES_VERSION,
		seed,
		people: [],
		groups: groups.map((g) => g.group),
		edges: [],
		direct: [],
		reducedDegree: [],
	};
	for (const { group, ids } of groups) {
		const bridgeIds = new Set(group.bridges);
		const other = groups.filter((g) => g.group.id !== group.id);
		const externalTopics = [
			...new Set(other.flatMap((g) => g.group.topics)),
		].filter((topic) => !group.topics.includes(topic));
		const direct = ranked(ids, (id) => worldDraw(seed, id, "direct", group.id))
			.slice(0, quotas.get(group.id))
			.sort(compare);
		data.direct.push(...direct);
		for (const [index, id] of ids.entries()) {
			const person = makePerson(
				seed,
				id,
				spec.budget,
				group.id,
				group.topics,
				externalTopics,
			);
			data.people.push(person);
			const isBridge = bridgeIds.has(id);
			const targets = localContacts(
				ids,
				index,
				degree - Number(isBridge),
				seed,
			);
			if (isBridge) {
				const dest = at(
					other,
					Math.floor(worldDraw(seed, id, "bridge.group") * other.length),
				);
				person.also.push(dest.group.id);
				const u = worldDraw(seed, id, "bridge.contact", dest.group.id);
				targets.push(at(dest.ids, Math.floor(u * dest.ids.length)));
			}
			if (targets.length < degree) data.reducedDegree.push(id);
			for (const dst of targets.sort(compare)) {
				const weight = 0.2 + 0.8 * worldDraw(seed, id, "edges.weight", dst);
				data.edges.push({ src: id, dst, weight });
			}
		}
	}
	return seal(data);
}
