import { expect, test } from "vitest";
import { runCampaign } from "../../src/campaign/run.ts";
import { campaignPlan } from "../../src/campaign/standard.ts";
import { runWorld } from "../../src/engine/rounds.ts";
import { eventHash, scenario } from "../../src/runs/compare.ts";
import { cloneWorlds, makeWorld } from "../../src/world/index.ts";
import { runFunnel } from "../../src/engine/funnel.ts";

const input = {
	version: "camp-1",
	name: "Curso de idiomas",
	brief: "Lecciones de cinco minutos al día.",
	promise: "Practica a tu ritmo",
	goal: "intent",
	start: "2026-12-12",
	days: 7,
	population: 300,
	seed: 419,
	bridges: true,
	coverage: 60,
	priceMXN: 32.5,
	cta: "Empezar",
	headlines: {
		A: "Practica francés",
		B: "Aprende francés en sesiones de cinco minutos",
	},
	mode: "auto",
};
const plan = (changes = {}) => campaignPlan({ ...input, ...changes }).campaign;

test("Un ingreso nulo no recibe una categoría relativa ni permite intención de pago", () => {
	const segments = plan().segments.map((s) => ({ ...s, income: 0 }));
	const data = runCampaign(plan({ mode: "manual", scoring: "auto", segments }));
	for (const { min } of data.people) {
		expect(min.wealth).toBe("Sin ingreso");
		expect(min.availableMXN).toBe(0);
	}
	for (const arm of [data.A, data.B]) {
		expect(arm.events.some((event) => event.action === "intent")).toBe(false);
	}
});
function readOffer(
	changes: Partial<{
		match: number;
		readiness: number;
		availableMXN: number;
		priceMXN: number;
		clarity: number;
		proof: number;
		pressure: number;
		cta: string;
	}> = {},
) {
	const {
		match = 0.65,
		readiness = 0.6,
		availableMXN = 800,
		priceMXN = 500,
		clarity = 0.7,
		proof = 0.5,
		pressure = 0.3,
		cta = "Ver detalles",
	} = changes;
	const person = cloneWorlds(makeWorld(scenario(), 419)).A.people[0];
	if (!person) throw Error("Sin persona");
	const result = runFunnel({
		person,
		seed: 419,
		arm: "A",
		run: "ensayo",
		round: 1,
		startSeq: 1,
		random: () => 0.000001,
		content: {
			headline: "Conoce el curso",
			value: "Habla francés",
			solution: "Practica a diario",
			price: `${priceMXN} MXN`,
			cta,
			priceMXN,
			message: { clarity, proof, pressure },
			individual: { match, readiness, availableMXN },
		},
	});
	const first = result.trace[0],
		last = result.trace.at(-1);
	if (!first || !last || last.key[5] !== "intencion")
		throw Error("Falta el recorrido");
	return { first, last, result };
}
test("la disposición y afinidad inciden en el logit de atención sin cambiar el sorteo", () => {
	const low = readOffer({ readiness: 0, match: 0 }).first;
	const ready = readOffer({ readiness: 1, match: 0 }).first;
	const fit = readOffer({ readiness: 0, match: 1 }).first;
	expect(ready.u).toEqual(low.u);
	expect(Number(ready.logit) - Number(low.logit)).toBeCloseTo(0.55);
	expect(Number(fit.logit) - Number(low.logit)).toBeCloseTo(1.7);
});
test("esfuerzo, respaldo y presión cambian señales de lectura y postura", () => {
	const clear = readOffer({ clarity: 1 }),
		unclear = readOffer({ clarity: 0 });
	expect(unclear.first.signals.E - clear.first.signals.E).toBeCloseTo(0.3);
	expect(clear.first.probability).toBeGreaterThan(unclear.first.probability);
	expect(readOffer({ proof: 1 }).result.stance).toBeGreaterThan(
		readOffer({ proof: 0 }).result.stance,
	);
	expect(readOffer({ pressure: 1 }).last.signals.N).toBeLessThan(
		readOffer({ pressure: 0 }).last.signals.N,
	);
	const gentle = readOffer({ cta: "Ver detalles" }),
		urgent = readOffer({ cta: "Comprar ahora" });
	expect(urgent.first).toEqual(gentle.first);
	expect(urgent.last.probability).toBeLessThan(gentle.last.probability);
});
test("el presupuesto solo opera al revelar el precio, con fricción gradual y barrera estricta", () => {
	const exact = readOffer({ availableMXN: 500 }),
		below = readOffer({ availableMXN: 499 });
	expect(exact.first).toEqual(below.first);
	expect(exact.last.signals.L).toBe(0.5);
	expect(exact.result.intent).toBe(true);
	expect(below.last.signals.L).toBeCloseTo(500 / 999);
	expect(below.last.probability).toBe(0);
	expect(below.result.events.some((e) => e.action === "intent")).toBe(false);
	expect(readOffer({ availableMXN: 0, priceMXN: 0 }).last.signals.L).toBe(0);
});
test("las trazas reproducen el primer contacto, la última lectura y los sorteos de reacción", () => {
	const data = runCampaign(plan({ priceMXN: 1000000, days: 1, coverage: 100 }));
	expect(data.A.metrics.intents).toBe(0);
	expect(data.A.metrics.read_cta).toBeGreaterThan(0);
	const ids = new Set(data.people.map((p) => p.min.code));
	expect(ids.size).toBe(data.people.length);
	for (const p of data.people) {
		const t = data.A.traces[p.id];
		if (!t) throw Error("Sin traza");
		const reads = data.A.events.filter(
			(e) => e.person === p.id && e.action === "read",
		);
		expect(t.F).toBe(p.min.match);
		expect(t.read).toBe(t.draw < t.attention);
		expect(t.stance).toBe(reads.at(-1)?.stance ?? null);
		expect(t.day).toBe(1);
		expect(t.budgetBlocked).toBe(
			reads.some((e) => e.stage === "price") ? true : null,
		);
		if (t.stage === "cta") expect(t.intent).toBe(0);
		if (t.read) {
			expect(t.socialDraw).toBeGreaterThan(0);
			expect(t.criticize).toBeGreaterThanOrEqual(0);
			expect(t.support).toBeGreaterThanOrEqual(0);
		} else expect(t.action).toBeNull();
	}
});
const segments = (weights: number[], fit = 80) =>
	plan().segments.map((s, i) => ({ ...s, weight: weights[i], fit }));

