// T20 · Informe completo imprimible (10 a 30 páginas): estructura fija R·A·S·T·R·O para todo proyecto.
// Números y gráficas salen de las tablas del run (exact.json, stats, difusión); el texto de Savant solo
// son afirmaciones que pasaron report:check (readings/sector-read.json). Sin red y sin llave.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadRun, type Proposal, type RunData } from "./load.ts";
import { checkRun, LABELS, READING, RECEIPT, type Room, room } from "./room.ts";
import { ADOPTER, CHANGES, GAPS, METRICS, type Row } from "./segments.ts";

export const FORMAT = "full-report-1";
// El informe vive fuera del paquete de la corrida: un archivo dentro de runs/<id>/ rompería «bundle verify».
export const INFORME_DIR = "_informe";
export const ORDER = [
	"read",
	"audience",
	"segments",
	"triggers",
	"reach",
	"opportunities",
] as const;
export type SectionId = (typeof ORDER)[number];
export const LETTERS: Record<SectionId, string> = {
	read: "R",
	audience: "A",
	segments: "S",
	triggers: "T",
	reach: "R",
	opportunities: "O",
};

const pct = (x: unknown) =>
	typeof x === "number" && Number.isFinite(x)
		? Math.round(x * 10000) / 10000
		: null;
const pp = (x: unknown) =>
	typeof x === "number" && Number.isFinite(x)
		? `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x * 100).toFixed(1)} pts`
		: "—";
const num = (n: unknown) =>
	typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : "—";
const pctText = (x: unknown) =>
	typeof x === "number" && Number.isFinite(x)
		? `${(x * 100).toFixed(1)}%`
		: "—";
const share = (a: number, b: number) => (b > 0 ? a / b : 0);
const metricLabel = (k: string) => METRICS.find((m) => m.key === k)?.label ?? k;
// Nombres legibles: catálogo del proyecto > labels.json > "Other"; "none"/"ninguno" es «No objection».
export interface Naming {
	gap: (id: string) => string;
	change: (id: string) => string;
	segment: (id: string) => string;
}
const layerLabel = (k: string) =>
	(LABELS.layer as Record<string, string>)[k] ?? k;
const readJSON = (p: string) => JSON.parse(readFileSync(p, "utf8"));

// Valores junto a una afirmación: los pone el script desde evidence, nunca el modelo.
function claimFacts(c: Record<string, unknown>, name: Naming): string {
	const e = (c.evidence ?? {}) as Record<string, unknown>;
	switch (c.type) {
		case "level":
			return `${metricLabel(String(c.metric))} ${pctText(e.value)} (95% CI ${((e.ci as number[] | undefined) ?? []).map((x) => (x * 100).toFixed(1)).join("–")}), ${pp(e.diff_vs_rest)} vs the rest; n = ${num(e.n)}`;
		case "compare":
			return `${metricLabel(String(c.metric))}: ${pctText(e.value_a)} vs ${pctText(e.value_b)}, difference ${pp(e.diff)}, Holm p ${String(e.p_holm ?? "—")}`;
		case "gap":
			return `${pctText(e.share)} of ${num(e.n)} Mins name “${name.gap(String(c.objection))}”`;
		case "change":
			return `${pctText(e.share)} of ${num(e.n)} Mins ask for “${name.change(String(c.change))}”`;
		case "rare":
			return `${num(e.n)} Mins in this cell; ${pctText(e.share)} name “${name.gap(String(c.objection))}”`;
		case "link":
			return Object.entries((e.shares ?? {}) as Record<string, number>)
				.map(([s, v]) => `${pctText(v)} in ${name.segment(s)}`)
				.join(" · ");
		case "chain":
			return `${((c.min_ids as string[] | undefined) ?? []).length} people, links: ${((e.layers as string[] | undefined) ?? []).map(layerLabel).join(" → ") || "path in the delivery log"}`;
		case "advice":
			return (
				((e.segments ?? []) as { id: string; change_share: number }[])
					.map((s) => `${pctText(s.change_share)} ask for it in ${name.segment(s.id)}`)
					.join(" · ") || "what to change and for whom"
			);
		default:
			return "";
	}
}

