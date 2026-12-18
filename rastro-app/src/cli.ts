import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
	asRow,
	compare,
	runPair,
	scenario,
	type Pair,
} from "./runs/compare.ts";
import { saveRun, replayRun, latestRun } from "./runs/store.ts";
import { publication, type Observation } from "./metrics/funnel.ts";

function printRun(pair: Pair) {
	console.log(
		"Rastro · " +
			pair.run +
			" · local · semilla " +
			pair.seed +
			" · sin consumo externo",
	);
	console.log(
		pair.world.people.length +
			" personas · " +
			pair.world.direct.length +
			" directas · " +
			pair.world.edges.length +
			" conexiones",
	);
	console.table(
		(["A", "B"] as const).map((arm) => {
			const { metrics: m, events, threads } = pair[arm];
			return {
				variante: arm,
				eventos: events.length,
				hilos: threads.length,
				impresiones: m.impressions,
				alcance: m.unique_exposed,
				atención: m.attended_first,
				silencio: m.never_public,
				vía_social: m.first_social,
				cruces: m.cross_first,
				valor_inicial: m.initial_value_reads,
				intención_inicial: m.direct_intents,
			};
		}),
	);
	for (const arm of ["A", "B"] as const) {
		console.log(`${arm} · ${pair.spec.headlines[arm]}`);
		const key = pair[arm].threads.reduce<string[]>(
			(list, h) => (h.posts.length > list.length ? [...h.posts] : list),
			[],
		);
		const index = new Map(pair[arm].events.map((e) => [e.id, e]));
		if (!key.length) console.log("Sin publicaciones en esta variante");
		for (const id of key.slice(0, 4)) {
			const e = index.get(id);
			if (e)
				console.log(
					"  R" +
						e.round +
						" · " +
						e.community +
						" · " +
						e.person +
						" · " +
						e.id +
						" · " +
						e.text,
				);
		}
		if (key.length > 4)
			console.log(`  … ${key.length - 4} mensajes más en el archivo.`);
	}
	console.log(
		"Conducta sintética, mensajes de plantilla. Sin ganador ni estimación de ventas.",
	);
}
function trace(pair: Pair, arm: "A" | "B", person: string) {
	if (!pair.world.people.some((p) => p.id === person))
		throw new Error("Persona inexistente");
	const index = new Map<string, Observation>(
		pair[arm].events.map((e) => [e.id, e]),
	);
	const profile = pair.world.people.find((p) => p.id === person);
	const actions = pair[arm].events
		.filter((e) => e.person === person)
		.map((e) => {
			const cause = e.parent ? index.get(e.parent) : undefined;
			return {
				...e,
				heard:
					e.action === "expose" && cause && publication.has(cause.action)
						? { source: cause.person, event: cause.id, message: cause.text }
						: null,
			};
		});
	console.log(
		JSON.stringify({ run: pair.run, arm, profile, actions }, null, 2),
	);
}
function main() {
	const {
		values: v,
		positionals: [command, folder, ...extra],
	} = parseArgs({
		allowPositionals: true,
		options: {
			seed: { type: "string" },
			a: { type: "string" },
			b: { type: "string" },
			"sin-puentes": { type: "boolean" },
			persona: { type: "string" },
			mundo: { type: "string" },
			config: { type: "string" },
		},
	});
	if (extra.length) throw new Error("Demasiados argumentos");
	if (command === "replay" || command === "trace") {
		if (
			Object.keys(v).some(
				(k) => command !== "trace" || !["persona", "mundo"].includes(k),
			)
		)
			throw new Error("La reproducción usa la configuración guardada");
		const pair = replayRun(folder ?? latestRun());
		if (command === "trace") {
			const arm = v.mundo ?? "A";
			if (arm !== "A" && arm !== "B") throw new Error("Mundo A o B requerido");
			trace(pair, arm, v.persona ?? pair.world.direct[0] ?? "p001");
		} else {
			console.log("Reproducción verificada. Todos los archivos coinciden.");
			printRun(pair);
		}
		return;
	}
	if (
		folder ||
		v.persona ||
		v.mundo ||
		!["demo", "compare", "aa"].includes(command ?? "")
	)
		throw new Error("Usa npm run demo, comparar, aa, replay o rastro");
	const spec = scenario(
		v.config ? JSON.parse(readFileSync(v.config, "utf8")) : undefined,
	);
	if (v.a !== undefined) spec.headlines.A = v.a;
	if (v.b !== undefined) spec.headlines.B = v.b;
	if (command === "aa") spec.headlines.B = spec.headlines.A;
	scenario(spec);
	const seed = v.seed === undefined ? spec.seeds[0] : Number(v.seed);
	if (
		seed === undefined ||
		(v.seed !== undefined && !/^\d+$/.test(v.seed)) ||
		!Number.isSafeInteger(seed)
	)
		throw new Error("Semilla inválida");
	const bridges = !v["sin-puentes"];
	if (command === "compare") {
		if (v.seed !== undefined)
			throw new Error(
				"La comparación recorre todas las semillas del experimento",
			);
		const rows = spec.seeds.map((s) => asRow(runPair(spec, s, bridges)));
		const table = compare(rows);
		for (const result of table) {
			console.log(`${result.metric} · B menos A en puntos porcentuales`);
			console.table(result.rows);
			console.log({
				mediana: result.median_pp,
				min: result.min_pp,
				max: result.max_pp,
				positivos: result.positive,
				excluidos: result.excluded,
			});
		}
		console.log(
			"Sin etiquetas exhaustivas de fidelidad. No se elige un ganador.",
		);
		return;
	}
	const pair = runPair(spec, seed, bridges);
	if (command === "aa") {
		console.log(
			"A/A verificado · mismos eventos normalizados y métricas · " +
				pair.A.digest,
		);
		return;
	}
	const saved = saveRun(pair);
	printRun(pair);
	console.log(`Archivos locales en ${saved}`);
}
try {
	main();
} catch (error) {
	console.error(
		`Rastro · ${error instanceof Error ? error.message : "Error inesperado"}`,
	);
	process.exitCode = 1;
}
