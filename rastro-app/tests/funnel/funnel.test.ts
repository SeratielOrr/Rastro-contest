import { expect, test } from "vitest";
import { fixture, shape } from "../../src/contracts/verify.ts";
import {
	type Arm,
	eventId,
	type FunnelInput,
	type FunnelResult,
	runFunnel,
	STAGES,
} from "../../src/engine/funnel.ts";
import {
	affinity,
	availability,
	crossed,
	derive,
	effort,
	RULES_VERSION,
	sigmoid,
} from "../../src/engine/rules.ts";
import type { Person } from "../../src/world/person.ts";
import { drawHash } from "../../src/world/random.ts";

const product = fixture("nimbo");
const vector = fixture("vector-sorteo");

// Perfil artificial del vector aritmético. La p3 de la mesa se conserva intacta.
function example(arm: Arm = "A"): FunnelInput {
	const person: Person = structuredClone(fixture("mesa/personas")[2]);
	for (const trait of Object.keys(person.traits) as (keyof Person["traits"])[])
		person.traits[trait] = 55;
	person.budget = 770;
	person.modifiers = {
		curiosidad: 0.5,
		apertura: 0.5,
		escepticismo: 0.5,
		presion_social: 0.5,
	};
	person.context.interests = ["fotos", "viajes"];
	person.context.price_sensitivity = 0.5;
	person.state = {
		animo: 0.5,
		tiempo: 0.5,
		energia: 0.5,
		estres: 0.5,
		receptividad: 0.5,
		paciencia_actual: 0.5,
		recent: "",
	};
	return {
		person,
		seed: 419,
		run: "prueba419",
		arm,
		round: 1,
		startSeq: 1,
		content: { ...product.shared, headline: product.headlines[arm] },
	};
}

const accept = () => 0.00001;
const decline = () => 0.99999;
const path = (result: FunnelResult) =>
	result.events.map((e) => [e.action, e.stage, e.parent]);

for (const arm of ["A", "B"] as const) {
	test(`vector 0.1 de atención ${arm}, sorteo compartido entre mundos`, () => {
		const input = example(arm);
		const result = runFunnel(input);
		const first = result.trace[0];
		if (!first) throw new Error("Falta la decisión de atención");
		expect(RULES_VERSION).toBe("0.1");
		expect(first.key).toEqual(vector.canonical_input);
		expect(drawHash(first.key)).toBe(vector.sha256);
		expect(first.u).toBe(vector.u);
		expect(first.logit).toBeCloseTo(vector.expect[arm].logit, 14);
		expect(first.probability).toBeCloseTo(vector.expect[arm].p_read, 14);
		expect(first.signals.E).toBe(vector.expect[arm].length / 160);
		expect(result.decision).toBe(vector.expect[arm].action);
		expect(first.signals).toMatchObject({
			F: 0.5,
			I: 0.5,
			T: 0.5,
			S: 0,
			V: 0.5,
			N: 0.5,
			Q: 0.5,
			L: 0,
		});
	});
}

test("observar e ignorar son finales silenciosos y no consumen lecturas", () => {
	for (const observe of [true, false]) {
		const input = example();
		const before = structuredClone(input.person);
		const result = runFunnel({
			...input,
			random: (key) =>
				key[5] === "observar" && observe ? accept() : decline(),
		});
		expect(path(result)).toEqual([
			["expose", "headline", null],
			[observe ? "observe" : "ignore", "headline", "a1"],
		]);
		expect(result.trace[1]?.probability).toBe(0.5);
		expect(result.read).toBe(false);
		expect(result.lastRead).toBeNull();
		expect(result.intent).toBe(false);
		expect(input.person).toEqual(before);
	}
});

test("la igualdad con el umbral queda fuera del intervalo de aceptación", () => {
	const u = vector.expect.A.p_read;
	const result = runFunnel({
		...example(),
		random: (key) => (key[5] === "atencion" ? u : 0.5),
	});
	expect(result.decision).toBe("ignore");
});

test("cada abandono se ancla a la lectura anterior y solo se ven prefijos", () => {
	for (const [i, stop] of STAGES.entries()) {
		if (!i) continue;
		const result = runFunnel({
			...example(),
			random: (key) => (key[4] === stop ? decline() : accept()),
		});
		const reads = result.events.filter((e) => e.action === "read");
		expect(reads.map((ev) => ev.stage)).toEqual(STAGES.slice(0, i));
		expect(result.events.at(-1)).toMatchObject({
			action: "leave",
			stage: stop,
			parent: reads.at(-1)?.id,
		});
		expect(result.intent).toBe(false);
		expect(result.trace.some((t) => t.key[5] === "intencion")).toBe(false);
	}
});

