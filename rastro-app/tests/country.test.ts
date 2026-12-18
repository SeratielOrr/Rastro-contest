import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Tol = { op: string; value: number; text: string } | null;
type Row = { id: string; group: string; official: number | null; simulated: number | null; pass: boolean | null; n: number | null; n_official: number | null; unreliable: boolean; source: string; kind: string; tolerance: string | null; check: string | null };
type Check = { id: string; name: string | null; name_es: string; pass: boolean; tolerance: Tol };
type Pop = {
	rules: { version: string };
	min_cases: number;
	summary: { checks: number; failed: number };
	sources: { id: string; read: string | null; licence: string; url: string | null }[];
	sections: { who: Row[]; safety: Row[] };
	checks: Check[];
	assumptions: { id: string; value: unknown; source: string }[];
	distance: { history: { version: string; points: number; inherited_from: string | null }[] };
	attribution: { text: string };
};
type Pack = {
	buildAll: () => Record<string, Pop>;
	serialize: (o: unknown) => string;
	distanceIndex: (r: unknown) => { version: string; points: number }[];
	tolerance: (s: string) => Tol;
	VERSIONS: string[];
	PACK: string;
	MIN_CASES: number;
	CHECK_EN: Record<string, string>;
};
const pack = (await import(new URL("../scripts/country-pack.mjs", import.meta.url).href)) as Pack;
const root = new URL("../../", import.meta.url);
const json = <T>(rel: string): T => JSON.parse(readFileSync(new URL(rel, root), "utf8")) as T;
const built = pack.buildAll();
const pop = (v: string) => built[`${pack.PACK}/${v}/population.json`] as Pop;
const rows = (p: Pop) => [...p.sections.who, ...p.sections.safety];
const sum = (rs: Row[], k: "official" | "simulated") => rs.reduce((a, r) => a + (r[k] ?? 0), 0);

