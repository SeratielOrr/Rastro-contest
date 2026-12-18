import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { type Claim, checkReading, lintSay, MalformedReading } from "../src/report/check.ts";
import { loadRun, type RunData } from "../src/report/load.ts";
import { checkRun, room } from "../src/report/room.ts";
import { catalogue } from "../src/report/segments.ts";
import { computeStats, holm, rng } from "../src/report/stats.ts";
import { goodReading, miniId as id, writeMiniRun } from "./report-fixtures.ts";

const APP = fileURLToPath(new URL("../", import.meta.url));
let run: RunData;
let dir: string;
beforeAll(() => {
	dir = writeMiniRun().dir;
	run = loadRun(dir);
});

const good = () => goodReading();
const swap = (cid: string, patch: Partial<Claim>) => {
	const r = good();
	r.claims = r.claims.map((c) => (c.id === cid ? { ...c, ...patch } : c)) as typeof r.claims;
	return r;
};
const statusOf = (reading: unknown, cid: string) => {
	const res = checkRun(run, reading);
	const c = res.claims.find((x) => x.id === cid);
	return { res, c };
};

describe("report-check · honest reading", () => {
	it("verifies every claim of an honest reading", () => {
		const res = checkRun(run, good());
		expect(res.claims.map((c) => [c.id, c.status, c.reasons])).toEqual(good().claims.map((c) => [c.id, "verified", []]));
		expect(res.totals).toMatchObject({ claims: 8, verified: 8, withheld: 0, rate: 1 });
		expect(res.consistency).toEqual({ compare_conflicts: [], advice_on_withheld: [], shown_conflicts: 0 });
	});
});

describe("report-check · adversarial fixtures are withheld", () => {
	it("an invented min id", () => {
		const { c } = statusOf(swap("C2", { min_ids: [id(1), "MIN-0419-99999"] }), "C2");
		expect(c?.status).toBe("withheld");
		expect(c?.reasons.join()).toContain("unknown min MIN-0419-99999");
	});
	it("a real Min cited for a segment it is not in", () => {
		// id(81) existe pero trabaja en comercio (SEC03), no en el campo (SEC02).
		const { c } = statusOf(swap("C2", { min_ids: [id(1), id(81)] }), "C2");
		expect(c?.status).toBe("withheld");
		expect(c?.reasons.join()).toContain(`min ${id(81)} is not in SEC02`);
	});
	it("a direction opposite to exact.json", () => {
		const { c } = statusOf(swap("C1", { direction: "lower" }), "C1");
		expect(c?.status).toBe("withheld");
		expect(c?.reasons.join()).toContain("exact.json says higher");
	});
	it("a chain with a missing link", () => {
		const { c } = statusOf(swap("C4", { min_ids: [id(1), id(3)] }), "C4");
		expect(c?.status).toBe("withheld");
		expect(c?.reasons.join()).toContain(`no delivery from ${id(1)} to ${id(3)}`);
	});
	it("a project quote with one changed word", () => {
		const { c } = statusOf(swap("C5", { quote: { file: "anuncio-A.txt", line: 1, text: "Ahorro asegurado." } }), "C5");
		expect(c?.status).toBe("withheld");
		expect(c?.reasons.join()).toContain("not verbatim");
	});
	it("a say text containing a number", () => {
		const { c } = statusOf(swap("C2", { say: "On the farm, 38 of every 100 name the price." }), "C2");
		expect(c?.status).toBe("withheld");
		expect(c?.reasons.join()).toContain("digit");
		expect(lintSay("about forty per cent")).toContain("percentage");
	});
	it("two claims with opposite directions", () => {
		const r = good();
		r.claims.push({ id: "C9", type: "compare", a: "SEC02", b: "SEC03", metric: "adoption", direction: "higher", say: "Farm workers adopt more than shop workers." } as never);
		const res = checkRun(run, r);
		expect(res.consistency.compare_conflicts).toEqual([["C1", "C9"]]);
		for (const k of ["C1", "C9"]) expect(res.claims.find((c) => c.id === k)?.status).toBe("withheld");
		expect(res.consistency.shown_conflicts).toBe(0);
	});
	it("an advice citing a withheld claim", () => {
		const { res, c } = statusOf(swap("C5", { objection: "precio" }), "C8");
		expect(res.claims.find((x) => x.id === "C5")?.status).toBe("withheld");
		expect(c?.status).toBe("withheld");
		expect(c?.reasons.join()).toContain("because cites withheld claim C5");
		expect(res.consistency.advice_on_withheld).toEqual(["C8"]);
	});
});

