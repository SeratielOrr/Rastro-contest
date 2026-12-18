import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { campaignPlan } from "../src/campaign/standard.ts";
import { runCampaign } from "../src/campaign/run.ts";
import { eventHash, fingerprint } from "../src/runs/compare.ts";
import { campaignSummary } from "../web/campaign-report.js";

const sides = ["A", "B"];
const seeds = [419, 911, 2027, 4507, 8123];
const fields = [
	"reach",
	"attention",
	"engagement",
	"support",
	"criticism",
	"silent",
	"intent",
	"affordable",
	"changed",
];
const project = (keys, fn) =>
	Object.fromEntries(keys.map((key) => [key, fn(key)]));
const rounded = (x) => Number(x.toFixed(6));
const percentages = (counts, n) =>
	project(fields, (k) => rounded((100 * counts[k]) / n));
const original = JSON.parse(
	readFileSync(
		new URL("../spec/campaign/example.json", import.meta.url),
		"utf8",
	),
);
function freezeBase() {
	const resolved = campaignPlan({
		...original,
		population: 1000,
		seed: seeds[0],
	}).campaign;
	const base = campaignPlan({
		...resolved,
		mode: "manual",
		scoring: "manual",
		signalMode: "manual",
		delivery: "coverage",
		coverage: 60,
	}).campaign;
	// A coverage quota replaces the equivalent fixed campaign budget. All
	// subsequent cases can now vary delivery without changing the price.
	assert.deepEqual(base.segments, resolved.segments);
	for (const k of ["weights", "signals", "topics", "headlines", "ageFocus"])
		assert.deepEqual(base[k], resolved[k]);
	return base;
}

// Predeclared probes. All three segment rows change together for a profile
// assumption. The original A/B headlines stay fixed across probes.
const probes = [
	["baseline", null, null],
	["free", "priceMXN", 0],
	["higherPrice", "priceMXN", 1490],
	["outsideAgeFocus", "ageFocus", [80, 90]],
	["lowerIncome", "segments.income", 2500],
	["lowerFit", "segments.fit", 20],
	["lowerClarity", "signals.clarity", 20],
	["higherProof", "signals.proof", 100],
	["higherPressure", "signals.pressure", 100],
	["lowerOpenness", "segments.openness", 0],
	[
		"unmatchedInterests",
		"segments.interests",
		["cerámica", "astronomía", "jardinería", "voleibol"],
	],
	["oneDay", "days", 1],
	["lowerCoverage", "coverage", 20],
	["noBridges", "bridges", false],
	[
		"scoreOnly",
		"weights",
		{ reach: 0, attention: 0, engagement: 0, intent: 100 },
	],
	["dateOnly", "start", "2027-01-11"],
];
function configure(base, seed, field, value) {
	const input = structuredClone({ ...base, seed });
	if (field) {
		const [scope, key] = field.split(".");
		if (key)
			for (const target of Object.values(input[scope])) target[key] = value;
		else input[scope] = value;
	}
	const actual = campaignPlan(input).campaign;
	// The direct quota in each segment is derived from coverage.
	if (field === "coverage")
		for (const [i, s] of input.segments.entries())
			s.direct = actual.segments[i].direct;
	assert.deepEqual(
		actual,
		input,
		"A second assumption changed during normalization",
	);
	assert.equal(
		fingerprint(actual) === fingerprint({ ...base, seed }),
		!field,
		"Empty intervention",
	);
	return actual;
}

function signatures(events) {
	const decisions = new Map(),
		direct = new Map();
	for (const e of events) {
		if (e.action === "expose") {
			if (e.reason === "direct")
				direct.set(e.person, { day: e.round, path: [] });
			continue;
		}
		if (e.reason === "joint_signal") continue;
		// Only actions and funnel stages count. A changed ID, date or text
		// with the same ordered behavior does not mark someone as changed.
		const step = `${e.action}/${e.stage ?? "-"}`;
		decisions.set(e.person, `${decisions.get(e.person) ?? ""}|${step}`);
		const first = direct.get(e.person);
		if (
			first?.day === e.round &&
			["read", "ignore", "observe", "leave"].includes(e.action) &&
			e.stage !== "cta"
		) {
			// The pass to price is decided before the price is revealed.
			first.path.push(step);
		}
	}
	return { decisions, direct };
}

