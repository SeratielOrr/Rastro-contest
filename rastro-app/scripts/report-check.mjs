// T08 · report:check. Verifica una lectura por sector contra su corrida. Sin red.
//   node scripts/report-check.mjs <run-dir> [<reading.json>] [--write] [--json] [--proposal p.json] [--project dir]
//   node scripts/report-check.mjs <run-dir> --stats         escribe <run>/stats.json (bootstrap y permutación, con semilla)
// Salida: por afirmación verified | withheld con el motivo, totales y la consistencia por pares.
// Código de salida distinto de 0 solo con entrada malformada (corrida o lectura ilegible); nunca por afirmaciones retenidas.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { MalformedReading } from "../src/report/check.ts";
import { loadRun } from "../src/report/load.ts";
import { CHECK, checkRun, READING, STATS } from "../src/report/room.ts";
import { catalogue } from "../src/report/segments.ts";
import { computeStats } from "../src/report/stats.ts";

const usage = "node scripts/report-check.mjs <run-dir> [<reading.json>] [--write] [--json] [--stats] [--proposal p.json] [--project dir]";
const json = (o) => `${JSON.stringify(o, null, 1)}\n`;

export function main(args) {
	const { values, positionals } = parseArgs({
		args,
		allowPositionals: true,
		options: { write: { type: "boolean" }, json: { type: "boolean" }, stats: { type: "boolean" }, proposal: { type: "string" }, project: { type: "string" }, help: { type: "boolean" } },
	});
	if (values.help) return console.log(usage);
	const [runDir, readingArg] = positionals;
	if (!runDir || positionals.length > 2) throw new MalformedReading(usage);
	const run = loadRun(resolve(runDir), { proposal: values.proposal, project: values.project });
	if (values.stats) {
		const t = performance.now();
		const stats = computeStats(run.rows, catalogue(run.rows), { seed: run.manifest.seed ?? 419 });
		writeFileSync(join(run.dir, STATS), json(stats));
		console.log(`stats.json: ${Object.keys(stats.segments).length} segments, seed ${stats.seed}, ${stats.bootstrap} bootstrap, ${stats.permutations} permutations, ${Math.round(performance.now() - t)} ms`);
		if (!readingArg && !existsSync(join(run.dir, READING))) return;
	}
	const file = resolve(readingArg ?? join(run.dir, READING));
	if (!existsSync(file)) throw new MalformedReading(`No reading at ${file}`);
	const res = checkRun(run, readFileSync(file, "utf8"));
	if (values.write) {
		mkdirSync(dirname(join(run.dir, CHECK)), { recursive: true });
		writeFileSync(join(run.dir, CHECK), json(res));
	}
	if (values.json) return process.stdout.write(json(res));
	for (const c of res.claims) console.log(`${c.id.padEnd(5)} ${c.type.padEnd(8)} ${c.status}${c.reasons.length ? ` · ${c.reasons.join("; ")}` : ""}`);
	const t = res.totals;
	console.log(`\n${t.verified} of ${t.claims} claims verified${t.rate === null ? "" : ` (rate ${t.rate})`}, ${t.withheld} withheld`);
	console.log(`by type: ${Object.entries(t.by_type).map(([k, v]) => `${k} ${v.verified}/${v.claims}`).join(", ")}`);
	const c = res.consistency;
	console.log(`pairwise consistency: ${c.compare_conflicts.length} compare conflicts (${c.shown_conflicts} among shown claims), ${c.advice_on_withheld.length} advice citing withheld claims`);
}

if (import.meta.main) {
	try {
		main(process.argv.slice(2));
	} catch (e) {
		console.error(`report-check: ${e?.message ?? e}`);
		process.exitCode = 2;
	}
}