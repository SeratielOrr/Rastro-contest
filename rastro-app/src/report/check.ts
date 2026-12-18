// T08 · Verificador de la lectura por sector (report:check). Regla de la sala: números por script, lectura por Savant,
// verificación por script. Cada afirmación queda «verified» o «withheld» con sus motivos; nunca se repara una respuesta.
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { Event, ProjectFile, Proposal } from "./load.ts";
import { ADOPTER, type Catalogue, dimOf, type Exact, exactCell, exactMetric, METRIC, NOT_MAIN, type Row, type Segment } from "./segments.ts";
import { ALPHA, holm, pairTest, type Stats } from "./stats.ts";

export const CHECK_FORMAT = "sector-check-1";
export const RARE_MIN = 8;
export const RARE_MAX = 120;
export const TOP = 2;
export const QUOTE_MIN = 8;

export class MalformedReading extends Error {}

const schema = JSON.parse(readFileSync(new URL("../../spec/v1/contratos/sector-claims.schema.json", import.meta.url), "utf8"));
const ajv = new Ajv2020({ strict: true, allErrors: true });
ajv.addSchema(schema);
const shapeFn = ajv.getSchema(`${schema.$id}#/$defs/claim`);
if (!shapeFn) throw new Error("sector-claims schema: claim definition missing");
const claimShape = shapeFn;

export interface Claim {
	id: string;
	type: string;
	say: string;
	segment?: string;
	metric?: string;
	relative?: string;
	a?: string;
	b?: string;
	direction?: string;
	objection?: string;
	change?: string;
	segments?: string[];
	min_ids?: string[];
	quote?: { file: string; line: number; text: string };
	because?: string[];
	[k: string]: unknown;
}
export interface ClaimResult {
	id: string;
	type: string;
	status: "verified" | "withheld";
	reasons: string[];
	claim: unknown;
	evidence: Record<string, unknown>;
}
export interface CheckResult {
	format: string;
	run: string;
	totals: { claims: number; verified: number; withheld: number; rate: number | null; by_type: Record<string, { claims: number; verified: number }> };
	consistency: { compare_conflicts: string[][]; advice_on_withheld: string[]; shown_conflicts: number };
	claims: ClaimResult[];
}
export interface CheckInput {
	id: string;
	seed: number;
	rows: Row[];
	events: Event[];
	exact: Exact;
	proposal: Proposal;
	project: ProjectFile[];
	cat: Catalogue;
	stats: Stats;
}

// Texto libre: sin dígitos, sin «%» y sin «percent».
export function lintSay(text: string): string | null {
	if (/[0-9]/.test(text)) return "say contains a digit";
	if (/%|\bper ?cent\b/i.test(text)) return "say contains a percentage";
	return null;
}

const top = (shares: Record<string, number>, n: number) =>
	Object.entries(shares)
		.filter(([k]) => !NOT_MAIN.has(k))
		.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
		.slice(0, n)
		.map(([k]) => k);

function weightedShares(rows: Row[], idx: number[], field: "gap" | "change") {
	let w = 0;
	const s: Record<string, number> = {};
	for (const i of idx) {
		const r = rows[i] as Row;
		w += r.age_weight;
		s[r[field]] = (s[r[field]] ?? 0) + r.age_weight;
	}
	for (const k of Object.keys(s)) s[k] = Math.round(((s[k] as number) / w) * 1000) / 1000;
	return s;
}

export function parseReading(raw: string | unknown, runId: string): { claims: unknown[] } {
	let obj: unknown = raw;
	if (typeof raw === "string") {
		try {
			obj = JSON.parse(raw);
		} catch {
			throw new MalformedReading("Reading is not valid JSON");
		}
	}
	if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new MalformedReading("Reading must be a JSON object");
	const o = obj as Record<string, unknown>;
	if (o.format !== "sector-claims-1") throw new MalformedReading('Reading format must be "sector-claims-1"');
	if (o.run !== runId) throw new MalformedReading(`Reading is for run ${String(o.run)}, not ${runId}`);
	if (!Array.isArray(o.claims)) throw new MalformedReading("Reading claims must be an array");
	const extra = Object.keys(o).filter((k) => !["format", "run", "claims"].includes(k));
	if (extra.length) throw new MalformedReading(`Unknown top-level fields: ${extra.join(", ")}`);
	return { claims: o.claims };
}

