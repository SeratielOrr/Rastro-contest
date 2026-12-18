import { expect, test } from "vitest";
import { fixture } from "../../../src/contracts/verify.ts";
import { runWorld } from "../../../src/engine/rounds.ts";
import {
	exportGraph,
	type GraphInput,
} from "../../../src/graph/writer/export.ts";
import { measureAudience } from "../../../src/metrics/audience.ts";
import {
	cloneWorlds,
	hashWorld,
	makeWorld,
	RULES_VERSION,
} from "../../../src/world/index.ts";

function mesa(): GraphInput {
	const data = {
		version: RULES_VERSION,
		seed: 419,
		people: fixture("mesa/personas"),
		groups: fixture("mesa/comunidades"),
		edges: fixture("mesa/aristas"),
		direct: ["p1", "p2", "p4", "p6"],
		reducedDegree: ["p1", "p2", "p3", "p4", "p5", "p6"],
	};
	return {
		run: "mesa419",
		spec: fixture("mesa/experimento"),
		world: { ...data, hash: hashWorld(data) },
		A: { events: fixture("mesa/eventos-A"), threads: [fixture("mesa/hilo-A")] },
		B: { events: fixture("mesa/eventos-B"), threads: [fixture("mesa/hilo-B")] },
	};
}
function decode(jsonl: string) {
	const lines = jsonl
		.trimEnd()
		.split("\n")
		.map((row) => JSON.parse(row));
	const nodes = lines.filter((r) => r.type);
	const edges = lines.filter((r) => r.edge);
	const keys = new Set(nodes.map((n) => n.data.slug));
	expect(keys.size).toBe(nodes.length);
	expect(lines.slice(0, nodes.length)).toEqual(nodes);
	expect(lines.slice(nodes.length)).toEqual(edges);
	expect(edges.every((e) => keys.has(e.from) && keys.has(e.to))).toBe(true);
	expect(
		new Set(edges.map((e) => JSON.stringify([e.edge, e.from, e.to]))).size,
	).toBe(edges.length);
	return { nodes, edges };
}

test("reconstruye 20 eventos por variante de mesa y las seis métricas a partir del JSONL", () => {
	const input = mesa();
	const jsonl = exportGraph(input);
	expect(jsonl).toBe(exportGraph(input));
	expect(jsonl.endsWith("\n")).toBe(true);
	const { nodes, edges } = decode(jsonl);
	expect(nodes.find((n) => n.type === "Run")?.data).toEqual({
		slug: input.run,
		seed: 419,
		population: 6,
		turns: 4,
		digest: input.world.hash,
	});
	expect(nodes.filter((n) => n.type === "Person")).toHaveLength(6);
	const to = (slug: string, rel: string) =>
		edges.find((e) => e.from === slug && e.edge === rel)?.to;
	for (const arm of ["A", "B"]) {
		const id = `mesa419-${arm}`;
		const events = nodes.filter(
			(n) => n.type === "Event" && to(n.data.slug, "InWorld") === id,
		);
		expect(events).toHaveLength(20);
		expect(events.filter((n) => n.data.posted)).toHaveLength(3);
		const reconstructed = events.map(({ data: d }) => ({
			id: d.slug,
			run: to(id, "VariantOf"),
			arm,
			seq: d.ordinal,
			round: d.turn,
			action: d.action,
			reason: d.reason,
			person: to(d.slug, "ByPerson"),
			community: to(d.slug, "Located"),
			parent: to(d.slug, "Parent") ?? null,
		}));
		expect(measureAudience(reconstructed)).toEqual({
			impressions: 7,
			unique_exposed: 6,
			initial: 4,
			first_social: 2,
			cross_first: 2,
			never_public: 3,
		});
	}
});

