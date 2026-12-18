import { expect, test } from "vitest";
import { fixture, shape } from "../../src/contracts/verify.ts";
import {
	cloneWorlds,
	draw,
	hashWorld,
	makeWorld,
	RULES_VERSION,
	type WorldSpec,
} from "../../src/world/index.ts";

const spec: WorldSpec = fixture("nimbo");
const snapshot = makeWorld(spec, 419);

test("Nimbo cumple los tres contratos y conserva el reparto en ambos brazos", () => {
	const { A, B } = cloneWorlds(snapshot);
	expect(A.direct).toEqual(B.direct);
	for (const world of [A, B]) {
		const people = new Map(world.people.map((p) => [p.id, p]));
		const direct = new Set(world.direct);
		expect(world.people).toHaveLength(300);
		expect(people.size).toBe(300);
		expect(direct.size).toBe(180);
		expect(world.direct).toHaveLength(180);
		for (const p of world.people) shape("persona", p);
		for (const e of world.edges) shape("arista", e);
		expect(world.groups).toHaveLength(3);
		for (const group of world.groups) {
			shape("comunidad", group);
			const members = world.people.filter((p) => p.home === group.id);
			expect(members).toHaveLength(100);
			expect(members.filter((p) => direct.has(p.id))).toHaveLength(60);
			expect(group.bridges).toHaveLength(15);
			expect(
				group.bridges.every((id) => people.get(id)?.home === group.id),
			).toBe(true);
			expect(new Set(members.map((p) => p.context.expertise)).size).toBe(100);
			expect(
				new Set(members.map((p) => p.context.price_sensitivity)).size,
			).toBe(100);
			for (const p of members) {
				const interests = p.context.interests;
				expect(interests.filter((s) => group.topics.includes(s))).toHaveLength(
					2,
				);
				const extra =
					draw([
						419,
						RULES_VERSION,
						0,
						p.id,
						"world",
						"context.add_external",
						"profile",
						0,
					]) < 0.3;
				expect(interests).toHaveLength(extra ? 3 : 2);
			}
		}
	}
});

test("seis aristas dirigidas únicas por persona, una externa por puente", () => {
	const homes = new Map(snapshot.people.map((p) => [p.id, p.home]));
	const bridges = new Set(snapshot.groups.flatMap((g) => g.bridges));
	expect(snapshot.edges).toHaveLength(1800);
	expect(snapshot.reducedDegree).toEqual([]);
	for (const p of snapshot.people) {
		const edges = snapshot.edges.filter((e) => e.src === p.id);
		const targets = new Set(edges.map((e) => e.dst));
		expect(edges).toHaveLength(6);
		expect(targets.size).toBe(6);
		expect(targets.has(p.id)).toBe(false);
		expect(
			edges.every((e) => homes.has(e.dst) && e.weight > 0.2 && e.weight <= 1),
		).toBe(true);
		const remote = edges
			.map((e) => homes.get(e.dst))
			.filter((id) => id !== p.home);
		expect(remote).toEqual(p.also);
		expect(remote).toHaveLength(bridges.has(p.id) ? 1 : 0);
	}
});

test("la instantánea está congelada y B no modifica A ni el original", () => {
	const { A, B } = cloneWorlds(snapshot);
	const a = A.people[0],
		b = B.people[0],
		sealed = snapshot.people[0];
	if (!a || !b || !sealed) throw new Error("Población vacía");
	expect(Object.isFrozen(snapshot)).toBe(true);
	expect(Object.isFrozen(sealed.memory.seen)).toBe(true);
	expect(Object.isFrozen(snapshot.edges[0])).toBe(true);
	expect(hashWorld(A)).toBe(snapshot.hash);
	expect(hashWorld(B)).toBe(snapshot.hash);
	b.memory.seen.push("be01");
	b.memory.stance = 1;
	b.context.interests.push("otro");
	B.direct.pop();
	B.edges.pop();
	expect(a).toEqual(sealed);
	expect(sealed.memory.seen).toEqual([]);
	expect(A.direct).toHaveLength(180);
	expect(A.edges).toHaveLength(1800);
	expect(hashWorld(A)).toBe(snapshot.hash);
	expect(hashWorld(B)).not.toBe(snapshot.hash);
	expect(() => cloneWorlds({ ...snapshot, seed: 911 })).toThrow(/huella/);
});

test("misma semilla y construcción permutada conservan la huella y cada sorteo", () => {
	const changed = {
		...spec,
		communities: [...spec.communities]
			.reverse()
			.map((c) => ({ ...c, topics: [...c.topics].reverse() })),
		headlines: { A: "Otro título", B: "Otro título" },
	};
	const again = makeWorld(changed, 419);
	expect(again.hash).toBe(snapshot.hash);
	expect(again.people).toEqual(snapshot.people);
	const other = makeWorld(spec, 911);
	expect(other.hash).not.toBe(snapshot.hash);
	expect(other.direct).not.toEqual(snapshot.direct);
	expect(other.people[0]?.traits).not.toEqual(snapshot.people[0]?.traits);
});

test("desactivar puentes conserva la cohorte y elimina toda arista externa", () => {
	const plain = makeWorld(spec, 419, { bridges: false });
	const homes = new Map(plain.people.map((p) => [p.id, p.home]));
	expect(plain.direct).toEqual(snapshot.direct);
	expect(plain.groups.every((g) => g.bridges.length === 0)).toBe(true);
	expect(plain.people.every((p) => p.also.length === 0)).toBe(true);
	expect(plain.edges.every((e) => homes.get(e.src) === homes.get(e.dst))).toBe(
		true,
	);
});

test("grupos pequeños registran el grado reducido y evitan duplicados", () => {
	const small = makeWorld(
		{
			...spec,
			population: 3,
			exposed: 2,
			communities: [
				{ id: "a", name: "A", count: 1, topics: ["uno"] },
				{ id: "b", name: "B", count: 2, topics: ["uno"] },
			],
		},
		419,
	);
	expect(small.reducedDegree).toEqual(["p1", "p2", "p3"]);
	expect(small.direct).toHaveLength(2);
	expect(small.edges).toHaveLength(4);
	expect(small.edges.every((e) => e.src !== e.dst)).toBe(true);
	expect(new Set(small.edges.map((e) => `${e.src}>${e.dst}`)).size).toBe(4);
	expect(small.people.every((p) => p.context.interests.length === 1)).toBe(
		true,
	);
});
test("rechaza población, comunidades, exposiciones y semilla incoherentes", () => {
	expect(() => makeWorld({ ...spec, population: 301 }, 419)).toThrow(
		/population/,
	);
	expect(() => makeWorld({ ...spec, exposed: 301 }, 419)).toThrow(/exposed/);
	expect(() =>
		makeWorld(
			{
				...spec,
				communities: spec.communities.map((g) => ({ ...g, id: "same" })),
			},
			419,
		),
	).toThrow(/repetido/);
	expect(() => makeWorld(spec, -1)).toThrow(/Semilla/);
});
