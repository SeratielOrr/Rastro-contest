import { test, expect } from "vitest";
import { runWorld } from "../../src/engine/rounds.ts";
import { cloneWorlds, makeWorld } from "../../src/world/index.ts";
import { scenario } from "../../src/runs/compare.ts";
import { summarize } from "../../src/metrics/funnel.ts";

test("el resumen conserva las reexposiciones evaluadas en la memoria de cada clon", () => {
	const spec = scenario();
	for (const seed of spec.seeds) {
		const clones = cloneWorlds(makeWorld(spec, seed));
		for (const clone of Object.values(clones)) {
			const { events } = runWorld(clone, { ...spec, run: "prueba" });
			const result = summarize(events, spec.population);
			const exposed = new Set(
				events.filter((e) => e.action === "expose").map((e) => e.person),
			);
			const finalStances = clone.people
				.filter((p) => exposed.has(p.id))
				.map((p) => p.memory.stance);
			expect(result.positive_final).toBe(
				finalStances.filter((v) => v >= 0.25).length,
			);
			expect(result.negative_final).toBe(
				finalStances.filter((v) => v <= -0.25).length,
			);
			expect(result.neutral_final).toBe(
				finalStances.filter((v) => Math.abs(v) < 0.25).length,
			);
		}
	}
}, 30000);
