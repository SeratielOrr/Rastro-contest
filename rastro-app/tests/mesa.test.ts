import { expect, test } from "vitest";
import {
	checkBundle,
	fixture,
	loadBundle,
	loadMesa,
	verifyMesa,
} from "../src/contracts/verify.ts";
import { measureAudience } from "../src/metrics/audience.ts";

test("Nimbo solo cambia el titular y empieza sin consumo", () => {
	const spec = fixture("nimbo");
	expect(spec.shared.price).toBe("79 MXN por álbum y evento.");
	expect(spec.headlines.A).not.toBe(spec.headlines.B);
	expect(spec.limits.max_calls).toBe(0);
	expect(spec.limits.max_usd).toBe(0);
});
test("oráculo de ambos mundos, incluidas las siete impresiones", () => {
	const both = fixture("mesa/esperado").both;
	for (const m of Object.values(verifyMesa())) {
		expect(m).toEqual({
			impressions: 7,
			unique_exposed: 6,
			initial: 4,
			first_social: 2,
			cross_first: 2,
			never_public: 3,
		});
		for (const [key, value] of Object.entries(m)) expect(value).toBe(both[key]);
	}
});
test("entrada vacía", () => {
	expect(Object.values(measureAudience([]))).toEqual([0, 0, 0, 0, 0, 0]);
});
test("R3 y R4 difieren en impresiones y conservan alcance. No muta objetos", () => {
	const { events } = loadBundle("A");
	const copy = structuredClone(events);
	expect(measureAudience(events.filter((e) => e.round <= 3))).toEqual({
		...measureAudience(events),
		impressions: 6,
	});
	expect(events).toEqual(copy);
});
test("una reacción pública sí cuenta como participación", () => {
	const { events } = loadBundle("B");
	const last = events.at(-1);
	if (!last) throw new Error("ausente");
	expect(
		measureAudience([
			...events,
			{
				...last,
				id: "be21",
				person: "p2",
				community: "fest",
				seq: 21,
				action: "like",
			},
		]).never_public,
	).toBe(2);
});
test("una exposición en el mismo grupo no es un cruce", () => {
	const { events } = loadBundle("A");
	const changes = events.map((e) =>
		e.id === "ae11" ? { ...e, community: "fest" } : e,
	);
	expect(measureAudience(changes).cross_first).toBe(1);
});
for (const [label, key, value, match] of [
	["ID repetido", "id", "ae01", /repetido/],
	["mundo mezclado", "arm", "B", /mezclan/],
	["ejecución mezclada", "run", "otra", /mezclan/],
	["secuencia repetida", "seq", 10, /seq/],
	["padre futuro", "parent", "ae13", /padre/],
	["sin padre", "parent", null, /padre/],
	["padre privado", "parent", "ae05", /publicación/],
	["padre del mismo turno", "round", 1, /anterior/],
	["motivo inválido", "reason", "otro", /Motivo/],
	["directa con padre", "reason", "direct", /directa/],
	["sin exposición", "action", "read", /antes de ser expuesta/],
] as const) {
	test(`rechaza ${label}`, () => {
		const { events } = loadBundle("A");
		const mutant = events.map((e) =>
			e.id === "ae11" ? { ...e, [key]: value } : e,
		);
		expect(() => measureAudience(mutant)).toThrow(match);
	});
}
test("ronda decreciente", () => {
	const { events } = loadBundle("A");
	expect(() =>
		measureAudience(
			events.map((e) => (e.id === "ae12" ? { ...e, round: 1 } : e)),
		),
	).toThrow(/decrecer/);
});
for (const [key, value, id] of [
	["seq", Number.NaN, "ae02"],
	["round", Number.NaN, "ae10"],
	["seq", 1.5, "ae01"],
	["round", 1.5, "ae11"],
	["seq", Number.MAX_SAFE_INTEGER + 1, "ae20"],
	["round", Number.MAX_SAFE_INTEGER + 1, "ae20"],
] as const) {
	test(`el reductor rechaza ${key}=${value} en ${id} sin depender del esquema`, () => {
		const { events } = loadBundle("A");
		const changed = events.map((e) =>
			e.id === id ? { ...e, [key]: value } : e,
		);
		expect(() => measureAudience(changed)).toThrow(
			`${key} debe ser un entero seguro`,
		);
	});
}
test("límites de personalidad y suma", () => {
	const b = loadBundle("A");
	const p = b.people.at(0);
	if (!p) throw new Error("no existe p1");
	p.traits.soberbia = 9;
	expect(() => checkBundle(b)).toThrow(/soberbia/);
	p.traits.soberbia = 57;
	expect(() => checkBundle(b)).toThrow(/suma/);
});
test("el hilo solo acepta mensajes públicos de su variante", () => {
	const b = loadBundle("B");
	b.thread.posts.push("ae10");
	expect(() => checkBundle(b)).toThrow(/hilo/);
});
test("sin entrega por arista inexistente", () => {
	const b = loadBundle("A");
	b.edges = b.edges.filter((e) => !(e.src === "p1" && e.dst === "p3"));
	expect(() => checkBundle(b)).toThrow(/bridges|arista/);
});
for (const [key, value] of [
	["arm", "A"],
	["run", "mesa420"],
] as const) {
	test(`rechaza el mundo B completo con ${key}=${value}, incluido el hilo`, () => {
		const input = loadMesa();
		input.B.thread[key] = value;
		for (const e of input.B.events) e[key] = value;
		expect(() => verifyMesa(input)).toThrow(/mundo esperado mesa419\/B/);
	});
}
test("rechaza dos variantes internamente válidas con los archivos intercambiados", () => {
	const { A, B, spec } = loadMesa();
	expect(() => verifyMesa({ A: B, B: A, spec })).toThrow(
		/mundo esperado mesa419\/A/,
	);
});
test("la semilla del experimento debe corresponder a la corrida de mesa", () => {
	const input = loadMesa();
	input.spec.seeds = [999];
	expect(() => verifyMesa(input)).toThrow(/seeds/);
});
test("rechaza eventos posteriores a la última ronda del experimento", () => {
	const input = loadMesa();
	for (const e of input.B.events) if (e.round === 4) e.round = 5;
	expect(() => verifyMesa(input)).toThrow(/rounds/);
});
test("las comunidades del experimento deben coincidir por ID y tamaño", () => {
	const input = loadMesa();
	for (const c of input.spec.communities) {
		if (c.id === "fest") c.count++;
		if (c.id === "org") c.count--;
	}
	expect(() => verifyMesa(input)).toThrow(/communities/);
});
for (const parent of ["be05", null]) {
	test(`rechaza una respuesta sin publicación previa como padre (${parent})`, () => {
		const b = loadBundle("B");
		const reply = b.events.find((e) => e.id === "be18");
		if (!reply) throw new Error("falta be18");
		reply.parent = parent;
		expect(() => checkBundle(b)).toThrow(/reply sin publicación previa/);
	});
}
