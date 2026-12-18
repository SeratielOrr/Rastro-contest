// T08 · Estadística por script (sin modelo): intervalo bootstrap del 95 % por segmento, prueba de permutación
// segmento contra el resto y corrección de Holm. Sorteos deterministas: generador sembrado por sha256(semilla|etiqueta).
import { createHash } from "node:crypto";
import { type Catalogue, METRICS, type Row } from "./segments.ts";

export const STATS_FORMAT = "report-stats-1";
export const SMALL_N = 30;
export const ALPHA = 0.05;

// sfc32 sembrado por hash: mismo (semilla, etiqueta) → misma secuencia. Nunca Math.random().
export function rng(seed: number, label: string) {
	const h = createHash("sha256").update(`${seed}|${label}`).digest();
	let a = h.readUInt32LE(0),
		b = h.readUInt32LE(4),
		c = h.readUInt32LE(8),
		d = h.readUInt32LE(12);
	return () => {
		a |= 0;
		b |= 0;
		c |= 0;
		d |= 0;
		const t = (((a + b) | 0) + d) | 0;
		d = (d + 1) | 0;
		a = b ^ (b >>> 9);
		b = (c + (c << 3)) | 0;
		c = (c << 21) | (c >>> 11);
		c = (c + t) | 0;
		return (t >>> 0) / 4294967296;
	};
}

export function holm(ps: number[]): number[] {
	const order = ps.map((p, i) => [p, i] as const).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
	const out = new Array<number>(ps.length);
	let run = 0;
	order.forEach(([p, i], k) => {
		run = Math.max(run, Math.min(1, (ps.length - k) * p));
		out[i] = run;
	});
	return out;
}

const r4 = (x: number) => Math.round(x * 10000) / 10000;
const quantile = (sorted: Float64Array, q: number) => {
	const pos = (sorted.length - 1) * q;
	const lo = Math.floor(pos);
	const hi = Math.ceil(pos);
	return (sorted[lo] as number) + ((sorted[hi] as number) - (sorted[lo] as number)) * (pos - lo);
};

export interface SegmentStats {
	n: number;
	small: boolean;
	metrics: Record<string, { value: number; ci: [number, number]; diff: number; diff_ci: [number, number]; p: number; p_holm: number; noise_passed: boolean }>;
}
export interface Stats {
	format: string;
	seed: number;
	bootstrap: number;
	permutations: number;
	rows: number;
	method: string;
	segments: Record<string, SegmentStats>;
}

export interface StatsOptions {
	seed?: number;
	bootstrap?: number;
	permutations?: number;
}

// Matriz de valores [métrica][fila] y pesos por edad.
function matrix(rows: Row[]) {
	const w = Float64Array.from(rows, (r) => r.age_weight);
	const v = METRICS.map((m) => Float64Array.from(rows, (r) => m.value(r)));
	return { w, v };
}

// Bootstrap de toda la población: cada remuestreo da la media de cada segmento y la del resto de la población.
function bootstrap(rows: Row[], cat: Catalogue, B: number, seed: number) {
	const N = rows.length;
	const { w, v } = matrix(rows);
	const M = METRICS.length;
	const segIndex = new Map(cat.segments.map((s, k) => [s.id, k]));
	// fila → índices de sus segmentos
	const member: number[][] = rows.map(() => []);
	for (const s of cat.segments) for (const i of s.rows) (member[i] as number[]).push(segIndex.get(s.id) as number);
	const S = cat.segments.length;
	const seg = new Float64Array(B * S * M);
	const rest = new Float64Array(B * S * M);
	const draw = rng(seed, "bootstrap");
	const sw = new Float64Array(S);
	const sv = new Float64Array(S * M);
	for (let b = 0; b < B; b++) {
		sw.fill(0);
		sv.fill(0);
		let tw = 0;
		const tv = new Float64Array(M);
		for (let k = 0; k < N; k++) {
			const i = Math.floor(draw() * N);
			const wi = w[i] as number;
			tw += wi;
			for (let m = 0; m < M; m++) tv[m] = (tv[m] as number) + wi * ((v[m] as Float64Array)[i] as number);
			for (const s of member[i] as number[]) {
				sw[s] = (sw[s] as number) + wi;
				for (let m = 0; m < M; m++) sv[s * M + m] = (sv[s * M + m] as number) + wi * ((v[m] as Float64Array)[i] as number);
			}
		}
		for (let s = 0; s < S; s++)
			for (let m = 0; m < M; m++) {
				const a = sw[s] as number;
				const o = (b * S + s) * M + m;
				seg[o] = a > 0 ? (sv[s * M + m] as number) / a : Number.NaN;
				rest[o] = tw - a > 0 ? ((tv[m] as number) - (sv[s * M + m] as number)) / (tw - a) : Number.NaN;
			}
	}
	return { seg, rest, S, M, segIndex };
}

