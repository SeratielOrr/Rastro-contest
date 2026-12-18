import { describe, expect, it } from "vitest";
import {
	campaignPlaces,
	countryMix,
	nationalReferenceMXN,
	placeIds,
	placeIncome,
	placeName,
	placeOnline,
	placesData,
} from "../../src/campaign/places.ts";
import {
	applyTime,
	arrangementProbabilities,
	coupleShare,
	drawSex,
	roleEffects,
	rolesMode,
} from "../../src/campaign/roles.ts";

// Mejoras proactivas: pruebas directas de las funciones de lugares y roles que
// solo se probaban a través de runCampaign. No cambian ninguna regla de los Mins:
// comprueban rangos, sumas y los casos borde que ya promete el código.
describe("places.ts", () => {
	it("countryMix suma 100 y sale de mezcla_pais", () => {
		const m = countryMix();
		expect(Object.keys(m)).toEqual([...placeIds]);
		expect(Object.values(m).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6);
		for (const id of placeIds)
			expect(m[id]).toBeCloseTo(placesData().mezcla_pais[id] * 100, 9);
	});
	it("campaignPlaces: sin el campo no cambia nada; con él completa los cuatro lugares", () => {
		expect(campaignPlaces({})).toBeUndefined();
		const m = campaignPlaces({ places: { rural: 100 } });
		expect(m && Object.keys(m).sort()).toEqual([...placeIds].sort());
		expect(m?.rural).toBe(100);
	});
	it("placeName da un nombre para cada lugar", () => {
		for (const id of placeIds) expect(placeName(id)).toMatch(/\S/);
	});
	it("placeIncome: el decil queda entre 0 y 9 aun en los extremos, y el ingreso crece con el decil", () => {
		for (const id of placeIds) {
			expect(placeIncome(id, 0).decile).toBe(0);
			expect(placeIncome(id, 0.999999).decile).toBe(9);
			expect(placeIncome(id, 1).decile).toBe(9);
			expect(placeIncome(id, -0.1).decile).toBe(0);
			const ingresos = Array.from(
				{ length: 10 },
				(_, d) => placeIncome(id, (d + 0.5) / 10).householdMXN,
			);
			for (let d = 1; d < 10; d++)
				expect(ingresos[d]).toBeGreaterThanOrEqual(ingresos[d - 1] as number);
			for (let d = 0; d < 10; d++)
				expect(Number.isFinite(placeIncome(id, (d + 0.5) / 10).margin)).toBe(
					true,
				);
		}
	});
	it("nationalReferenceMXN es un ingreso positivo y finito", () => {
		const v = nationalReferenceMXN();
		expect(Number.isFinite(v)).toBe(true);
		expect(v).toBeGreaterThan(0);
	});
	it("placeOnline: sin internet no hay horas; edades fuera de tabla usan el último tramo", () => {
		for (const id of placeIds) {
			expect(placeOnline(id, 30, 0.999999)).toEqual({
				online: false,
				hoursOnline: 0,
			});
			const si = placeOnline(id, 30, 0);
			expect(si.online).toBe(true);
			expect(si.hoursOnline).toBeGreaterThan(0);
			expect(() => placeOnline(id, 130, 0.5)).not.toThrow();
		}
	});
});

describe("roles.ts", () => {
	it("rolesMode: sin lugares no hay roles; «neutral» se respeta y todo lo demás es «mexico»", () => {
		expect(rolesMode({ roles: "neutral" })).toBeUndefined();
		expect(rolesMode({ places: { rural: 100 }, roles: "neutral" })).toBe(
			"neutral",
		);
		expect(rolesMode({ places: { rural: 100 }, roles: "comparar" })).toBe(
			"mexico",
		);
		expect(rolesMode({ places: { rural: 100 } })).toBe("mexico");
	});
	it("coupleShare está entre 0 y 1 en toda edad", () => {
		for (const age of [0, 18, 24, 25, 59, 60, 99]) {
			const v = coupleShare(age);
			expect(v).toBeGreaterThanOrEqual(0);
			expect(v).toBeLessThanOrEqual(1);
		}
	});
	it("arrangementProbabilities suma 1 en cada lugar y decil", () => {
		for (const id of placeIds)
			for (let d = 0; d < 10; d++) {
				const p = arrangementProbabilities(id, d);
				const vals = Object.values(p).filter(
					(x): x is number => typeof x === "number",
				);
				for (const v of vals) expect(v).toBeGreaterThanOrEqual(0);
				expect(
					p.los_dos + p.uno_y_medio + p.solo_el + p.solo_ella + p.ninguno,
				).toBeCloseTo(1, 9);
			}
	});
	it("roleEffects: un papel que no corresponde al arreglo da error claro", () => {
		expect(() => roleEffects("rural", "ninguno", "trabaja")).toThrow(
			/no existe/,
		);
		expect(() => roleEffects("rural", "solo_uno", "cuida")).not.toThrow();
	});
	it("drawSex es determinista y acepta edades fuera de los tramos", () => {
		expect(drawSex(7, "p00001", "cdmx", 40)).toBe(
			drawSex(7, "p00001", "cdmx", 40),
		);
		expect(["mujer", "hombre"]).toContain(drawSex(7, "p00001", "rural", 0));
		expect(["mujer", "hombre"]).toContain(drawSex(7, "p00001", "rural", 120));
	});
	it("applyTime deja tiempo y energía entre 0 y 1", () => {
		const s = { tiempo: 0.95, energia: 0.05 };
		applyTime(s, { tiempo: 0.3, energia: -0.4 });
		expect(s).toEqual({ tiempo: 1, energia: 0 });
	});
});