export function checkReading(input: CheckInput, raw: string | unknown): CheckResult {
	const { rows, cat, stats, exact, proposal, project, events } = input;
	const { claims } = parseReading(raw, input.id);
	const rowOf = new Map(rows.map((r, i) => [r.min_id, i]));
	const objections = new Set((proposal.objections ?? []).map((o) => o.id));
	const changes = new Map((proposal.changes ?? []).map((c) => [c.id, c as { id: string; addresses?: string[] }]));
	const sent = new Map<string, Set<string>>();
	for (const e of events) if (e.from) (sent.get(e.from) ?? sent.set(e.from, new Set()).get(e.from))?.add(e.to);
	const seen = new Map<string, number>();
	for (const c of claims) {
		const id = (c as { id?: unknown })?.id;
		if (typeof id === "string") seen.set(id, (seen.get(id) ?? 0) + 1);
	}

	const results: ClaimResult[] = claims.map((c, k) => {
		const claim = c as Claim;
		const reasons: string[] = [];
		const evidence: Record<string, unknown> = {};
		const id = typeof claim?.id === "string" ? claim.id : `#${k + 1}`;
		const type = typeof claim?.type === "string" ? claim.type : "unknown";
		const done = () => ({ id, type, status: reasons.length ? "withheld" : "verified", reasons, claim: c, evidence }) as ClaimResult;
		if (!claimShape(c)) {
			const say = typeof claim?.say === "string" ? lintSay(claim.say) : null;
			reasons.push(say ?? `schema: ${ajv.errorsText(claimShape.errors?.slice(0, 3))}`);
			return done();
		}
		if ((seen.get(id) ?? 0) > 1) reasons.push(`duplicate claim id ${id}`);
		const lint = lintSay(claim.say);
		if (lint) reasons.push(lint);
		const seg = (sid: string | undefined): Segment | undefined => {
			const s = sid ? cat.byId.get(sid) : undefined;
			if (!s) reasons.push(`unknown segment ${sid}`);
			return s;
		};
		const objection = (o: string | undefined) => {
			if (!o || !objections.has(o)) {
				reasons.push(`unknown objection ${o}`);
				return false;
			}
			return true;
		};
		// Cada Min citado existe, pertenece al segmento (o a uno de los segmentos) y tiene el hueco por el que se le cita.
		const members = (ids: string[], segs: Segment[], field?: "gap" | "change", value?: string) => {
			const cited: Record<string, unknown>[] = [];
			for (const m of ids) {
				const i = rowOf.get(m);
				if (i === undefined) {
					reasons.push(`unknown min ${m}`);
					continue;
				}
				const r = rows[i] as Row;
				const mine = cat.of.get(m) ?? new Set();
				if (segs.length && !segs.some((s) => mine.has(s.id))) reasons.push(`min ${m} is not in ${segs.map((s) => s.id).join(" or ")}`);
				if (field && value && r[field] !== value) reasons.push(`min ${m} has ${field} ${String(r[field])}, not ${value}`);
				cited.push({ min_id: m, sector: r.sector, division: r.division, income_quintile: r.income_quintile, place: r.place, gap: r.gap, change: r.change, intent: r.intent, round: r.round, heard_from: r.heard_from, layer: r.layer });
			}
			if (new Set(ids).size !== ids.length) reasons.push("a min is cited twice");
			evidence.rows = cited;
		};
		switch (claim.type) {
			case "level": {
				const s = seg(claim.segment);
				if (!s) break;
				const st = stats.segments[s.id]?.metrics[claim.metric as string];
				if (!st) {
					reasons.push("no statistics for this segment and metric");
					break;
				}
				Object.assign(evidence, { segment: s.id, n: s.n, metric: claim.metric, value: exactMetric(exactCell(exact, s), claim.metric as string) ?? st.value, ci: st.ci, diff_vs_rest: st.diff, diff_ci: st.diff_ci, p_holm: st.p_holm, noise_passed: st.noise_passed });
				const truth = !st.noise_passed ? "typical" : st.diff > 0 ? "above" : "below";
				if (truth !== claim.relative) reasons.push(`relative is ${claim.relative}, the exact numbers say ${truth}`);
				break;
			}
			case "compare": {
				const a = seg(claim.a);
				const b = seg(claim.b);
				if (!a || !b) break;
				if (a.id === b.id) {
					reasons.push("compares a segment with itself");
					break;
				}
				const va = exactMetric(exactCell(exact, a), claim.metric as string);
				const vb = exactMetric(exactCell(exact, b), claim.metric as string);
				if (va === undefined || vb === undefined) {
					reasons.push("metric missing in exact.json");
					break;
				}
				Object.assign(evidence, { a: a.id, b: b.id, metric: claim.metric, value_a: va, value_b: vb, n_a: a.n, n_b: b.n });
				const truth = va > vb ? "higher" : va < vb ? "lower" : "equal";
				if (truth !== claim.direction) reasons.push(`direction is ${claim.direction}, exact.json says ${truth}`);
				else {
					const t = pairTest(rows, a.rows, b.rows, claim.metric as string, input.seed);
					Object.assign(evidence, { diff: t.diff, ci: t.ci, p: Math.round(t.p * 10000) / 10000 });
				}
				break;
			}
			case "gap":
			case "change": {
				const s = seg(claim.segment);
				const field = claim.type === "gap" ? "gap" : "change";
				const value = (claim.type === "gap" ? claim.objection : claim.change) as string;
				if (claim.type === "gap") objection(value);
				else if (!changes.has(value)) reasons.push(`unknown change ${value}`);
				if (!s) break;
				const cell = exactCell(exact, s);
				const shares = (claim.type === "gap" ? cell?.huecos : cell?.cambios) ?? {};
				const best = top(shares, TOP);
				Object.assign(evidence, { segment: s.id, n: s.n, [field]: value, share: shares[value] ?? 0, top: best });
				if (!best.includes(value)) reasons.push(`${value} is not among the ${TOP} most common ${field}s of ${s.id} (${best.join(", ")})`);
				members(claim.min_ids ?? [], [s], field, value);
				break;
			}
			case "rare": {
				const [s1, s2] = (claim.segments ?? []).map((x) => seg(x));
				objection(claim.objection);
				if (!s1 || !s2) break;
				if (s1.dim === s2.dim) {
					reasons.push("a rare cell crosses two different dimensions");
					break;
				}
				const inB = new Set(s2.rows);
				const cellRows = s1.rows.filter((i) => inB.has(i));
				const shares = weightedShares(rows, cellRows, "gap");
				const best = top(shares, TOP);
				Object.assign(evidence, { segments: [s1.id, s2.id], n: cellRows.length, objection: claim.objection, share: shares[claim.objection as string] ?? 0, top: best });
				if (cellRows.length < RARE_MIN || cellRows.length > RARE_MAX) reasons.push(`the cell has ${cellRows.length} Mins; a rare cell has ${RARE_MIN} to ${RARE_MAX}`);
				else if (!best.includes(claim.objection as string)) reasons.push(`${claim.objection} is not among the ${TOP} most common gaps of the cell (${best.join(", ")})`);
				const ids = claim.min_ids ?? [];
				members(ids, [], "gap", claim.objection);
				for (const m of ids) {
					const mine = cat.of.get(m);
					if (mine && !(mine.has(s1.id) && mine.has(s2.id))) reasons.push(`min ${m} is not in the cell ${s1.id} × ${s2.id}`);
				}
				break;
			}
			case "chain": {
				const ids = claim.min_ids ?? [];
				members(ids, []);
				if (reasons.length) break;
				const first = rows[rowOf.get(ids[0] as string) as number] as Row;
				const last = rows[rowOf.get(ids.at(-1) as string) as number] as Row;
				if (first.round !== 0) reasons.push(`chain starts at ${first.min_id}, who did not see the ad`);
				for (let j = 1; j < ids.length; j++) {
					const from = ids[j - 1] as string;
					const to = ids[j] as string;
					if (!sent.get(from)?.has(to)) reasons.push(`no delivery from ${from} to ${to} in diffusion.jsonl`);
				}
				if (!(last.intent >= ADOPTER)) reasons.push(`chain ends at ${last.min_id}, who is not an adopter`);
				evidence.layers = ids.slice(1).map((m) => (rows[rowOf.get(m) as number] as Row).layer);
				break;
			}
			case "link": {
				const q = claim.quote as { file: string; line: number; text: string };
				objection(claim.objection);
				const f = project.find((p) => p.path === q.file);
				const line = f?.lines[q.line - 1];
				if (!f) reasons.push(`no project file ${q.file}`);
				else if (line === undefined) reasons.push(`${q.file} has no line ${q.line}`);
				else if (q.text.length < QUOTE_MIN) reasons.push(`quote shorter than ${QUOTE_MIN} characters`);
				else if (!line.includes(q.text)) reasons.push(`quote is not verbatim at ${q.file}:${q.line}`);
				evidence.line = line ?? null;
				const segs = (claim.segments ?? []).map((x) => seg(x)).filter(Boolean) as Segment[];
				if (segs.length !== (claim.segments ?? []).length) break;
				members(claim.min_ids ?? [], segs, "gap", claim.objection);
				evidence.shares = Object.fromEntries(segs.map((s) => [s.id, exactCell(exact, s)?.huecos?.[claim.objection as string] ?? 0]));
				break;
			}
			case "advice": {
				if (!changes.has(claim.change as string)) reasons.push(`unknown change ${claim.change}`);
				for (const s of claim.segments ?? []) seg(s);
				break;
			}
			default:
				reasons.push(`unknown claim type ${type}`);
		}
		return done();
	});

	// Diferencias compare: prueba de ruido con Holm sobre la familia de diferencias que quedarían a la vista.
	const fam = results.filter((r) => r.type === "compare" && r.status === "verified" && typeof r.evidence.p === "number");
	const adj = holm(fam.map((r) => r.evidence.p as number));
	fam.forEach((r, i) => {
		const [lo, hi] = r.evidence.ci as [number, number];
		r.evidence.p_holm = Math.round((adj[i] as number) * 10000) / 10000;
		const passed = (adj[i] as number) < ALPHA && (lo > 0 || hi < 0);
		r.evidence.noise_passed = passed;
		if (!passed) {
			r.reasons.push("the difference does not pass the noise test (bootstrap interval and Holm-corrected permutation p)");
			r.status = "withheld";
		}
	});

	// Consistencia por pares: dos compare con direcciones opuestas para el mismo par y métrica se retienen los dos.
	const key = (r: ClaimResult) => {
		const c = r.claim as Claim;
		const flip = (c.a as string) > (c.b as string);
		const up = (c.direction === "higher") !== flip;
		return { pair: flip ? `${c.b}|${c.a}|${c.metric}` : `${c.a}|${c.b}|${c.metric}`, up };
	};
	const conflicts: string[][] = [];
	const groups = new Map<string, ClaimResult[]>();
	for (const r of results) if (r.type === "compare" && claimShape(r.claim)) {
		const k = key(r).pair;
		groups.set(k, [...(groups.get(k) ?? []), r]);
	}
	for (const g of groups.values()) {
		if (new Set(g.map((r) => key(r).up)).size > 1) {
			conflicts.push(g.map((r) => r.id));
			for (const r of g) if (!r.reasons.some((x) => x.startsWith("conflicts"))) {
				r.reasons.push(`conflicts with ${g.filter((o) => o !== r).map((o) => o.id).join(", ")} (opposite directions)`);
				r.status = "withheld";
			}
		}
	}
	const shownConflicts = [...groups.values()].filter((g) => new Set(g.filter((r) => r.status === "verified").map((r) => key(r).up)).size > 1).length;

	// advice: cada «because» existe, no es otro advice, está verificado y trata el mismo cambio o un hueco que ese cambio atiende.
	const byId = new Map(results.map((r) => [r.id, r]));
	const adviceOnWithheld: string[] = [];
	for (const r of results.filter((x) => x.type === "advice" && claimShape(x.claim))) {
		const c = r.claim as Claim;
		const addresses = new Set(changes.get(c.change as string)?.addresses ?? []);
		const segsCovered = new Set<string>();
		let relevant = false;
		for (const b of c.because ?? []) {
			const t = byId.get(b);
			if (!t) {
				r.reasons.push(`because cites unknown claim ${b}`);
				continue;
			}
			if (t.type === "advice") r.reasons.push(`because cites another advice ${b}`);
			if (t.status !== "verified") {
				r.reasons.push(`because cites withheld claim ${b}`);
				adviceOnWithheld.push(r.id);
			}
			const tc = t.claim as Claim;
			for (const s of [tc.segment, tc.a, tc.b, ...(tc.segments ?? [])]) if (s) segsCovered.add(s);
			if ((t.type === "change" && tc.change === c.change) || (["gap", "rare", "link"].includes(t.type) && addresses.has(tc.objection as string))) relevant = true;
		}
		if (!relevant) r.reasons.push(`no claim in because supports ${c.change} (same change, or a gap it addresses)`);
		for (const s of c.segments ?? []) if (!segsCovered.has(s)) r.reasons.push(`segment ${s} is not in any because claim`);
		r.evidence.segments = (c.segments ?? []).map((s) => {
			const seg = cat.byId.get(s);
			return seg ? { id: s, n: seg.n, change_share: exactCell(exact, seg)?.cambios?.[c.change as string] ?? 0 } : { id: s };
		});
		r.status = r.reasons.length ? "withheld" : "verified";
	}

	const by_type: Record<string, { claims: number; verified: number }> = {};
	for (const r of results) {
		const t = by_type[r.type] ?? { claims: 0, verified: 0 };
		by_type[r.type] = t;
		t.claims++;
		if (r.status === "verified") t.verified++;
	}
	const verified = results.filter((r) => r.status === "verified").length;
	return {
		format: CHECK_FORMAT,
		run: input.id,
		totals: { claims: results.length, verified, withheld: results.length - verified, rate: results.length ? Math.round((verified / results.length) * 1000) / 1000 : null, by_type },
		consistency: { compare_conflicts: conflicts, advice_on_withheld: [...new Set(adviceOnWithheld)], shown_conflicts: shownConflicts },
		claims: results,
	};
}

export const metricLabel = (k: string) => METRIC.get(k)?.label ?? k;
export const dimLabel = (k: string) => dimOf(k)?.label ?? k;