function simulate(config, id, reference) {
	const run = runCampaign(config);
	const model = campaignSummary(run);
	const affordable = run.people.filter(
		(p) => p.min.availableMXN >= config.priceMXN,
	).length;
	if (id === "outsideAgeFocus")
		assert.ok(run.people.every((p) => !p.min.inFocus));
	if (id === "baseline") assert.ok(run.people.every((p) => p.min.inFocus));
	if (id === "unmatchedInterests")
		assert.ok(run.people.every((p) => p.min.interestFit === 0));
	const paths = {};
	const arms = project(sides, (arm) => {
		const { events, metrics } = run[arm];
		const series = model.all[arm].at(-1);
		const path = signatures(events);
		paths[arm] = path;
		const previous = reference?.paths[arm] ?? path;
		const changed = run.people.filter(
			({ id }) => path.decisions.get(id) !== previous.decisions.get(id),
		).length;
		assert.equal(series.reach, metrics.unique_exposed);
		assert.equal(series.attention, metrics.read_headline);
		assert.equal(series.silent, metrics.never_public);
		assert.equal(series.intent, metrics.intents);
		const counts = project(
			fields,
			(k) => ({ affordable, changed })[k] ?? series[k],
		);
		const pct = percentages(counts, config.population);
		const base = reference?.row[arm];
		const score = rounded(series.score);
		const digest = eventHash(events);
		if (id === "scoreOnly" || id === "dateOnly") {
			assert.equal(changed, 0);
			assert.equal(digest, base.eventsSha256, "A placebo changed behavior");
		}
		if (["free", "higherPrice", "lowerIncome"].includes(id))
			assert.deepEqual(
				path.direct,
				previous.direct,
				"Cost affected a direct decision before price",
			);
		return {
			counts,
			pct,
			deltaPP: project(fields, (k) =>
				rounded(pct[k] - (base?.pct[k] ?? pct[k])),
			),
			score,
			deltaScore: rounded(score - (base?.score ?? score)),
			eventsSha256: digest,
		};
	});
	return { paths, row: { seed: config.seed, run: run.run, ...arms } };
}
function summarize(rows, arm, n) {
	const sum = (fn) => rows.reduce((s, r) => s + fn(r[arm]), 0);
	const counts = project(fields, (k) => sum((r) => r.counts[k]));
	return {
		counts,
		pct: percentages(counts, n),
		deltaPP: project(fields, (k) =>
			rounded(sum((r) => r.deltaPP[k]) / rows.length),
		),
		score: rounded(sum((r) => r.score) / rows.length),
		deltaScore: rounded(sum((r) => r.deltaScore) / rows.length),
		lowerReachSeeds: sum((r) => Number(r.deltaPP.reach < 0)),
		unchangedSeeds: sum((r) => Number(r.counts.changed === 0)),
	};
}
export function campaignLab() {
	const before = process.cpuUsage();
	const base = freezeBase();
	const cases = probes.map(([id, field, value]) => ({
		id,
		field,
		value,
		runs: [],
	}));
	for (const seed of seeds) {
		let reference;
		for (const entry of cases) {
			const elapsed = process.cpuUsage(before);
			assert.ok(
				elapsed.user + elapsed.system < 165_000_000,
				"CPU allowance exhausted",
			);
			const result = simulate(
				configure(base, seed, entry.field, entry.value),
				entry.id,
				reference,
			);
			if (!reference) reference = result;
			entry.runs.push(result.row);
		}
	}
	const denominator = base.population * seeds.length;
	for (const entry of cases)
		entry.summary = project(sides, (arm) =>
			summarize(entry.runs, arm, denominator),
		);
	return {
		version: "camp-sensitivity-1",
		exampleSha256: fingerprint(original),
		base,
		seeds,
		denominator,
		notes: [
			"Cada brazo se compara con su propia referencia de la misma semilla. Las tasas usan toda la población. Los resúmenes suman personas simuladas por semilla.",
			"changed compara la secuencia de acciones y etapas sin impresiones, señales conjuntas, fechas, textos ni identificadores de eventos. Incluye a quienes dejaron de recibir el mensaje.",
			"affordable cuenta a quienes tienen margen disponible mayor o igual al precio, incluso si nunca vieron el anuncio. No mide compras.",
			"deltaPP son diferencias frente a la base en puntos porcentuales. deltaScore usa puntos sobre 100. La huella de eventos normaliza los identificadores de ejecución y brazo.",
		],
		cases,
	};
}
if (import.meta.main)
	process.stdout.write(`${JSON.stringify(campaignLab(), null, 2)}\n`);