export interface ClaimView {
	id: string;
	type: string;
	say: string;
	facts: string;
	section: SectionId;
	segments: string[];
	minIds: string[];
	change?: string;
}
export interface SegmentRow {
	id: string;
	dim: string;
	dimLabel: string;
	value: string;
	en: string | null;
	n: number;
	small: boolean;
	adoption: number | null;
	afford: number | null;
	recommend: number | null;
	ci: number[] | null;
	diff: number | null;
	noise: boolean;
	main_gap: string | null;
	main_change: string | null;
}
export interface AudienceRow {
	id: string;
	label: string;
	n: number;
	share: number;
}
export interface FullReport {
	format: string;
	run: Room["run"];
	project_source: string;
	proposal: Proposal;
	read: {
		tokens_in: number | null;
		model: string | null;
		finish: string | null;
		receipt: string | null;
		rows: number;
		events: number;
		project_files: { path: string; lines: number }[];
		claims: number;
		verified: number;
		withheld: number;
		rate: number | null;
	};
	audience: {
		totals: AudienceRow[];
		reactions: AudienceRow[];
		intent: { label: string; n: number; share: number }[];
		gaps: AudienceRow[];
		changes: AudienceRow[];
	};
	segments: {
		dims: {
			dim: string;
			label: string;
			official: string | null;
			rows: SegmentRow[];
		}[];
		first: SegmentRow[];
	};
	triggers: {
		levers: { id: string; label: string; share: number; top: string[] }[];
		objections: AudienceRow[];
		segments_for: Record<string, SegmentRow[]>;
	};
	reach: {
		seeds: number;
		events: number;
		rounds: AudienceRow[];
		layers: AudienceRow[];
		adopters: number;
		adopters_network: number;
		adopters_direct: number;
		chain_min: number;
		chain_median: number;
		chain_max: number;
		top_cascades: { min: string; steps: number; end_intent: number }[];
		recommend_share: number | null;
		share_share: number | null;
	};
	opportunities: {
		advice: ClaimView[];
		changes: AudienceRow[];
		gaps: AudienceRow[];
	};
	claims: ClaimView[];
	withheld: { id: string; type: string; reasons: string[] }[];
	missing: string[];
	not_proven: string[];
}

export function sectionOf(type: string): SectionId {
	if (type === "advice") return "opportunities";
	if (type === "chain") return "reach";
	if (type === "gap" || type === "change" || type === "link") return "triggers";
	if (type === "level" || type === "compare") return "audience";
	return "segments";
}

function buckets(
	values: number[],
): { label: string; n: number; share: number }[] {
	const edges = [0, 0.2, 0.4, 0.6, 0.8, 1.0000001];
	return edges.slice(0, 5).map((lo, i) => {
		const hi = edges[i + 1] as number;
		const n = values.filter((v) => v >= lo && v < hi).length;
		return {
			label: `${Math.round(lo * 100)}–${Math.round(Math.min(1, hi) * 100)}%`,
			n,
			share: pct(share(n, values.length)) ?? 0,
		};
	});
}
const median = (xs: number[]) => {
	if (!xs.length) return 0;
	const s = [...xs].sort((a, b) => a - b);
	const m = Math.floor(s.length / 2);
	return s.length % 2
		? (s[m] as number)
		: ((s[m - 1] as number) + (s[m] as number)) / 2;
};

// Largo de la cadena de una fila: entregas que la separan de quien vio el anuncio (ronda 0).
function chainLengths(
	rows: Row[],
	events: { from: string | null; to: string }[],
) {
	const parent = new Map<string, string | null>();
	for (const e of events) if (!parent.has(e.to)) parent.set(e.to, e.from);
	const length = (id: string) => {
		let n = 0;
		let cur = parent.get(id) ?? null;
		const seen = new Set<string>([id]);
		while (cur && !seen.has(cur)) {
			seen.add(cur);
			n += 1;
			cur = parent.get(cur) ?? null;
		}
		return n;
	};
	return {
		length,
		adopters: rows.filter(
			(r) => typeof r.intent === "number" && r.intent >= ADOPTER,
		),
	};
}