function interval(values: number[]): [number, number] {
	const ok = Float64Array.from(values.filter((x) => Number.isFinite(x))).sort();
	if (!ok.length) return [Number.NaN, Number.NaN];
	return [r4(quantile(ok, 0.025)), r4(quantile(ok, 0.975))];
}

const wmean = (idx: ArrayLike<number>, w: Float64Array, v: Float64Array) => {
	let a = 0,
		s = 0;
	for (let k = 0; k < idx.length; k++) {
		const i = idx[k] as number;
		a += w[i] as number;
		s += (w[i] as number) * (v[i] as number);
	}
	return a > 0 ? s / a : Number.NaN;
};

// Permutación: p de la diferencia de medias ponderadas entre el grupo A (índices) y el grupo B, para varias
// métricas con los mismos sorteos. Cada permutación reparte al azar las filas de A∪B en dos grupos del tamaño de A y B.
export function permutationP(a: number[], b: number[], w: Float64Array, vs: Float64Array[], P: number, draw: () => number): number[] {
	const pool = Int32Array.from([...a, ...b]);
	const M = vs.length;
	const obs = vs.map((v) => Math.abs(wmean(a, w, v) - wmean(b, w, v)));
	let totW = 0;
	const totS = new Float64Array(M);
	for (const i of pool) {
		totW += w[i] as number;
		for (let m = 0; m < M; m++) totS[m] = (totS[m] as number) + (w[i] as number) * ((vs[m] as Float64Array)[i] as number);
	}
	// Se sortea el grupo más chico; el otro es el complemento (la diferencia absoluta es simétrica).
	const k = Math.min(a.length, pool.length - a.length);
	const extreme = new Float64Array(M);
	const ss = new Float64Array(M);
	for (let p = 0; p < P; p++) {
		let sw = 0;
		ss.fill(0);
		for (let j = 0; j < k; j++) {
			const r = j + Math.floor(draw() * (pool.length - j));
			const t = pool[r] as number;
			pool[r] = pool[j] as number;
			pool[j] = t;
			const wt = w[t] as number;
			sw += wt;
			for (let m = 0; m < M; m++) ss[m] = (ss[m] as number) + wt * ((vs[m] as Float64Array)[t] as number);
		}
		for (let m = 0; m < M; m++) {
			const d = Math.abs((ss[m] as number) / sw - ((totS[m] as number) - (ss[m] as number)) / (totW - sw));
			if (d >= (obs[m] as number) - 1e-12) extreme[m] = (extreme[m] as number) + 1;
		}
	}
	return Array.from(extreme, (e) => (e + 1) / (P + 1));
}