test("el caso de referencia deja de leer antes de valor con un sorteo reproducible", () => {
	const result = runFunnel(example());
	expect(path(result)).toEqual([
		["expose", "headline", null],
		["read", "headline", "a1"],
		["leave", "value", "a2"],
	]);
	expect(result.trace[1]?.signals.T).toBeCloseTo(0.49, 14);
	expect(result.trace[1]?.signals.E).toBe(44 / 160);
});

test("la intención se sortea tras precio y llamada, y puede no producirse", () => {
	for (const intent of [true, false]) {
		const input = example();
		const result = runFunnel({
			...input,
			random: (key) =>
				key[5] === "intencion" && !intent ? decline() : accept(),
		});
		const reads = result.events.filter((e) => e.action === "read");
		expect(reads.map((e) => e.stage)).toEqual(STAGES);
		expect(result.lastRead?.stage).toBe("cta");
		expect(result.intent).toBe(intent);
		if (intent)
			expect(result.events.at(-1)).toMatchObject({
				action: "intent",
				parent: result.lastRead?.id,
			});
		expect(result.trace.at(-1)?.signals.L).toBe(79 / 200);
		expect(result.trace.at(-1)?.key[5]).toBe("intencion");
		expect(input.person.state.tiempo).toBeCloseTo(0.3);
		expect(input.person.state.energia).toBeCloseTo(0.4);
		expect(input.person.memory.stance).toBe(result.stance);
	}
});

test("salir no consulta ni el texto, ni el coste, ni las anotaciones ocultas", () => {
	for (const [i, stop] of STAGES.entries()) {
		if (!i) continue;
		const input = example();
		const forbidden = () => {
			throw new Error("Acceso a una etapa futura");
		};
		input.content.annotations = {};
		for (const future of STAGES.slice(i)) {
			Object.defineProperty(input.content, future, { get: forbidden });
			Object.defineProperty(input.content.annotations, future, {
				get: forbidden,
			});
			if (future === "price")
				Object.defineProperty(input.content, "priceMXN", { get: forbidden });
		}
		const result = runFunnel({
			...input,
			random: (key) => (key[4] === stop ? decline() : accept()),
		});
		expect(result.events.at(-1)?.stage).toBe(stop);
	}
});

test("cambiar solo precio respeta las tres primeras etapas y la decisión de abrir precio", () => {
	const run = (priceMXN: number) => {
		const input = example();
		input.content.priceMXN = priceMXN;
		input.content.price = `${priceMXN} MXN`;
		return runFunnel({ ...input, random: accept });
	};
	const a = run(0),
		b = run(500);
	expect(a.events.slice(0, 4)).toEqual(b.events.slice(0, 4));
	expect(a.trace.slice(0, 4)).toEqual(b.trace.slice(0, 4));
	expect(b.trace.slice(0, 4).every((v) => v.signals.L === 0)).toBe(true);
	expect(b.trace[4]?.signals.L).toBe(1);
	expect(b.stance).toBeLessThan(a.stance);
});

test("las señales visibles pueden cambiar por etapa y una revisión conserva la lectura como padre", () => {
	const input = example();
	input.person.context.values = ["privacidad"];
	input.content.annotations = {
		headline: {
			tags: ["fotos", "viajes"],
			need: 1,
			proof: 1,
			attributes: ["privacidad"],
		},
		value: { tags: [], need: 0, proof: 0, attributes: [] },
	};
	input.person.modifiers.apertura = 1;
	input.person.modifiers.escepticismo = 1;
	const result = runFunnel({ ...input, random: accept });
	expect(result.trace[0]?.signals).toMatchObject({ F: 1, V: 1, N: 1, Q: 1 });
	expect(result.trace[2]?.signals).toMatchObject({ F: 0, V: 0, N: 0, Q: 0 });
	expect(result.events.find((e) => e.action === "shift")).toMatchObject({
		parent: "a3",
		stage: null,
	});
	expect(result.events.find((e) => e.stage === "solution")).toMatchObject({
		parent: "a3",
	});
});

test("una entrega social nueva puede iniciar el recorrido y la repetida solo reevalúa", () => {
	const input = example();
	const source = { parent: "a4", thread: "h1", anchor: "p17-r1-0" };
	const first = runFunnel({
		...input,
		round: 2,
		startSeq: 5,
		source,
		random: accept,
	});
	expect(first.exposure).toMatchObject({
		id: "a5",
		reason: "social",
		parent: "a4",
		thread: "h1",
		stage: null,
	});
	expect(first.trace[0]?.key[6]).toBe(source.anchor);
	expect(first.read).toBe(true);
	const before = structuredClone(input.person.state);
	const repeated = runFunnel({
		...input,
		round: 3,
		startSeq: 20,
		source: { ...source, parent: "a19", anchor: "p17-r2-0" },
		repeat: true,
		signal: -1,
		random: () => {
			throw new Error("Se ha reabierto el embudo");
		},
	});
	expect(repeated.events).toHaveLength(2);
	expect(repeated.trace).toHaveLength(0);
	expect(repeated.read).toBe(false);
	expect(repeated.lastRead).toBeNull();
	expect(repeated.intent).toBe(false);
	expect(input.person.state).toEqual(before);
	expect(() => runFunnel({ ...example(), repeat: true })).toThrow(
		/entrega social/,
	);
});