export function buildFullReport(runDir: string): FullReport {
	const R = room(runDir);
	const run: RunData = loadRun(runDir);
	const rows = run.rows;
	const events = run.events;
	const ex = run.exact;
	const total = ex.total;
	// La lectura puede vivir en el paquete (runs/<id>/readings) o fuera, en runs/_informe/<id>/: un archivo
	// nuevo dentro de un paquete ya empaquetado rompería «bundle verify», así que las lecturas tardías van fuera.
	const outside = join(dirname(run.dir), INFORME_DIR, run.id);
	const receiptFile = [
		join(run.dir, RECEIPT),
		join(outside, "sector-read.receipt.json"),
	].find((f) => existsSync(f));
	const receipt = receiptFile
		? (readJSON(receiptFile) as Record<string, unknown>)
		: null;
	const usage = receipt?.usage as Record<string, number> | undefined;

	// Lectura: se verifica aquí mismo; lo que falla cuenta como retenido y no se muestra.
	let reading: FullReport["read"] = {
		tokens_in: null,
		model: null,
		finish: null,
		receipt: null,
		rows: rows.length,
		events: events.length,
		project_files: [],
		claims: 0,
		verified: 0,
		withheld: 0,
		rate: null,
	};
	let shown: Record<string, unknown>[] = [];
	let withheld: FullReport["withheld"] = [];
	const readingFile = [
		join(run.dir, READING),
		join(outside, "sector-read.json"),
	].find((f) => existsSync(f));
	if (readingFile) {
		try {
			const res = checkRun(run, readFileSync(readingFile, "utf8"));
			reading = {
				tokens_in: usage?.input_tokens ?? usage?.prompt_tokens ?? null,
				model: (receipt?.model as string) ?? null,
				finish: (receipt?.finish_reason as string) ?? null,
				receipt: receipt ? RECEIPT : null,
				rows: rows.length,
				events: events.length,
				project_files: [],
				claims: res.totals.claims,
				verified: res.totals.verified,
				withheld: res.totals.withheld,
				rate: res.totals.rate,
			};
			shown = res.claims
				.filter((x) => x.status === "verified")
				.map((x) => ({
					...(x.claim as Record<string, unknown>),
					evidence: x.evidence,
				}));
			withheld = res.claims
				.filter((x) => x.status === "withheld")
				.map((x) => ({ id: x.id, type: x.type, reasons: x.reasons }));
		} catch {
			reading = { ...reading, claims: 0, verified: 0, withheld: 0 };
		}
	}
	// Catálogo del proyecto primero (los ids del intake son propios), después labels.json, después «Other».
	const objectionName = new Map(
		(run.proposal.objections ?? []).map((o) => [o.id, o.label ?? ""]),
	);
	const changeName = new Map(
		(run.proposal.changes ?? []).map((c) => [c.id, c.label ?? ""]),
	);
	// Ids de segmento con el mismo formato que las barras: "Comercio al por menor (Economic sector)".
	const segName = new Map<string, string>();
	for (const t of R.tables as { label: string; rows: Record<string, unknown>[] }[])
		for (const row of t.rows)
			segName.set(String(row.id), `${String(row.value)} (${String(t.label)})`);
	const naming: Naming = {
		segment: (id) => segName.get(id) ?? id,
		gap: (id) =>
			id === "none" || id === "ninguno"
				? "No objection"
				: objectionName.get(id) ||
					(LABELS.gap as Record<string, string>)[id] ||
					"Other",
		change: (id) =>
			id === "ninguno_no"
				? "Nothing, still no"
				: id === "ya_probaria"
					? "Would already try it"
					: changeName.get(id) ||
						(LABELS.change as Record<string, string>)[id] ||
						"Other",
	};
	const claims: ClaimView[] = shown.map((c) => ({
		id: String(c.id),
		type: String(c.type),
		say: String(c.say ?? ""),
		facts: claimFacts(c, naming),
		section: sectionOf(String(c.type)),
		segments: [
			c.segment,
			c.a,
			c.b,
			...((c.segments as string[] | undefined) ?? []),
		]
			.filter(Boolean)
			.map(String)
			.map((sid) => naming.segment(sid)),
		minIds: ((c.min_ids as string[] | undefined) ?? []).map(String),
		...(typeof c.change === "string"
			? { change: naming.change(c.change) }
			: {}),
	}));

	const roomTables = R.tables as {
		dim: string;
		label: string;
		official?: string | null;
		rows: Record<string, unknown>[];
	}[];
	const dims = roomTables.map((t) => ({
		dim: String(t.dim),
		label: String(t.label),
		official: (t.official as string | null) ?? null,
		rows: (t.rows as Record<string, unknown>[]).map((r): SegmentRow => {
			const met =
				(r.metrics as Record<
					string,
					{
						value: number | null;
						ci: number[] | null;
						diff: number | null;
						noise_passed: boolean;
					}
				>) ?? {};
			const ad = met.adoption ?? {
				value: null,
				ci: null,
				diff: null,
				noise_passed: false,
			};
			return {
				id: String(r.id),
				dim: String(t.dim),
				dimLabel: String(t.label),
				value: String(r.value),
				en: (r.en as string | null) ?? null,
				n: Number(r.n),
				small: Boolean(r.small),
				adoption: pct(ad.value),
				afford: pct(met.can_afford?.value),
				recommend: pct(met.recommend?.value),
				ci: Array.isArray(ad.ci) ? ad.ci : null,
				diff: pct(ad.diff),
				noise: Boolean(ad.noise_passed),
				main_gap: r.main_gap ? naming.gap(String(r.main_gap)) : null,
				main_change: r.main_change
					? naming.change(String(r.main_change))
					: null,
			};
		}),
	}));
	const allSegs = dims.flatMap((d) => d.rows);
	const first = allSegs
		.filter((s) => s.n >= 30 && !s.small && s.adoption !== null)
		.sort((a, b) => (b.adoption ?? 0) - (a.adoption ?? 0) || b.n - a.n)
		.slice(0, 8);

	const reaction = new Map<string, number>();
	for (const r of rows)
		reaction.set(r.reaction, (reaction.get(r.reaction) ?? 0) + 1);
	const reactions: AudienceRow[] = [...reaction.entries()]
		.sort((a, b) => b[1] - a[1])
		.map(([id, n]) => ({
			id,
			label: id.replaceAll("_", " "),
			n,
			share: pct(share(n, rows.length)) ?? 0,
		}));
	const gapRows: AudienceRow[] = Object.entries(
		(total.huecos as Record<string, number>) ?? {},
	)
		.filter(([k]) => k !== "ninguno")
		.map(([id, v]) => ({
			id,
			label: naming.gap(id),
			n: rows.length,
			share: pct(v) ?? 0,
		}))
		.sort((a, b) => b.share - a.share);
	const changeRows: AudienceRow[] = Object.entries(
		(total.cambios as Record<string, number>) ?? {},
	)
		.filter(([k]) => k !== "ninguno_no" && k !== "ya_probaria")
		.map(([id, v]) => ({
			id,
			label: naming.change(id),
			n: rows.length,
			share: pct(v) ?? 0,
		}))
		.sort((a, b) => b.share - a.share);
	const levers = CHANGES.map((id) => {
		const shareAll =
			pct((total.cambios as Record<string, number> | undefined)?.[id]) ?? 0;
		const top = allSegs
			.filter((s) => s.main_change === id && s.n >= 30)
			.sort((a, b) => b.n - a.n)
			.slice(0, 3);
		return {
			id,
			label: naming.change(id),
			share: shareAll,
			top: top.map((s) => `${s.value} ${pctText(s.adoption)}`),
		};
	}).sort((a, b) => b.share - a.share);
	const segmentsFor: Record<string, SegmentRow[]> = {};
	for (const id of CHANGES)
		segmentsFor[id] = allSegs
			.filter((s) => s.main_change === id)
			.sort((a, b) => b.n - a.n)
			.slice(0, 4);
	const objections = GAPS.map((id) => ({
		id,
		label: naming.gap(id),
		n: rows.length,
		share: pct((total.huecos as Record<string, number> | undefined)?.[id]) ?? 0,
	})).sort((a, b) => b.share - a.share);

	const { length, adopters } = chainLengths(rows, events);
	const lengths = adopters.map((r) => length(r.min_id));
	const byRound = new Map<number, number>();
	const byLayer = new Map<string, number>();
	for (const e of events) {
		byRound.set(e.round, (byRound.get(e.round) ?? 0) + 1);
		if (e.layer) byLayer.set(e.layer, (byLayer.get(e.layer) ?? 0) + 1);
	}
	const rounds: AudienceRow[] = [...byRound.entries()]
		.sort((a, b) => a[0] - b[0])
		.map(([k, n]) => ({
			id: String(k),
			label: k === 0 ? "Round 0 (saw the ad)" : `Round ${k}`,
			n,
			share: pct(share(n, events.length)) ?? 0,
		}));
	const layers: AudienceRow[] = [...byLayer.entries()]
		.sort((a, b) => b[1] - a[1])
		.map(([k, n]) => ({
			id: k,
			label: layerLabel(k),
			n,
			share: pct(share(n, events.filter((e) => e.layer).length)) ?? 0,
		}));
	const net = adopters.filter((r) => (r.round ?? 0) > 0).length;
	const topCascades = adopters
		.map((r) => ({
			min: r.min_id,
			steps: length(r.min_id),
			end_intent: r.intent,
		}))
		.sort((a, b) => b.steps - a.steps || (a.min < b.min ? -1 : 1))
		.slice(0, 5);

	const missing: string[] = [];
	if (!reading.claims)
		missing.push(
			"No Savant reading for this run: the analysis paragraphs say so and only the exact tables are shown.",
		);
	if (!receipt)
		missing.push(
			"No Savant receipt for this run: the token count of the one request is not available (no estimate is written).",
		);
	missing.push(
		"Real-world network data: the simulation records who told whom, but there is no real social graph to compare it with, so group names or accounts are never invented here.",
	);
	missing.push(
		"One world seed only: a second seed has not been run for the contest bundles.",
	);
	missing.push(
		"Price response: the price is fixed per proposal; the report shows who cannot afford it, not what would happen at another price.",
	);
	missing.push(
		"Spending and reach on real channels (ads, media, budgets) are not measured by the simulation.",
	);
	if (rows.length < 1000)
		missing.push(
			"A small run: with fewer than 1,000 Mins, segments under 30 are marked small n.",
		);

	const projectFiles = run.project.map((f) => ({
		path: f.path,
		lines: f.lines.length,
	}));
	return {
		format: FORMAT,
		run: R.run,
		project_source: run.projectSource,
		proposal: run.proposal,
		read: { ...reading, project_files: projectFiles },
		audience: {
			totals: [
				{
					id: "adoption",
					label: "Would adopt (intent ≥ half)",
					n: rows.length,
					share: pct(total.adopcion) ?? 0,
				},
				{
					id: "can_afford",
					label: "Can afford it",
					n: rows.length,
					share: pct(total.le_alcanza) ?? 0,
				},
				{
					id: "recommend",
					label: "Would recommend it",
					n: rows.length,
					share: pct(total.recomienda) ?? 0,
				},
				{
					id: "critique",
					label: "Criticises in public",
					n: rows.length,
					share: pct(total.critica) ?? 0,
				},
				{
					id: "share",
					label: "Shares or supports",
					n: rows.length,
					share: pct(total.comparte_o_apoya) ?? 0,
				},
				{
					id: "reached",
					label: "Reached through a contact",
					n: rows.length,
					share: pct(total.llego_por_red) ?? 0,
				},
			],
			reactions,
			intent: buckets(rows.map((r) => r.intent)),
			gaps: gapRows,
			changes: changeRows,
		},
		segments: { dims, first },
		triggers: { levers, objections, segments_for: segmentsFor },
		reach: {
			seeds: events.filter((e) => e.round === 0).length,
			events: events.length,
			rounds,
			layers,
			adopters: adopters.length,
			adopters_network: net,
			adopters_direct: adopters.length - net,
			chain_min: lengths.length ? Math.min(...lengths) : 0,
			chain_median: median(lengths),
			chain_max: lengths.length ? Math.max(...lengths) : 0,
			top_cascades: topCascades,
			recommend_share: pct(total.recomienda),
			share_share: pct(total.comparte_o_apoya),
		},
		opportunities: {
			advice: claims.filter((c) => c.type === "advice"),
			changes: changeRows,
			gaps: gapRows,
		},
		claims,
		withheld,
		missing,
		not_proven: R.not_proven,
	};
}