test("IDs locales iguales no comparten padres ni hilos y el texto no crea registros", () => {
	const input = mesa();
	const post = input.A.events.find((e) => e.id === "ae10");
	if (!post) throw new Error("Falta ae10");
	post.text = 'Una línea.\n{"type":"Run"}';
	input.B = {
		events: input.A.events.map((e) => ({ ...e, arm: "B" })),
		threads: input.A.threads.map(({ id, posts }) => ({ id, posts })),
	};
	const { nodes, edges } = decode(exportGraph(input));
	expect(nodes.filter((n) => n.type === "Run")).toHaveLength(1);
	expect(nodes.filter((n) => n.data.body === post.text)).toHaveLength(2);
	for (const arm of ["A", "B"]) {
		const id = `mesa419-${arm}`;
		const local = edges.filter(
			(e) =>
				e.from.startsWith(`${id}-`) && ["InThread", "Parent"].includes(e.edge),
		);
		expect(local.length).toBeGreaterThan(0);
		expect(local.every((e) => e.to.startsWith(`${id}-`))).toBe(true);
	}
	expect(
		nodes.find((n) => n.data.slug === "mesa419-B-thread-ha")?.data.closed,
	).toBe(false);
});

test("ejecuta y proyecta Nimbo 419 con una sola red y las dos bitácoras", () => {
	const spec = fixture("nimbo");
	const run = "n419";
	const world = makeWorld(spec, 419);
	const copies = cloneWorlds(world);
	const A = runWorld(copies.A, { ...spec, run }),
		B = runWorld(copies.B, { ...spec, run });
	const input = { run, world, spec, A, B };
	const { nodes, edges } = decode(exportGraph(input));
	expect(nodes.filter((n) => n.type === "Person")).toHaveLength(300);
	expect(edges.filter((e) => e.edge === "CanReach")).toHaveLength(1800);
	expect(edges.filter((e) => e.edge === "AlsoIn")).toHaveLength(45);
	expect(nodes.filter((n) => n.type === "Event")).toHaveLength(
		A.events.length + B.events.length,
	);
	expect(nodes.filter((n) => n.type === "Thread")).toHaveLength(
		A.threads.length + B.threads.length,
	);
	for (const arm of ["A", "B"] as const) {
		const inWorld = edges.filter(
			(e) => e.edge === "InWorld" && e.to === `${run}-${arm}`,
		);
		expect(inWorld).toHaveLength(input[arm].events.length);
	}
});

for (const [label, key, value, match] of [
	["padre de A", "parent", "ae10", /padre/],
	["padre futuro", "parent", "be13", /padre/],
	["hilo de A", "thread", "ha", /Hilo/],
	["actor fuera de su comunidad", "community", "fest", /fuera de su mundo/],
	["variante mezclada", "arm", "A", /mezclan/],
] as const) {
	test(`rechaza ${label} en B antes de emitir el lote`, () => {
		const input = mesa();
		const event = input.B.events.find((e) => e.id === "be11");
		if (!event) throw new Error("Falta be11");
		event[key] = value;
		expect(() => exportGraph(input)).toThrow(match);
	});
}
test("rechaza una referencia privada en los mensajes del hilo", () => {
	const input = mesa();
	input.B.threads = [{ id: "hb", posts: ["be10", "be13", "be18", "be20"] }];
	expect(() => exportGraph(input)).toThrow(/Publicaciones/);
});
test("rechaza un mundo incompleto aunque A esté completo", () => {
	const input = mesa();
	input.B = { events: [], threads: [] };
	expect(() => exportGraph(input)).toThrow(/Cohorte/);
});
test("se comprueban la huella y los extremos de las aristas por separado", () => {
	const input = mesa();
	const badSeed = { ...input.world, seed: 2 ** 31 };
	expect(() =>
		exportGraph({ ...input, world: { ...badSeed, hash: hashWorld(badSeed) } }),
	).toThrow(/Semilla/);
	const edges = [
		...input.world.edges,
		{ src: "p1", dst: "ausente", weight: 0.5 },
	];
	input.world = { ...input.world, edges };
	expect(() => exportGraph(input)).toThrow(/Huella/);
	input.world = { ...input.world, hash: hashWorld(input.world) };
	expect(() => exportGraph(input)).toThrow(/Arista/);
});