export function computeStats(rows: Row[], cat: Catalogue, opts: StatsOptions = {}): Stats {
	const seed = opts.seed ?? 419;
	const B = opts.bootstrap ?? 1000;
	const P = opts.permutations ?? 2000;
	const { w, v } = matrix(rows);
	const boot = bootstrap(rows, cat, B, seed);
	const all = rows.map((_, i) => i);
	const segments: Record<string, SegmentStats> = {};
	const family: { id: string; metric: string; p: number }[] = [];
	for (const s of cat.segments) {
		const k = boot.segIndex.get(s.id) as number;
		const inSeg = new Uint8Array(rows.length);
		for (const i of s.rows) inSeg[i] = 1;
		const others = all.filter((i) => !inSeg[i]);
		const metrics: SegmentStats["metrics"] = {};
		const ps = others.length && s.rows.length ? permutationP(s.rows, others, w, v, P, rng(seed, `perm|${s.id}`)) : METRICS.map(() => 1);
		METRICS.forEach((m, mi) => {
			const vm = v[mi] as Float64Array;
			const value = wmean(s.rows, w, vm);
			const restValue = others.length ? wmean(others, w, vm) : Number.NaN;
			const seg: number[] = [];
			const diff: number[] = [];
			for (let b = 0; b < B; b++) {
				const o = (b * boot.S + k) * boot.M + mi;
				seg.push(boot.seg[o] as number);
				diff.push((boot.seg[o] as number) - (boot.rest[o] as number));
			}
			const p = ps[mi] as number;
			metrics[m.key] = { value: r4(value), ci: interval(seg), diff: r4(value - restValue), diff_ci: interval(diff), p: r4(p), p_holm: 1, noise_passed: false };
			family.push({ id: s.id, metric: m.key, p });
		});
		segments[s.id] = { n: s.n, small: s.n < SMALL_N, metrics };
	}
	// Holm por métrica: la familia de una métrica son las diferencias segmento-contra-resto que muestran sus tablas.
	for (const m of METRICS) {
		const fam = family.filter((f) => f.metric === m.key);
		const adj = holm(fam.map((f) => f.p));
		fam.forEach((f, i) => {
			const cell = (segments[f.id] as SegmentStats).metrics[m.key];
			if (!cell) return;
			cell.p_holm = r4(adj[i] as number);
			const [lo, hi] = cell.diff_ci;
			cell.noise_passed = (adj[i] as number) < ALPHA && (lo > 0 || hi < 0);
		});
	}
	return {
		format: STATS_FORMAT,
		seed,
		bootstrap: B,
		permutations: P,
		rows: rows.length,
		method: "Age-weighted means. Bootstrap: whole-population resampling, 2.5 and 97.5 percentiles. Difference = segment minus the rest of the population. Permutation p, two-sided, Holm-corrected within each metric over all segments. A difference passes the noise test when its bootstrap interval excludes 0 and the Holm p < 0.05.",
		segments,
	};
}

// Prueba de una diferencia entre dos segmentos (para las afirmaciones compare). Devuelve el p sin corregir y el intervalo.
export function pairTest(rows: Row[], a: number[], b: number[], metric: string, seed: number, B = 1000, P = 2000) {
	const mi = METRICS.findIndex((m) => m.key === metric);
	const { w, v } = matrix(rows);
	const vm = v[mi] as Float64Array;
	const d = wmean(a, w, vm) - wmean(b, w, vm);
	const [p] = permutationP(a, b, w, [vm], P, rng(seed, `pair|${metric}|${a.length}|${b.length}|${a[0]}|${b[0]}`)) as [number];
	const draw = rng(seed, `pairboot|${metric}|${a[0]}|${b[0]}`);
	const diffs: number[] = [];
	const resample = (g: number[]) => {
		let sw = 0,
			ss = 0;
		for (let k = 0; k < g.length; k++) {
			const i = g[Math.floor(draw() * g.length)] as number;
			sw += w[i] as number;
			ss += (w[i] as number) * (vm[i] as number);
		}
		return ss / sw;
	};
	for (let k = 0; k < B; k++) diffs.push(resample(a) - resample(b));
	return { diff: r4(d), p, ci: interval(diffs) };
}