export function informePath(runsDir: string, id: string) {
	return join(runsDir, INFORME_DIR, `${id}.json`);
}

// Trabajo de lectura pedido desde la app (POST /api/report/:id/read): vive junto al informe, nunca en el paquete.
export interface ReadJob {
	status: "running" | "done" | "failed";
	pid?: number;
	started?: string;
	error?: string | null;
}
export function readJobPath(runsDir: string, id: string) {
	return join(runsDir, INFORME_DIR, id, "read.job.json");
}
export function readJob(runsDir: string, id: string): ReadJob | null {
	const p = readJobPath(runsDir, id);
	return existsSync(p) ? (readJSON(p) as ReadJob) : null;
}
const alive = (pid?: number) => {
	if (!pid) return false;
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};
// El estado se deduce de los archivos: lectura escrita = done; proceso vivo = running; muerto sin lectura = failed.
export function readingStatus(
	runsDir: string,
	id: string,
): "done" | "running" | "failed" | null {
	if (existsSync(join(runsDir, INFORME_DIR, id, "sector-read.json")))
		return "done";
	const j = readJob(runsDir, id);
	if (!j) return null;
	if (j.status === "running") return alive(j.pid) ? "running" : "failed";
	return j.status;
}
export function save(runDir: string, runsDir: string) {
	const model = buildFullReport(runDir);
	const out = informePath(runsDir, model.run.id);
	mkdirSync(join(runsDir, INFORME_DIR), { recursive: true });
	writeFileSync(out, `${JSON.stringify(model, null, 1)}\n`);
	return { model, out };
}
export function read(runsDir: string, id: string): FullReport | null {
	const p = informePath(runsDir, id);
	return existsSync(p) ? (readJSON(p) as FullReport) : null;
}
// Acróstico de la estructura fija: siempre R·A·S·T·R·O.
export function acrostic() {
	return ORDER.map((k) => LETTERS[k]).join("·");
}