test("el cambio exige atravesar ambos umbrales y no equivale a una publicación", () => {
	expect(crossed(0.25, -0.25)).toBe(true);
	expect(crossed(-0.25, 0.25)).toBe(true);
	expect(crossed(0.24, -0.6)).toBe(false);
	const input = example();
	input.person.memory.stance = 0.5;
	input.person.context.interests = ["viajes"];
	input.person.modifiers = {
		apertura: 1,
		curiosidad: 1,
		presion_social: 1,
		escepticismo: 1,
	};
	const result = runFunnel({
		...input,
		round: 3,
		startSeq: 8,
		repeat: true,
		signal: -1,
		source: { parent: "a7", thread: "h1", anchor: "p5-r2-0" },
	});
	expect(result.events.at(-1)).toMatchObject({
		action: "shift",
		parent: "a8",
		text: "",
	});
	expect(result.stance).toBeLessThanOrEqual(-0.25);
});

test("las cuatro combinaciones extremas producen probabilidades finitas y acotadas", () => {
	for (const F of [0, 1])
		for (const T of [0, 1]) {
			const input = example(),
				p = input.person;
			p.context.interests = [F ? "fotos" : "viajes"];
			p.state = {
				animo: T,
				energia: T,
				tiempo: T,
				estres: 1 - T,
				paciencia_actual: T,
				receptividad: T,
				recent: "",
			};
			expect(affinity(p)).toBe(F);
			expect(availability(p)).toBe(T);
			const result = runFunnel({ ...input, random: accept });
			for (const t of result.trace) {
				expect(Number.isFinite(t.probability)).toBe(true);
				expect(t.probability).toBeGreaterThanOrEqual(0);
				expect(t.probability).toBeLessThanOrEqual(1);
			}
			expect(p.state.energia).toBeGreaterThanOrEqual(0);
			expect(p.state.tiempo).toBeGreaterThanOrEqual(0);
		}
});

test("los coeficientes 0.1 se aplican a los seis derivados normalizados", () => {
	const p = example().person;
	expect(derive(p)).toEqual({ D: 0.5, C: 0.5, P: 0.5, I: 0.5, R: 0.5, K: 0.5 });
	expect(effort("📷")).toBe(1 / 160);
	expect(effort("x".repeat(500))).toBe(1);
});

test("cada primera impresión tiene una sola decisión, con eventos válidos, estables y sin rama en la clave", () => {
	for (let seed = 0; seed < 80; seed++) {
		const a = runFunnel({ ...example(), seed });
		const b = runFunnel({ ...example("B"), seed, content: example().content });
		expect(a.trace).toEqual(b.trace);
		expect(a.events.filter((e) => e.parent === a.exposure.id)).toHaveLength(1);
		expect(a.events[1]?.action).toBe(a.decision);
		expect(a.events.map((e) => e.action)).toEqual(
			b.events.map((e) => e.action),
		);
		for (const [i, e] of a.events.entries()) {
			shape("evento", e);
			expect(e.seq).toBe(i + 1);
			expect(e.id).toBe(eventId("A", i + 1));
		}
	}
});

test("edad descriptiva y textos de contexto ajenos a la etapa no cambian el resultado", () => {
	const input = example();
	input.person.context.generation = "etiqueta alternativa";
	input.person.context.need = "texto de ensayo";
	expect(runFunnel(input)).toEqual(runFunnel(example()));
});

test("se rechazan entradas fuera de dominio y una salida fallida no aplica costes parciales", () => {
	const input = example(),
		original = structuredClone(input.person);
	for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -2, 2]) {
		expect(() => runFunnel({ ...input, signal: bad })).toThrow();
		expect(() => runFunnel({ ...input, random: () => bad })).toThrow();
	}
	expect(() => sigmoid(Number.NaN)).toThrow();
	expect(() => eventId("A", 0)).toThrow();
	expect(() =>
		runFunnel({ ...input, random: accept, startSeq: 999999 }),
	).toThrow();
	input.content.priceMXN = Number.NaN;
	expect(() => runFunnel({ ...input, random: accept })).toThrow();
	expect(input.person).toEqual(original);
	input.person.traits.soberbia = 9;
	expect(() => derive(input.person)).toThrow();
});
