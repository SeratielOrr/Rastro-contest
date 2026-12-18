import { describe, expect, it } from "vitest";
import {
	addressCode,
	addressOf,
	assignHomes,
	capacity,
} from "../../src/city/address.ts";
import {
	type CityEvent,
	HistoryError,
	indexHistory,
	kindOf,
} from "../../src/city/history.ts";
import { manual } from "../../src/server/data.ts";

describe("C04 · domicilios", () => {
	it("10,000 plazas distintas con coordenadas únicas", () => {
		expect(capacity()).toBe(10000);
		const seen = new Set<string>(),
			codes = new Set<string>();
		for (let s = 0; s < 10000; s++) {
			const a = addressOf(s);
			seen.add(`${a.x},${a.y},${a.vivienda}`);
			codes.add(addressCode(a));
		}
		expect(seen.size).toBe(10000);
		expect(codes.size).toBe(10000);
		expect(() => addressOf(10000)).toThrow(RangeError);
	});
	it("reparto desigual, grupo excluido y último edificio incompleto", () => {
		const people = [
			...Array.from({ length: 7 }, (_, i) => ({
				id: `p${30 + i}`,
				home: "org",
			})),
			...Array.from({ length: 16 }, (_, i) => ({
				id: `p${10 + i}`,
				home: "fest",
			})),
		];
		// «foto» no tiene miembros: no ocupa plazas.
		const { order, slots } = assignHomes(people, ["fest", "foto", "org"]);
		expect(order.length).toBe(23);
		expect(new Set(slots.values()).size).toBe(23);
		expect(order.slice(0, 16).every((id) => Number(id.slice(1)) < 30)).toBe(
			true,
		);
		// Frontera mixta: el edificio 2 mezcla fest y org.
		expect(addressOf(slots.get("p30") as number).building).toBe(1);
		expect(addressOf(22).vivienda).toBe(2);
		// Reproducible aunque cambie el orden de entrada.
		const again = assignHomes([...people].reverse(), ["fest", "foto", "org"]);
		expect([...again.slots]).toEqual([...slots]);
	});
	it("rechaza duplicados y segmentos desconocidos", () => {
		expect(() =>
			assignHomes(
				[
					{ id: "p1", home: "a" },
					{ id: "p1", home: "a" },
				],
				["a"],
			),
		).toThrow();
		expect(() => assignHomes([{ id: "p1", home: "b" }], ["a"])).toThrow();
	});
});

describe("C03 · contrato de la historia", () => {
	const d = manual();
	const opts = { run: d.run, arm: "B" as const, days: 4 };
	const events = d.B.events as unknown as CityEvent[];
	it("indexa la mesa por persona, padre, hilo y día", () => {
		const h = indexHistory(events, opts);
		expect(h.byThread.get("hb")?.length).toBeGreaterThan(0);
		expect(h.dayEnd[4]).toBe(events.length);
		expect(h.dayEnd[0]).toBe(0);
		expect(new Set(h.kinds)).toEqual(
			new Set(["exposure", "reading", "decision", "text"]),
		);
	});
	it("distingue exposición, lectura, decisión, texto y revisión", () => {
		expect(kindOf({ action: "expose" })).toBe("exposure");
		expect(kindOf({ action: "read" })).toBe("reading");
		expect(kindOf({ action: "leave" })).toBe("decision");
		expect(kindOf({ action: "share" })).toBe("text");
		expect(kindOf({ action: "shift" })).toBe("revision");
	});
	const broken = (f: (e: CityEvent[]) => void) => {
		const copy = structuredClone(events);
		f(copy);
		return () => indexHistory(copy, opts);
	};
	it("rechaza padres inexistentes, padres futuros y desorden", () => {
		expect(
			broken((e) => {
				(e[4] as CityEvent).parent = "zz9";
			}),
		).toThrow(HistoryError);
		expect(
			broken((e) => {
				(e[4] as CityEvent).parent = (e[9] as CityEvent).id;
			}),
		).toThrow(/futuro/);
		expect(
			broken((e) => {
				(e[3] as CityEvent).seq = 1;
			}),
		).toThrow(/secuencia/);
		expect(
			broken((e) => {
				(e[2] as CityEvent).round = 3;
			}),
		).toThrow(/día/);
		expect(
			broken((e) => {
				(e[1] as CityEvent).id = (e[0] as CityEvent).id;
			}),
		).toThrow(/repetido/);
		expect(() => indexHistory(events, { ...opts, arm: "A" })).toThrow(/ajena/);
	});
});