describe("report-check · more ways to be wrong", () => {
	it("free numbers in claim fields fail the schema", () => {
		const { c } = statusOf(swap("C6", { value: 0.42 } as never), "C6");
		expect(c?.status).toBe("withheld");
		expect(c?.reasons.join()).toMatch(/schema/);
	});
	it("a chain that does not start at an ad viewer, or does not end in an adopter", () => {
		expect(statusOf(swap("C4", { min_ids: [id(2), id(3)] }), "C4").c?.reasons.join()).toContain("did not see the ad");
		expect(statusOf(swap("C4", { min_ids: [id(11), id(12)] }), "C4").c?.reasons.join()).toContain("not an adopter");
	});
	it("a gap that is not among the most common in its segment, or a Min without that gap", () => {
		expect(statusOf(swap("C2", { objection: "complicado", min_ids: [] }), "C2").c?.reasons.join()).toContain("not among");
		expect(statusOf(swap("C2", { min_ids: [id(8)] }), "C2").c?.reasons.join()).toContain(`min ${id(8)} has gap sin_tiempo`);
	});
	it("a level claim must match the noise test", () => {
		expect(statusOf(swap("C6", { relative: "typical" }), "C6").c?.status).toBe("withheld");
		expect(statusOf(swap("C6", { relative: "below" }), "C6").c?.status).toBe("withheld");
	});
	it("an unknown segment and a quote at the wrong line", () => {
		expect(statusOf(swap("C2", { segment: "SEC99" }), "C2").c?.reasons.join()).toContain("unknown segment SEC99");
		expect(statusOf(swap("C5", { quote: { file: "anuncio-A.txt", line: 2, text: "Ahorro garantizado." } }), "C5").c?.reasons.join()).toContain("not verbatim");
	});
	it("an advice whose because claims do not support it", () => {
		const r = good();
		r.claims.push({ id: "C9", type: "advice", change: "pago_efectivo", segments: ["SEC02"], because: ["C2"], say: "Let them pay in cash." } as never);
		expect(checkRun(run, r).claims.find((c) => c.id === "C9")?.reasons.join()).toContain("no claim in because supports pago_efectivo");
	});
	it("malformed input throws; withheld claims do not", () => {
		expect(() => checkRun(run, "{not json")).toThrow(MalformedReading);
		expect(() => checkRun(run, { format: "sector-claims-1", run: "other", claims: [] })).toThrow(MalformedReading);
		expect(() => checkRun(run, { format: "sector-claims-1", run: "mini", claims: [], note: "x" })).toThrow(MalformedReading);
		expect(checkRun(run, { format: "sector-claims-1", run: "mini", claims: [{ nonsense: true }] }).totals.withheld).toBe(1);
	});
});

describe("statistics by script", () => {
	it("bootstrap and permutation are deterministic with their seed", () => {
		const cat = catalogue(run.rows);
		const a = computeStats(run.rows, cat, { seed: 419, bootstrap: 200, permutations: 200 });
		const b = computeStats(run.rows, cat, { seed: 419, bootstrap: 200, permutations: 200 });
		const c = computeStats(run.rows, cat, { seed: 420, bootstrap: 200, permutations: 200 });
		expect(JSON.stringify(a)).toBe(JSON.stringify(b));
		expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
		// Con 2,000 permutaciones el p mínimo (1/2001) sobrevive a Holm sobre los 21 segmentos.
		const full = computeStats(run.rows, cat, { seed: 419, bootstrap: 200, permutations: 2000 });
		const s = full.segments.SEC03?.metrics.adoption;
		expect(s?.ci[0]).toBeLessThanOrEqual(s?.value as number);
		expect(s?.ci[1]).toBeGreaterThanOrEqual(s?.value as number);
		expect(s?.noise_passed).toBe(true);
		expect(a.segments.PLC02?.small).toBe(false);
		expect(a.segments.ONL02?.n).toBe(34);
		expect(rng(1, "x")()).toBe(rng(1, "x")());
	});
	it("Holm correction", () => {
		expect(holm([0.01, 0.04, 0.03])).toEqual([0.03, 0.06, 0.06]);
	});
	it("matches exact.json segment by segment", () => {
		const cat = catalogue(run.rows);
		const st = computeStats(run.rows, cat, { bootstrap: 20, permutations: 20 });
		const ex = run.exact.por.sector?.["Comercio al por menor"];
		expect(st.segments.SEC03?.metrics.adoption?.value).toBeCloseTo(ex?.adopcion as number, 3);
	});
});

