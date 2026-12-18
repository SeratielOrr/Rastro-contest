import { performance } from "node:perf_hooks";
import {
	asRow,
	compare,
	runPair,
	scenario,
	type Pair,
} from "./runs/compare.ts";
import { RULES_VERSION } from "./world/index.ts";

const spec = scenario();
const count = process.argv[2];
if (count !== undefined) {
	const n = Number(count);
	if (![300, 1000, 10000].includes(n))
		throw new Error("Perfil de prueba desconocido");
	const size = Math.floor(n / 3);
	const large = {
		...spec,
		population: n,
		exposed: Math.round(n * 0.6),
		communities: spec.communities.map((c, i) => ({
			...c,
			count: i === 2 ? n - 2 * size : size,
		})),
	};
	const start = performance.now();
	const pair = runPair(large, 419);
	const duration = performance.now() - start;
	console.log(
		JSON.stringify(
			{
				population: n,
				seed: 419,
				initial: pair.world.direct.length,
				edges: pair.world.edges.length,
				A: {
					events: pair.A.events.length,
					reach: pair.A.metrics.unique_exposed,
				},
				B: {
					events: pair.B.events.length,
					reach: pair.B.metrics.unique_exposed,
				},
				wall_ms: Math.round(duration),
				peak_process_rss_kib: process.resourceUsage().maxRSS,
				measure:
					"Una pareja A/B en memoria, con validación. Sin arranque de Node, disco, grafo, UI ni inferencia. Muestra única, no un percentil.",
			},
			null,
			2,
		),
	);
} else {
	const arm = (log: Pair["A"]) => ({
		events: log.events.length,
		threads: log.threads.length,
		stop: log.stopReason,
		hash: log.digest,
		metrics: log.metrics,
		depth: log.diffusion.maxDepth,
		delivery_count: log.diffusion.socialImpressions,
		voice_slots: log.voices.reduce((s, r) => s + r.selected.length, 0),
	});
	const pairs = spec.seeds.map((seed) => {
		const pair = runPair(spec, seed);
		const aa = runPair(
			{ ...spec, headlines: { A: spec.headlines.A, B: spec.headlines.A } },
			seed,
		);
		const swap = runPair(
			{ ...spec, headlines: { A: spec.headlines.B, B: spec.headlines.A } },
			seed,
		);
		const isolated = runPair(spec, seed, false);
		const same = aa.A.digest === aa.B.digest && aa.A.digest === pair.A.digest;
		const inverted =
			swap.A.digest === pair.B.digest && swap.B.digest === pair.A.digest;
		const noCross = [isolated.A, isolated.B].every((log) =>
			log.diffusion.trees.every((t) => t.crossRecipients === 0),
		);
		if (!same || !inverted || !noCross)
			throw new Error(`Fallo de control en ${seed}`);
		return {
			row: asRow(pair),
			example: {
				run: pair.run,
				seed,
				world: pair.world.hash,
				aa: same,
				swap: inverted,
				no_bridges_no_crossings: noCross,
				A: arm(pair.A),
				B: arm(pair.B),
			},
		};
	});
	console.log(
		JSON.stringify(
			{
				case: spec.id,
				version: RULES_VERSION,
				population: spec.population,
				initial: spec.exposed,
				mode: "local",
				network_calls: 0,
				runs: pairs.map((p) => p.example),
				comparisons: compare(pairs.map((p) => p.row)),
				limit:
					"La fidelidad semántica carece de etiquetas exhaustivas. No se determina ganador.",
			},
			null,
			2,
		),
	);
}
