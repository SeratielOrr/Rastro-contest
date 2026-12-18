import { expect, test } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
	runPair,
	asRow,
	compare,
	scenario,
	verifyLog,
} from "../../src/runs/compare.ts";
import { saveRun, replayRun, latestRun } from "../../src/runs/store.ts";

test("A/A conserva las decisiones, hilos y métricas", () => {
	const spec = scenario();
	spec.headlines.B = spec.headlines.A;
	const pair = runPair(spec, 419);
	expect(pair.A.digest).toBe(pair.B.digest);
	expect(pair.A.metrics).toEqual(pair.B.metrics);
	expect(compare([asRow(pair)]).every((m) => m.median_pp === 0)).toBe(true);
});
test("invertir las etiquetas de los titulares intercambia los resultados", () => {
	const spec = scenario();
	const normal = runPair(spec, 419);
	const inverted = runPair(
		{ ...spec, headlines: { A: spec.headlines.B, B: spec.headlines.A } },
		419,
	);
	expect(inverted.world.hash).toEqual(normal.world.hash);
	expect(inverted.A.digest).toEqual(normal.B.digest);
	expect(inverted.B.digest).toEqual(normal.A.digest);
	expect(inverted.A.metrics).toEqual(normal.B.metrics);
	const summary = compare([
		asRow(normal),
		{ seed: 911, A: inverted.A.metrics },
	]);
	const opposite = compare([asRow(inverted)]);
	for (const [i, v] of summary.entries()) {
		expect(v.excluded).toBe(1);
		expect((v.median_pp ?? NaN) + (opposite[i]?.median_pp ?? NaN)).toBe(0);
	}
});
test("las cinco semillas se evalúan por pareja, incluida una descartada", () => {
	const s = scenario();
	const rows = s.seeds.map((seed) => asRow(runPair(s, seed)));
	expect(rows).toHaveLength(5);
	expect(compare(rows).every((r) => r.excluded === 0)).toBe(true);
	const invalid = rows.map((row) =>
		row.seed === 911 ? { ...row, excluded: "interrumpida" } : row,
	);
	expect(compare(invalid).every((r) => r.excluded === 1)).toBe(true);
	expect(() => compare([...rows, ...rows])).toThrow(/repetida/);
}, 30000);
test("sin puentes no hay entregas entre comunidades, incluidos contactos repetidos", () => {
	const pair = runPair(scenario(), 911, false);
	for (const result of [pair.A, pair.B]) {
		const ids = new Map(result.events.map((e) => [e.id, e]));
		const via = result.events.filter(
			(e) => e.reason === "social" && e.action === "expose",
		);
		expect(via.length).toBeGreaterThan(0);
		expect(
			via.every((e) => ids.get(e.parent ?? "")?.community === e.community),
		).toBe(true);
		expect(result.metrics.cross_first).toBe(0);
	}
});
test("una inscripción inconsistente bloquea el cierre de la pareja", () => {
	const pair = runPair(scenario(), 419);
	expect(() => verifyLog(pair.A, "B", pair.world, pair.run, 4)).toThrow(
		/mundo/,
	);
	expect(() =>
		verifyLog({ ...pair.A, threads: [] }, "A", pair.world, pair.run, 4),
	).toThrow(/Hilo/);
});
test("la CLI no permite convertir una corrida local en una llamada con coste", () => {
	const s = scenario();
	s.limits.max_calls = 1;
	expect(() => scenario(s)).toThrow();
	expect(() => scenario({ ...scenario(), mode: "live" })).toThrow();
});
test("la reproducción detecta una ronda alterada y una identidad de mundo ajena", () => {
	const dir = mkdtempSync(join(tmpdir(), "rastro-test-"));
	try {
		const pair = runPair(scenario(), 419);
		const path = saveRun(pair, dir);
		expect(latestRun(dir)).toBe(path);
		expect(replayRun(path).B.digest).toBe(pair.B.digest);
		const manifest = join(path, "manifest.json");
		const original = readFileSync(manifest, "utf8");
		writeFileSync(
			manifest,
			JSON.stringify({ ...JSON.parse(original), run: "otra" }),
		);
		expect(() => replayRun(path)).toThrow(/manifiesto/);
		writeFileSync(manifest, original);
		writeFileSync(join(path, "B/r01.json"), "[]");
		expect(() => replayRun(path)).toThrow(/Huella/);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}, 30000);
