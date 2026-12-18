import { beforeAll, describe, expect, it } from "vitest";
import { addressOf } from "../../src/city/address.ts";
import { inboxOf } from "../../src/city/inbox.ts";
import {
	CASES,
	type CaseKey,
	type CityCase,
	exportCase,
	find,
	loadCase,
	profile,
	routes,
	tally,
} from "../../src/city/store.ts";
import { summarize } from "../../src/metrics/funnel.ts";
import { eventHash } from "../../src/runs/compare.ts";

// C17 · Validación de la primera versión jugable en las cinco escalas.
const keys = Object.keys(CASES) as CaseKey[];
const built = new Map<CaseKey, CityCase>();
beforeAll(() => {
	for (const k of keys.filter((k) => k !== "bolsillo"))
		built.set(k, loadCase(k));
	built.set("bolsillo", loadCase("bolsillo"));
}, 120000);

describe.each(keys)("C17 · %s", (key) => {
	const c = () => built.get(key) as CityCase;
	it("población esperada y cada ID resuelve a una vivienda única", () => {
		const city = c();
		expect(city.order.length).toBe(CASES[key].population);
		const homes = new Set<string>();
		for (const [slot, id] of city.order.entries()) {
			expect(city.slots.get(id)).toBe(slot);
			const a = addressOf(slot);
			homes.add(`${a.barrio}/${a.manzana}/${a.edificio}/${a.vivienda}`);
			// La búsqueda universal llega por código.
			if (slot % 997 === 0 || slot === city.order.length - 1)
				expect(find(city, city.codes.get(id) ?? "")[0]?.id).toBe(id);
		}
		expect(homes.size).toBe(city.order.length);
	});
	it("conservación de eventos: la ciudad no altera el registro", () => {
		const city = c();
		const e = exportCase(city);
		for (const arm of ["A", "B"] as const) {
			expect(eventHash(e[arm].events)).toBe(city.arms[arm].hash);
			expect(new Set(e[arm].events.map((x) => x.id)).size).toBe(
				e[arm].events.length,
			);
		}
	});
	it("sumas por barrio, manzana y edificio coinciden con el motor en cada día", () => {
		const city = c();
		for (const arm of ["A", "B"] as const) {
			const events = city.arms[arm].history.events;
			for (let day = 1; day <= city.days; day++) {
				const b = tally(city, arm, day, "barrio");
				const m = summarize(
					events.filter((x) => x.round <= day) as never,
					city.order.length,
				);
				expect(b.total.residents).toBe(city.order.length);
				expect(b.total.reached).toBe(m.unique_exposed);
				expect(b.total.authors).toBe(m.distinct_public_authors);
				expect(b.total.intent).toBe(m.intents);
				expect(b.total.deliveries).toBe(m.impressions - m.initial);
				for (const level of ["barrio", "manzana", "edificio"] as const) {
					const t = tally(city, arm, day, level);
					for (const k of [
						"residents",
						"reached",
						"authors",
						"silent",
						"deliveries",
						"support",
						"criticism",
						"intent",
					] as const)
						expect(t.cells.reduce((n, x) => n + x[k], 0)).toBe(b.total[k]);
				}
			}
		}
	});
	it("rutas: todas las entregas sociales quedan en alguna ruta", () => {
		const city = c();
		for (const arm of ["A", "B"] as const) {
			const social = city.arms[arm].history.events.filter(
				(e) => e.action === "expose" && e.reason === "social",
			).length;
			for (const level of ["barrio", "manzana", "edificio"] as const)
				expect(
					routes(city, arm, { day: city.days }, level).reduce(
						(n, r) => n + r.count,
						0,
					),
				).toBe(social);
		}
	});
	it("al retroceder desaparecen los eventos futuros de la ficha y los contadores", () => {
		const city = c();
		const h = city.arms.B.history;
		const post = h.events.find((e) => e.round > 1 && e.text);
		if (!post) return;
		const before = profile(city, "B", { day: post.round - 1 }, post.person);
		expect(before?.inbox.published.some((p) => p.post.id === post.id)).toBe(
			false,
		);
		const at = profile(
			city,
			"B",
			{ day: post.round, seq: post.seq },
			post.person,
		);
		expect(at?.inbox.published.some((p) => p.post.id === post.id)).toBe(true);
		const prev = profile(
			city,
			"B",
			{ day: post.round, seq: post.seq - 1 },
			post.person,
		);
		expect(prev?.inbox.published.some((p) => p.post.id === post.id)).toBe(
			false,
		);
		const t1 = tally(
			city,
			"B",
			{ day: post.round, seq: post.seq - 1 },
			"barrio",
		).total.authors;
		const t2 = tally(city, "B", { day: post.round, seq: post.seq }, "barrio")
			.total.authors;
		expect(t2 - t1).toBeLessThanOrEqual(1);
		expect(t2).toBeGreaterThanOrEqual(t1);
	});
	it("A/B conserva Min y día y señala la entrega ausente en el otro mundo", () => {
		const city = c();
		const id = city.order[0] as string;
		const a = profile(city, "A", { day: city.days }, id);
		const b = profile(city, "B", { day: city.days }, id);
		expect(a?.person?.address).toBe(b?.person?.address);
		const days = (x: typeof a) =>
			new Set(
				x?.inbox.received
					.filter((r) => r.cause === "social")
					.map((r) => r.exposure.round),
			);
		const da = days(a),
			db = days(b);
		expect(a?.compare.missingThere).toEqual(
			[...da].filter((d) => !db.has(d)).sort((x, y) => x - y),
		);
	});
});

describe("C17 · 10,000 IDs y decisiones del motor", () => {
	it("los 10,000 Mins tienen bandeja consultable sin recorrer el mundo", () => {
		const city = built.get("bolsillo") as CityCase;
		let received = 0;
		const t = performance.now();
		for (const id of city.order)
			received += inboxOf(city.arms.B.history, id, { day: 14 }).received.length;
		const ms = performance.now() - t;
		expect(received).toBe(6000 + 1103);
		// Diez mil bandejas en menos de 2 s: cada consulta solo lee la lista de la persona.
		expect(ms).toBeLessThan(2000);
	});
	it("hay al menos un cruce real entre segmentos en cada variante de Bolsillo", () => {
		const city = built.get("bolsillo") as CityCase;
		expect(city.arms.A.deliveries.filter((d) => d.cross).length).toBe(36);
		expect(city.arms.B.deliveries.filter((d) => d.cross).length).toBe(21);
	});
});