test("la cohorte emparejada se distribuye por segmento y día sin contacto social previo", () => {
	const campaign = plan();
	const result = runCampaign(campaign);
	expect(result.mode).toBe("campaign");
	expect(result.facts).toEqual([{ id: "f2", text: input.promise }]);
	expect(JSON.stringify(result.people)).not.toMatch(
		/Nimbo|álbum|fotos|eventos|galería/i,
	);
	for (const s of campaign.segments) {
		const members = result.people.filter((p) => p.home === s.id);
		expect(members.length).toBe(s.count);
		expect(members.every((p) => p.context.need === s.description)).toBe(true);
	}
	const assignments = [];
	for (const { events, metrics } of [result.A, result.B]) {
		const exposures = events.filter((e) => e.action === "expose");
		const direct = exposures.filter((e) => e.reason === "direct");
		expect(new Set(direct.map((e) => e.person)).size).toBe(180);
		expect(direct).toHaveLength(180);
		assignments.push(direct.map((e) => [e.person, e.round]));
		for (const s of campaign.segments) {
			const contacts = direct.filter((e) => e.community === s.id);
			expect(contacts.length).toBe(s.direct);
			const counts = Array.from(
				{ length: campaign.days },
				(_, i) => contacts.filter((e) => e.round === i + 1).length,
			);
			expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
		}
		const days = new Map(direct.map((e) => [e.person, e.round]));
		const social = exposures.filter((e) => e.reason === "social");
		expect(social.length).toBeGreaterThan(0);
		expect(social.every((e) => e.round > (days.get(e.person) ?? 0))).toBe(true);
		expect(metrics.initial).toBe(180);
		expect(metrics.unique_exposed).toBe(metrics.initial + metrics.first_social);
		expect(metrics.impressions).toBe(exposures.length);
		expect(metrics.missing_first).toBe(0);
	}
	expect(assignments[0]).toEqual(assignments[1]);
});

test("las jornadas vacías no cancelan las reservas futuras ni generan exposición doble", () => {
	const result = runCampaign(
		plan({
			population: 90,
			coverage: 10,
			days: 30,
			mode: "manual",
			scoring: "auto",
			segments: segments([100, 0, 0], 0),
		}),
	);
	expect(result.groups).toHaveLength(1);
	expect(result.people.every((p) => p.also.length === 0)).toBe(true);
	for (const { events, metrics } of [result.A, result.B]) {
		expect(metrics.initial).toBe(9);
		expect(events.some((e) => e.round === 30 && e.reason === "direct")).toBe(
			true,
		);
	}
});

test.each([
	[1, 2, 97],
	[0, 99, 1],
	[0, 0, 100],
])("admite segmentos de uno o dos habitantes (%i, %i, %i)", (a, b, c) => {
	const weights = [a, b, c];
	const result = runCampaign(
		plan({
			population: 90,
			days: 1,
			coverage: 100,
			mode: "manual",
			scoring: "auto",
			segments: segments(weights),
		}),
	);
	expect(result.groups.length).toBe(weights.filter((n) => n > 0).length);
	expect(result.A.metrics.initial).toBe(90);
	expect(result.A.metrics.impressions).toBe(90);
	expect(result.A.events.every((e) => e.round === 1)).toBe(true);
});

test("A/A y cambios de ponderación no modifican la conducta, la afinidad sí", () => {
	const equal = { A: input.headlines.A, B: input.headlines.A };
	const make = (fit: number) =>
		plan({
			headlines: equal,
			mode: "manual",
			scoring: "auto",
			segments: segments([50, 50, 0], fit),
		});
	const spec = make(100);
	const high = runCampaign(spec),
		low = runCampaign(make(0));
	const alternate = runCampaign({
		...spec,
		weights: { attention: 100, reach: 0, intent: 0, engagement: 0 },
	});
	expect(eventHash(high.A.events)).toBe(eventHash(high.B.events));
	expect(high.A.metrics).toEqual(high.B.metrics);
	expect(eventHash(high.A.events)).toBe(eventHash(alternate.A.events));
	expect(high.A.metrics.initial_headline_reads).toBeGreaterThan(
		low.A.metrics.initial_headline_reads,
	);
});

test("el calendario exige exactamente la cohorte y el motor sin opción conserva el día 1", () => {
	const spec = scenario();
	const world = makeWorld(spec, 419);
	const config = { ...spec, run: "test" };
	const run = (days?: Map<string, number>) =>
		runWorld(cloneWorlds(world).A, { ...config, directDays: days });
	expect(() => run(new Map())).toThrow(/Calendario/);
	expect(() => run(new Map(world.direct.map((id) => [id, 5])))).toThrow(/Día/);
	const normal = run();
	expect(
		normal.events
			.filter((e) => e.reason === "direct")
			.every((e) => e.round === 1),
	).toBe(true);
	expect(run(new Map(world.direct.map((id) => [id, 1]))).events).toEqual(
		normal.events,
	);
});
