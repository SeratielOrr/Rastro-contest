import { describe, expect, it } from "vitest";
import { cityRequest } from "../../src/city/api.ts";
import { cachedCases } from "../../src/city/store.ts";

// Mejoras proactivas: la API rechaza parámetros mal escritos antes de construir
// el caso (el de 10,000 tarda segundos y ocupa cerca de 200 MB), y lo que cae
// fuera del caso responde con error en vez de datos vacíos.
const ask =
	(path: string, q = "") =>
	() =>
		cityRequest(path, new URLSearchParams(q));

describe("validación antes de cargar el caso", () => {
	it("variante, nivel, página o día mal escritos no construyen el caso", () => {
		expect(cachedCases()).toEqual([]);
		for (const [q, msg] of [
			["arm=X", /Variante desconocida/],
			["level=planeta", /Nivel desconocido/],
			["size=0", /Revisa size/],
			["page=-1", /Revisa page/],
			["day=uno", /Revisa day/],
			["seq=1.5", /Revisa seq/],
		] as const)
			expect(ask("/api/city/bolsillo-mexico/summary", q), q).toThrow(msg);
		expect(cachedCases()).toEqual([]);
	});
	it("la lista de casos responde también con barra final", () => {
		const a = cityRequest("/api/city", new URLSearchParams());
		const b = cityRequest("/api/city/", new URLSearchParams());
		expect(b).toEqual(a);
	});
});

describe("índices fuera del caso", () => {
	it("una manzana o un ámbito sin gente da error claro", () => {
		// La mesa tiene 6 Mins: solo existe la manzana 0 y el barrio 0.
		expect(ask("/api/city/mesa/block", "index=5")).toThrow(/Fuera del caso/);
		expect(ask("/api/city/mesa/tally", "scope=barrio&index=3")).toThrow(
			/Fuera del caso/,
		);
		expect(ask("/api/city/mesa/routes", "scope=manzana&index=9")).toThrow(
			/Fuera del caso/,
		);
		expect(
			cityRequest("/api/city/mesa/block", new URLSearchParams("index=0")),
		).toBeTruthy();
		expect(
			cityRequest(
				"/api/city/mesa/tally",
				new URLSearchParams("scope=barrio&index=0"),
			),
		).toBeTruthy();
	});
});