describe("report room", () => {
	it("report-without-reading: exact tables only and the sentence", () => {
		const r = room(dir);
		expect(r.reading).toBeNull();
		expect(r.reading_note).toBe("No reading for this run");
		expect(r.tables.length).toBeGreaterThan(5);
		expect(r.not_proven[0]).toContain("synthetic");
	});
	it("with a reading: only verified claims are shown, with the count", () => {
		const bad = swap("C1", { direction: "lower" });
		const d = writeMiniRun(bad).dir;
		const r = room(d);
		expect(r.reading_note).toBe("7 of 8 claims verified");
		expect(r.reading?.claims_shown.map((c) => (c as Claim).id)).not.toContain("C1");
		expect(r.reading?.withheld.map((c) => c.id)).toEqual(["C1"]);
	});
	it("the official Spanish label stays next to the English one", () => {
		const t = room(dir).tables[0] as { rows: { value: string; en: string }[] };
		expect(t.rows.find((x) => x.value === "Comercio al por menor")?.en).toBe("Retail trade");
	});
});

describe("report-check CLI", () => {
	it("exit 0 with withheld claims, non-zero only on malformed input", () => {
		const bad = swap("C1", { direction: "lower" });
		const f = join(dir, "bad.json");
		writeFileSync(f, JSON.stringify(bad));
		const out = execFileSync(process.execPath, ["scripts/report-check.mjs", dir, f], { cwd: APP, encoding: "utf8" });
		expect(out).toContain("7 of 8 claims verified");
		expect(out).toContain("C1    compare  withheld");
		writeFileSync(f, "{");
		const r = spawnSync(process.execPath, ["scripts/report-check.mjs", dir, f], { cwd: APP, encoding: "utf8" });
		expect(r.status).toBe(2);
		expect(r.stderr).toContain("not valid JSON");
		expect(spawnSync(process.execPath, ["scripts/report-check.mjs", join(dir, "nope")], { cwd: APP }).status).toBe(2);
	});
	it("--stats writes stats.json and --write the check next to the reading", () => {
		const d = writeMiniRun(good()).dir;
		execFileSync(process.execPath, ["scripts/report-check.mjs", d, "--stats", "--write"], { cwd: APP, encoding: "utf8" });
		expect(existsSync(join(d, "stats.json"))).toBe(true);
		const check = JSON.parse(readFileSync(join(d, "readings", "sector-check.json"), "utf8"));
		expect(check.totals.verified).toBe(8);
	});
});

describe("checkReading needs the catalogue it was given", () => {
	it("a Min in two segments of the same claim is fine; the cell must be rare", () => {
		const cat = catalogue(run.rows);
		const stats = computeStats(run.rows, cat, { bootstrap: 20, permutations: 20 });
		const input = { id: "mini", seed: 419, rows: run.rows, events: run.events, exact: run.exact, proposal: run.proposal, project: run.project, cat, stats };
		// SEC03 × PLC02 (comercio y rural) tiene 10 Mins: celda rara válida.
		const cell = cat.byId.get("SEC03")?.rows.filter((i) => cat.byId.get("PLC02")?.rows.includes(i)) ?? [];
		expect(cell.length).toBe(10);
		const pick = cell.map((i) => run.rows[i]).find((r) => r?.gap === "promesa_exagerada")?.min_id as string;
		const ok = { format: "sector-claims-1", run: "mini", claims: [{ id: "C1", type: "rare", segments: ["SEC03", "PLC02"], objection: "promesa_exagerada", min_ids: [pick], say: "Rural shop workers fear the guarantee." }] };
		expect(checkReading(input, ok).claims[0]?.status).toBe("verified");
		const wide = { ...ok, claims: [{ ...ok.claims[0], segments: ["POS01", "PLC01"] }] };
		expect(checkReading(input, wide).claims[0]?.reasons.join()).toContain("a rare cell has");
	});
});