import { test, expect } from "vitest";
import {
	asRow,
	compare,
	runPair,
	scenario,
	verifyLog,
} from "../../src/runs/compare.ts";
import { saveRun } from "../../src/runs/store.ts";
import { runWorld } from "../../src/engine/rounds.ts";
import { cloneWorlds } from "../../src/world/index.ts";

test("el validador exige hilos, padres y cambios de postura legítimos", () => {
	const pair = runPair(scenario(), 419);
	const verify = (id: string, patch: object) =>
		verifyLog(
			{
				...pair.A,
				events: pair.A.events.map((e) =>
					e.id === id ? { ...e, ...patch } : e,
				),
			},
			"A",
			pair.world,
			pair.run,
			4,
		);
	expect(() =>
		verify("a9", { action: "shift", stage: null, stance: 0 }),
	).toThrow(/cruce/);
	expect(() => verify("a9", { stage: "cta" })).toThrow(/salida/);
	expect(() => verify("a16", { parent: "a1" })).toThrow(/Padre/);
	expect(() => verify("a8", { thread: "desconocido" })).toThrow(/Hilo/);
});

for (const stop of ["budget", "cancelled"] as const) {
	test(`excluye una rama interrumpida por ${stop}`, () => {
		const spec = scenario();
		const pair = runPair(spec, 419);
		const log = runWorld(cloneWorlds(pair.world).A, {
			...spec,
			run: pair.run,
			shouldStop: (r) => (r === 2 ? stop : undefined),
		});
		const A = verifyLog(log, "A", pair.world, pair.run, spec.rounds);
		const partial = { ...pair, A };
		expect(
			compare([asRow(partial)]).every(
				(m) => m.excluded === 1 && m.median_pp === null,
			),
		).toBe(true);
		expect(() => saveRun(partial)).toThrow(/incompleto/);
	});
}

test("CRLF y LF se comportan igual cuando comparten una huella", () => {
	const base = scenario();
	const simulate = (line: string) =>
		runPair({ ...base, headlines: { A: `a${line.repeat(50)}b`, B: "b" } }, 419);
	const a = simulate("\r\n"),
		b = simulate("\n");
	expect(a.run).toBe(b.run);
	expect(a.A.digest).toBe(b.A.digest);
	expect(a.A.metrics.attended_first).toBe(b.A.metrics.attended_first);
});