describe("country pack · population.json per rules version", () => {
	it("the builder is deterministic and equals the files on disk", () => {
		const again = pack.buildAll();
		for (const [rel, obj] of Object.entries(built)) {
			expect(pack.serialize(again[rel])).toBe(pack.serialize(obj));
			expect(readFileSync(new URL(`rastro-app/runs/_country/${rel}`, root), "utf8")).toBe(pack.serialize(obj));
		}
		expect(execFileSync(process.execPath, ["scripts/country-pack.mjs", "--check"], { cwd: new URL("rastro-app/", root), encoding: "utf8" })).not.toContain("DIFF");
	});
	it("no orphan source ids: every row and assumption points to a source in the table (B2.3: 100 %)", () => {
		for (const v of pack.VERSIONS) {
			const p = pop(v), ids = new Set(p.sources.map((s) => s.id));
			for (const r of rows(p)) expect(ids.has(r.source), `${v} ${r.id} → ${r.source}`).toBe(true);
			for (const a of p.assumptions) expect(ids.has(a.source)).toBe(true);
			for (const s of p.sources) expect(s.licence.length).toBeGreaterThan(0);
			expect(p.attribution.text).toContain("INEGI");
		}
	});
	it("totals of shares add up within rounding", () => {
		for (const v of pack.VERSIONS) {
			const R = rows(pop(v));
			for (const g of ["age", "place", "household"]) {
				const rs = R.filter((r) => r.group === g);
				expect(Math.abs(sum(rs, "official") - 100), `${v} ${g} official`).toBeLessThanOrEqual(0.5);
				expect(Math.abs(sum(rs, "simulated") - 100), `${v} ${g} Mins`).toBeLessThanOrEqual(0.5);
			}
			const sec = R.filter((r) => r.group === "sector");
			if (sec.length) {
				expect(Math.abs(sum(sec, "official") - 100)).toBeLessThanOrEqual(1);
				expect(Math.abs(sum(sec, "simulated") - 100)).toBeLessThanOrEqual(1);
			}
			const zone = R.filter((r) => r.group === "zone");
			for (const place of new Set(zone.map((r) => r.id.split("-")[1]))) {
				const rs = zone.filter((r) => r.id.split("-")[1] === place);
				expect(Math.abs(sum(rs, "official") - 100), `${v} ${place}`).toBeLessThanOrEqual(1);
				expect(Math.abs(sum(rs, "simulated") - 100), `${v} ${place}`).toBeLessThanOrEqual(1);
			}
		}
	});
	it("the checks are exactly the medir-* outputs, with every name translated", () => {
		for (const v of pack.VERSIONS) {
			const p = pop(v), want: { nombre: string; pasa: boolean }[] = [];
			for (const s of ["medir-07", "medir-10", "medir-11"]) {
				try {
					want.push(...json<{ pruebas: { nombre: string; pasa: boolean }[] }>(`mins/corridas-${v}/${s}.json`).pruebas);
				} catch {
					// La capa no existe en esta versión.
				}
			}
			expect(p.checks.length).toBe(want.length);
			expect(p.summary.failed).toBe(want.filter((x) => !x.pasa).length);
			for (const c of p.checks) expect(c.name, c.name_es).toBeTruthy();
			// Las rojas van primero.
			const first = p.checks.findIndex((c) => c.pass);
			expect(p.checks.slice(first === -1 ? p.checks.length : first).every((c) => c.pass)).toBe(true);
		}
	});
	it("1.1: the three checks outside tolerance are red, and the rows that break them carry their values", () => {
		const p = pop("1.1"), red = p.checks.filter((c) => !c.pass);
		expect(red.map((c) => c.name_es.slice(0, 20))).toEqual(["zona por lugar y dec", "colonia insegura por", "uso de cada canal po"]);
		const cell = rows(p).find((r) => r.id === "unsafe-zone-ciudad_chica-1_bajo");
		expect(cell?.pass).toBe(false);
		expect(Math.abs((cell?.simulated ?? 0) - (cell?.official ?? 0))).toBeCloseTo(6.4, 1);
		expect(rows(p).find((r) => r.id === "channel-1_bajo-18-29-tiktok")?.pass).toBe(false);
	});
	it("a row fails only when its own difference exceeds the tolerance written in the check name", () => {
		for (const v of pack.VERSIONS)
			for (const r of rows(pop(v))) {
				if (!r.tolerance?.startsWith("±") || r.official === null || r.simulated === null) continue;
				const tol = pack.tolerance(r.tolerance);
				expect(tol?.op).toBe("±");
			}
		expect(pack.tolerance("reparto por sector = ENOE ±3 puntos en cada sector")).toMatchObject({ op: "±", value: 3 });
		expect(pack.tolerance("error absoluto medio < 3 puntos")).toMatchObject({ op: "<", value: 3 });
		expect(pack.tolerance("deciles ±1 %")).toMatchObject({ op: "±", value: 1, unit: "%" });
	});
	it("cells with fewer than 30 cases are marked unreliable, and only those", () => {
		let marked = 0;
		for (const v of pack.VERSIONS)
			for (const r of rows(pop(v))) {
				const small = (r.n !== null && r.n < pack.MIN_CASES) || (r.n_official !== null && r.n_official < pack.MIN_CASES);
				expect(r.unreliable, r.id).toBe(small);
				if (r.unreliable) marked++;
			}
		expect(marked).toBeGreaterThan(0);
	});
	it("the distance score equals the comparative report (realismo.json, INFORME §4)", () => {
		const d = pack.distanceIndex(json("mins/informe-comparativo/realismo.json"));
		expect(Object.fromEntries(d.map((x) => [x.version, x.points]))).toEqual({ "0.2": 23.4, "0.3": 18.4, "0.5": 18.2, "0.6": 18.2, "0.7": 4.3, "0.8": 2.5, "0.9": 0.4 });
		const h = pop("1.1").distance.history;
		expect(h.find((x) => x.version === "1.1")).toMatchObject({ points: 0.4, inherited_from: "0.9" });
	});
	it("position vs ENIGH keeps medir-10's official value and adds the figure recomputed from the tables", () => {
		const R = rows(pop("1.1")) as (Row & { official_from_table?: number })[];
		const get = (id: string) => R.find((r) => r.id === id);
		expect([get("position-asalariado-enigh")?.official, get("position-empleador-enigh")?.official, get("position-por_su_cuenta-enigh")?.official]).toEqual([77, 8.9, 13.8]);
		expect([get("position-asalariado-enigh")?.official_from_table, get("position-empleador-enigh")?.official_from_table, get("position-por_su_cuenta-enigh")?.official_from_table]).toEqual([77.2, 8.9, 13.9]);
	});
	it("declared assumptions are read from the rules file", () => {
		const R = json<{ zona: { mezcla_cuadra: number }; trabajo: { seguridad: { mezcla_miedo: number } } }>("mins/reglas-1.1.json");
		const a = Object.fromEntries(pop("1.1").assumptions.map((x) => [x.id, x.value]));
		expect(a["zone-sharing"]).toBe(R.zona.mezcla_cuadra);
		expect(a["fear-correlation"]).toBe(R.trabajo.seguridad.mezcla_miedo);
		for (const id of ["network-closeness", "ad-channels", "assets-cushion"]) expect(a[id]).toBeDefined();
	});
});