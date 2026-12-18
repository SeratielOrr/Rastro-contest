// T08 · Modelo de la sala /report: tablas exactas (exact.json), intervalos y prueba de ruido (stats.json), lectura
// verificada (readings/sector-check.json). Ningún número sale de la lectura: solo ids que el script resuelve.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type CheckResult, checkReading, MalformedReading } from "./check.ts";
import { loadRun, type RunData } from "./load.ts";
import { catalogue, DIMS, exactCell, METRICS } from "./segments.ts";
import { computeStats, SMALL_N, type Stats } from "./stats.ts";

export const LABELS = JSON.parse(readFileSync(new URL("./labels.json", import.meta.url), "utf8"));
export const READING = "readings/sector-read.json";
export const CHECK = "readings/sector-check.json";
export const STATS = "stats.json";
export const RECEIPT = "receipts/sector-read.json";

const readJSON = (p: string) => JSON.parse(readFileSync(p, "utf8"));

export function statsFor(run: RunData, cat = catalogue(run.rows)): Stats {
	const file = join(run.dir, STATS);
	if (existsSync(file)) {
		const s = readJSON(file) as Stats;
		if (s.rows === run.rows.length && Object.keys(s.segments).length === cat.segments.length) return s;
	}
	return computeStats(run.rows, cat, { seed: run.manifest.seed ?? 419 });
}

export function checkRun(run: RunData, raw: string | unknown, stats?: Stats): CheckResult {
	const cat = catalogue(run.rows);
	return checkReading({ id: run.id, seed: run.manifest.seed ?? 419, rows: run.rows, events: run.events, exact: run.exact, proposal: run.proposal, project: run.project, cat, stats: stats ?? statsFor(run, cat) }, raw);
}

export interface Room {
	format: string;
	run: { id: string; title: string; size: number; mode: string; seed: number | null; rules: string | null };
	proposal: RunData["proposal"];
	project_source: string;
	health: Record<string, { status: string; detail?: string }>;
	reading: null | {
		verified: number;
		claims: number;
		rate: number | null;
		tokens_in: number | null;
		model: string | null;
		receipt: string | null;
		claims_shown: unknown[];
		withheld: { id: string; type: string; reasons: string[] }[];
		consistency: CheckResult["consistency"];
	};
	reading_note: string;
	total: Record<string, unknown>;
	tables: unknown[];
	stats_method: string;
	labels: unknown;
	not_proven: string[];
}

export const NOT_PROVEN = [
	"The Mins are synthetic people. Nothing here is validated against real people.",
	"Agreement is measured against another model, not against what people did.",
	"Network closeness and who sees the ad are assumptions of the simulation.",
	"The gate that admits the rules was measured on Bolsillo only.",
	"One seed: a second world with another seed has not been compared yet.",
	"The reading is a model's interpretation. Only claims that pass the script are shown, and the numbers next to them come from the exact tables.",
];

export function room(runDir: string, opts: { reading?: string } = {}): Room {
	const run = loadRun(runDir);
	const cat = catalogue(run.rows);
	const stats = statsFor(run, cat);
	const m = run.manifest as Record<string, unknown> & { rules?: { version?: string }; health_checks?: Record<string, { status: string; detail?: string }> };
	const readingFile = opts.reading ?? join(run.dir, READING);
	let reading: Room["reading"] = null;
	let note = "No reading for this run";
	if (existsSync(readingFile)) {
		try {
			const res = checkRun(run, readFileSync(readingFile, "utf8"), stats);
			const receiptFile = join(run.dir, RECEIPT);
			const receipt = existsSync(receiptFile) ? readJSON(receiptFile) : null;
			reading = {
				verified: res.totals.verified,
				claims: res.totals.claims,
				rate: res.totals.rate,
				tokens_in: receipt?.usage?.input_tokens ?? receipt?.usage?.prompt_tokens ?? null,
				model: receipt?.model ?? null,
				receipt: receipt ? RECEIPT : null,
				claims_shown: res.claims.filter((c) => c.status === "verified").map((c) => ({ ...(c.claim as object), evidence: c.evidence })),
				withheld: res.claims.filter((c) => c.status === "withheld").map((c) => ({ id: c.id, type: c.type, reasons: c.reasons })),
				consistency: res.consistency,
			};
			note = `${res.totals.verified} of ${res.totals.claims} claims verified`;
		} catch (e) {
			if (!(e instanceof MalformedReading)) throw e;
			note = `The reading for this run is malformed and is not shown: ${e.message}`;
		}
	}
	const tables = DIMS.filter((d) => cat.byDim.has(d.key)).map((d) => ({
		dim: d.key,
		label: d.label,
		official: d.official ?? null,
		rows: (cat.byDim.get(d.key) ?? [])
			.slice()
			.sort((a, b) => b.n - a.n)
			.map((s) => {
				const cell = exactCell(run.exact, s);
				const st = stats.segments[s.id];
				return {
					id: s.id,
					value: s.value,
					en: LABELS[d.key]?.[s.value] ?? null,
					n: s.n,
					small: s.n < SMALL_N,
					metrics: Object.fromEntries(
						METRICS.map((mt) => {
							const x = st?.metrics[mt.key];
							return [mt.key, { value: typeof cell?.[mt.exact] === "number" ? cell[mt.exact] : (x?.value ?? null), ci: x?.ci ?? null, diff: x?.diff ?? null, noise_passed: x?.noise_passed ?? false, p_holm: x?.p_holm ?? null }];
						}),
					),
					main_gap: cell?.hueco_principal ?? null,
					main_change: cell?.cambio_principal ?? null,
				};
			}),
	}));
	return {
		format: "report-room-1",
		run: { id: run.id, title: String(m.title ?? run.id), size: run.rows.length, mode: String(m.mode ?? "unknown"), seed: (m.seed as number) ?? null, rules: m.rules?.version ?? null },
		proposal: run.proposal,
		project_source: run.projectSource,
		health: Object.fromEntries(Object.entries(m.health_checks ?? {}).map(([k, v]) => [k, { status: v.status, detail: v.detail }])),
		reading,
		reading_note: note,
		total: { n: run.exact.total.n, ...Object.fromEntries(METRICS.map((mt) => [mt.key, run.exact.total[mt.exact] ?? null])), main_gap: run.exact.total.hueco_principal, main_change: run.exact.total.cambio_principal },
		tables,
		stats_method: stats.method,
		labels: { metrics: Object.fromEntries(METRICS.map((mt) => [mt.key, mt.label])), gap: LABELS.gap, change: LABELS.change, layer: LABELS.layer },
		not_proven: NOT_PROVEN,
	};
}

export function listRooms(runsDir: string) {
	if (!existsSync(runsDir)) return [];
	return readdirSync(runsDir)
		.filter((n) => /^[a-z0-9][a-z0-9.-]{0,63}$/.test(n) && existsSync(join(runsDir, n, "bundle.json")))
		.sort();
}