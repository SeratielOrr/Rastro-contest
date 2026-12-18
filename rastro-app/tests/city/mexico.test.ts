import { describe, expect, it } from "vitest";
import { cityRequest } from "../../src/city/api.ts";

interface Row {
	id: string;
	residents: number;
}
interface Body {
	population: number;
	locator: { ids: string[]; places: string[]; roles: string[] };
	mexico: { places: Row[]; roles: Row[] };
	total: { residents: number };
	person: { place?: string; role?: string };
}

// Bolsillo en México: la misma campaña con la mezcla de lugares del país y roles
// como en México. La ciudad muestra lugar y papel (auditoría, filas 54 a 56).
const get = (op: string, q = "") =>
	cityRequest(
		`/api/city/bolsillo-mexico/${op}`,
		new URLSearchParams(q),
	) as unknown as Body;

describe("Bolsillo en México · lugares y roles en la ciudad", () => {
	// El primer cálculo del caso de 10,000 tarda unos segundos.
	it("cada Min tiene lugar y papel, y las cifras por lugar suman la población", {
		timeout: 60000,
	}, () => {
		const s = get("summary", "arm=B");
		expect(s.population).toBe(10000);
		expect(s.locator.places).toHaveLength(10000);
		expect(s.locator.roles.every(Boolean)).toBe(true);
		const places = Object.fromEntries(
			s.mexico.places.map((x: Row) => [x.id, x.residents]),
		);
		expect(Object.keys(places).sort()).toEqual([
			"cdmx",
			"ciudad_chica",
			"ciudad_grande",
			"rural",
		]);
		expect(
			Object.values(places).reduce((a: number, b: number) => a + b, 0),
		).toBe(10000);
		// Mezcla del país 8/43/29/20 con tolerancia del sorteo.
		expect(Math.abs((places.cdmx as number) - 800)).toBeLessThan(150);
		expect(Math.abs((places.rural as number) - 2000)).toBeLessThan(250);
		const roles = s.mexico.roles.map((x: Row) => x.id);
		expect(roles).toContain("cuida");
		expect(roles).toContain("provee");
		expect(
			s.mexico.roles.reduce((a: number, x: Row) => a + x.residents, 0),
		).toBe(10000);
	});
	it("filtrar por lugar o por papel recorta el conteo, y un valor inválido da error claro", () => {
		const all = get("summary", "arm=B").mexico.places;
		const rural = all.find((x: Row) => x.id === "rural") as Row;
		const t = get("tally", "arm=B&level=barrio&place=rural");
		expect(t.total.residents).toBe(rural.residents);
		const cuida = get("tally", "arm=B&level=barrio&role=cuida");
		expect(cuida.total.residents).toBeGreaterThan(0);
		expect(cuida.total.residents).toBeLessThan(10000);
		expect(() => get("tally", "arm=B&place=marte")).toThrow(
			/Lugar desconocido/,
		);
		expect(() => get("tally", "arm=B&role=astronauta")).toThrow(
			/Papel desconocido/,
		);
	});
	it("la ficha y la búsqueda de un Min traen su lugar y su papel", () => {
		const s = get("summary", "arm=B");
		const id = s.locator.ids[0];
		const m = get("min", `arm=B&id=${id}`);
		expect(m.person.place).toBe(s.locator.places[0]);
		expect(m.person.role).toBe(s.locator.roles[0]);
	});
	it("los casos sin lugares no cambian: sin campo mexico ni lugar en la ficha", () => {
		const s = cityRequest(
			"/api/city/bolsillo-90/summary",
			new URLSearchParams("arm=B"),
		) as unknown as Body;
		expect(s.mexico).toBeUndefined();
		expect(s.locator.places).toBeUndefined();
		expect(() =>
			cityRequest(
				"/api/city/bolsillo-90/tally",
				new URLSearchParams("arm=B&place=rural"),
			),
		).toThrow(/Lugar desconocido/);
	});
});
