import { expect, test } from "vitest";
import { fixture } from "../../src/contracts/verify.ts";
import {
	allocateBudget,
	canonicalJSON,
	draw,
	drawHash,
	generateTraits,
	RULES_VERSION,
	TRAITS,
	type DrawKey,
} from "../../src/world/index.ts";

test("vector 0.1 reproduce SHA-256, U y la decisión aritmética de ambos titulares", () => {
	const reference = fixture("vector-sorteo");
	const key: DrawKey = [
		419,
		RULES_VERSION,
		1,
		"p3",
		"headline",
		"atencion",
		"direct",
		0,
	];
	expect(key).toEqual(reference.canonical_input);
	expect(drawHash(key)).toBe(reference.sha256);
	const u = draw(key);
	expect(u).toBe(reference.u);
	expect(u).toBe(0.1982471749141287);
	const { F, T, curiosidad, I, S, presion_social } = reference.signals;
	const { headlines } = fixture("nimbo");
	for (const arm of ["A", "B"]) {
		const expected = reference.expect[arm];
		const length = [...headlines[arm]].length;
		const e = Math.min(1, length / 160);
		const z =
			-1.65 +
			1.7 * F +
			0.9 * T +
			0.8 * curiosidad +
			0.35 * I -
			0.9 * e +
			0.35 * presion_social * S;
		const p = 1 / (1 + Math.exp(-z));
		expect(length).toBe(expected.length);
		expect(z).toBeCloseTo(expected.logit, 14);
		expect(p).toBeCloseTo(expected.p_read, 14);
		expect(u < p ? "read" : "skip").toBe(expected.action);
	}
});

test("la clave lógica es independiente del orden, el ordinal abre otro sorteo", () => {
	const ids = ["p001", "p005", "p240"];
	const decisions = (id: string, ordinal = 0) =>
		draw([419, RULES_VERSION, 2, id, "value", "accion", "p012/1/0", ordinal]);
	const run = (people: string[]) =>
		Object.fromEntries(
			people.map((id) => [
				id,
				{ decision: decisions(id), traits: generateTraits(419, id, 700) },
			]),
		);
	const forward = run(ids);
	expect(decisions("p005")).not.toBe(decisions("p005", 1));
	expect(run([...ids].reverse())).toEqual(forward);
});

test("la huella ordena claves anidadas, normaliza LF y redondea solo al serializar", () => {
	const value = { z: "a\r\nb", a: [{ y: 1.12345678, b: -0.12345612 }] };
	expect(canonicalJSON(value)).toBe(
		'{"a":[{"b":-0.123456,"y":1.123457}],"z":"a\\nb"}',
	);
	expect(value.a[0]?.y).toBe(1.12345678);
	expect(() => canonicalJSON({ bad: Number.NaN })).toThrow(/finito/);
});

for (const budget of [140, 400, 550, 700, 850, 1000, 1400]) {
	test(`100 perfiles con presupuesto ${budget} conservan 14 enteros y la suma`, () => {
		for (let i = 1; i <= 100; i++) {
			const traits = generateTraits(419, `p${i}`, budget);
			const values = Object.values(traits);
			expect(values).toHaveLength(14);
			expect(
				values.every((x) => Number.isInteger(x) && x >= 10 && x <= 100),
			).toBe(true);
			expect(values.reduce((a, b) => a + b, 0)).toBe(budget);
		}
	});
}
for (const budget of [139, 1401, 600.5, Number.NaN]) {
	test(`rechaza presupuesto ${budget}`, () => {
		expect(() => generateTraits(419, "p1", budget)).toThrow(/presupuesto/);
	});
}
test("reparte pesos iguales y aplica el desempate al último entero", () => {
	const tie = (t: string) => (t === "gula" ? 0 : 1);
	const equal = allocateBudget(700, () => 1, tie);
	expect(Object.values(equal)).toEqual(Array(14).fill(50));
	expect(allocateBudget(701, () => 1, tie)).toEqual({ ...equal, gula: 51 });
});
test("las cuotas saturadas se retiran antes del piso y los restos", () => {
	const traits = allocateBudget(
		700,
		(t) => (t === "ira" ? 1e12 : t === "caridad" ? 1e6 : 1),
		(t) => TRAITS.indexOf(t),
	);
	expect(traits.ira).toBe(100);
	expect(traits.caridad).toBe(100);
	const rest = Object.values(traits).filter((x) => x !== 100);
	expect(rest.filter((x) => x === 42)).toHaveLength(8);
	expect(rest.filter((x) => x === 41)).toHaveLength(4);
});
