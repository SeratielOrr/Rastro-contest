import { createHash, randomUUID } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	renameSync,
	writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { exportGraph } from "../graph/writer/export.ts";
import { RULES_VERSION } from "../world/index.ts";
import {
	asRow,
	compare,
	incomplete,
	runPair,
	scenario,
	type Pair,
} from "./compare.ts";

const checksum = (value: string) =>
	createHash("sha256").update(value).digest("hex");
const encode = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;
export function results(pair: Pair) {
	return {
		run: pair.run,
		seed: pair.seed,
		bridges: pair.bridges,
		world: pair.world.hash,
		A: pair.A.metrics,
		B: pair.B.metrics,
		contrast: compare([asRow(pair)]),
		evidence:
			"Simulación local. Texto de plantilla. Sin clasificación exhaustiva de fidelidad ni ganador.",
		calls: 0,
		usd: 0,
	};
}
function files(pair: Pair) {
	const content = new Map<string, string>();
	content.set("experiment.json", encode(pair.spec));
	content.set("world.json", encode(pair.world));
	for (const arm of ["A", "B"] as const) {
		const { events, ...details } = pair[arm];
		content.set(`${arm}/index.json`, encode(details));
		for (let turn = 1; turn <= pair.spec.rounds; turn++) {
			content.set(
				`${arm}/r${String(turn).padStart(2, "0")}.json`,
				encode(events.filter((e) => e.round === turn)),
			);
		}
	}
	content.set("metrics.json", encode(results(pair)));
	content.set("graph.jsonl", exportGraph(pair));
	return content;
}
function manifest(pair: Pair, data: Map<string, string>) {
	return {
		version: 1,
		rules: RULES_VERSION,
		run: pair.run,
		seed: pair.seed,
		bridges: pair.bridges,
		state: "complete-local",
		population: pair.world.people.length,
		hashes: Object.fromEntries(
			[...data].map(([file, txt]) => [file, checksum(txt)]),
		),
	};
}
export function saveRun(pair: Pair, root = ".runs") {
	const reason = incomplete(pair);
	if (reason) throw new Error(reason);
	const data = files(pair);
	const folder = resolve(root);
	mkdirSync(folder, { recursive: true });
	const nonce = randomUUID();
	const temp = join(folder, `.partial-${nonce}`);
	const name = `${pair.run}-${nonce}`;
	mkdirSync(temp);
	for (const arm of ["A", "B"]) mkdirSync(join(temp, arm));
	for (const [file, txt] of data)
		writeFileSync(join(temp, file), txt, { flag: "wx" });
	writeFileSync(join(temp, "manifest.json"), encode(manifest(pair, data)), {
		flag: "wx",
	});
	const final = join(folder, name);
	renameSync(temp, final);
	const latest = join(folder, `.latest-${nonce}`);
	writeFileSync(latest, `${name}\n`, { flag: "wx" });
	renameSync(latest, join(folder, "latest.txt"));
	return final;
}
export function latestRun(root = ".runs") {
	const marker = join(root, "latest.txt");
	if (!existsSync(marker))
		throw new Error("Antes de reproducir, ejecuta npm run demo");
	const name = readFileSync(marker, "utf8").trim();
	if (!/^n\d+-[a-f0-9]{16}-[a-f0-9-]{36}$/.test(name))
		throw new Error("Referencia a ejecución inválida");
	return resolve(root, name);
}

// El manifiesto es local y no está firmado. Nunca se siguen rutas leídas de él.
export function replayRun(folder = latestRun()) {
	const read = (file: string) => readFileSync(join(folder, file), "utf8");
	const record = JSON.parse(read("manifest.json"));
	if (
		record.version !== 1 ||
		record.rules !== RULES_VERSION ||
		record.state !== "complete-local" ||
		typeof record.bridges !== "boolean" ||
		!Number.isInteger(record.seed)
	)
		throw new Error("Manifiesto incompatible");
	const raw = read("experiment.json");
	if (checksum(raw) !== record.hashes["experiment.json"])
		throw new Error("Huella no válida en experiment.json");
	const spec = scenario(JSON.parse(raw));
	const pair = runPair(spec, record.seed, record.bridges);
	const expected = files(pair);
	for (const [file, expectedText] of expected) {
		const saved = read(file);
		if (checksum(saved) !== record.hashes[file])
			throw new Error(`Huella no válida en ${file}`);
		if (saved !== expectedText)
			throw new Error(`La reproducción difiere en ${file}`);
	}
	if (!isDeepStrictEqual(record, manifest(pair, expected)))
		throw new Error("El manifiesto no coincide con la reproducción");
	for (const arm of ["A", "B"]) {
		if (readdirSync(join(folder, arm)).length !== spec.rounds + 1)
			throw new Error(`Bloques inesperados en ${arm}`);
	}
	return pair;
}
