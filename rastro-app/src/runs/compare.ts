import { createHash } from "node:crypto";
import { fixture, shape } from "../contracts/verify.ts";
import { runWorld } from "../engine/rounds.ts";
import { cascades } from "../metrics/cascades.ts";
import { chooseVoices } from "../scheduler/voices.ts";
import { crossed } from "../engine/rules.ts";
import { STAGES } from "../engine/funnel.ts";
import {
	median,
	summarize,
	publication,
	type Metrics,
	type Observation,
} from "../metrics/funnel.ts";
import {
	canonicalJSON,
	cloneWorlds,
	makeWorld,
	type WorldSnapshot,
	type WorldSpec,
} from "../world/index.ts";

export type Scenario = WorldSpec & {
	id: string;
	version: "1.0";
	mode: "fixture";
	facts: { id: string; text: string }[];
	product: string;
	headlines: { A: string; B: string };
	shared: { value: string; solution: string; price: string; cta: string };
	seeds: number[];
	rounds: number;
	limits: { max_calls: number; max_usd: number };
};
export function scenario(input: unknown = fixture("nimbo")): Scenario {
	shape("experimento", input);
	const spec = input as Scenario;
	if (
		spec.mode !== "fixture" ||
		spec.limits.max_calls !== 0 ||
		spec.limits.max_usd !== 0
	)
		throw new Error(
			"Este ejecutor local solo acepta fixture con presupuesto cero",
		);
	if (spec.shared.price !== "79 MXN por álbum y evento." || spec.id !== "nimbo")
		throw new Error(
			"Reglas 0.1 calibradas solo para el escenario Nimbo y su precio fijo",
		);
	if (new Set(spec.facts.map((f) => f.id)).size !== spec.facts.length)
		throw new Error("Hecho duplicado");
	// Sellar exactamente los mismos saltos de línea que usará effort().
	return JSON.parse(JSON.stringify(spec), (_key, value: unknown) =>
		typeof value === "string" ? value.replace(/\r\n?/g, "\n") : value,
	) as Scenario;
}

export function fingerprint(value: unknown) {
	return createHash("sha256").update(canonicalJSON(value)).digest("hex");
}

// Los nombres internos de hilos y eventos dependen del brazo. Comparamos
// la misma estructura por ordinales de causalidad, sin alterar los textos.
export function eventHash(events: readonly Observation[]) {
	const seq = new Map(events.map((e) => [e.id, e.seq]));
	const threads = new Map<string, number>();
	return fingerprint(
		events.map((e) => {
			if (e.thread && !threads.has(e.thread))
				threads.set(e.thread, threads.size + 1);
			const { run: _run, id: _id, arm: _arm, ...rest } = e;
			return {
				...rest,
				parent: e.parent === null ? null : seq.get(e.parent),
				thread: e.thread === null ? null : threads.get(e.thread),
			};
		}),
	);
}
type Log = ReturnType<typeof runWorld>;
export function verifyLog(
	log: Log,
	arm: "A" | "B",
	world: WorldSnapshot,
	run: string,
	rounds: number,
) {
	const homes = new Map(world.people.map((p) => [p.id, p.home]));
	const recipients = new Set(world.direct);
	const paths = new Set(world.edges.map((e) => `${e.src}>${e.dst}`));
	const ids = new Map<string, Observation>();
	const posts = new Map<string, string[]>();
	const spoken = new Set<string>();
	const threadIds = new Set(log.threads.map((h) => h.id));
	const latest = new Map<string, number>();
	const priorRead = new Map<string, number>();
	for (const e of log.events) {
		shape("evento", e, `evento ${e.id}`);
		if (
			e.arm !== arm ||
			e.run !== run ||
			e.community !== homes.get(e.person) ||
			e.round > rounds ||
			e.seq !== ids.size + 1 ||
			ids.has(e.id)
		)
			throw new Error(`Evento fuera de su mundo o secuencia ${e.id}`);
		const parent = e.parent ? ids.get(e.parent) : undefined;
		if (e.parent && !parent) throw new Error(`Padre ausente ${e.id}`);
		if (e.thread !== null && !threadIds.has(e.thread))
			throw new Error(`Hilo ausente ${e.id}`);
		if (
			["read", "leave", "shift", "observe", "ignore", "intent"].includes(
				e.action,
			)
		) {
			if (
				!parent ||
				parent.person !== e.person ||
				parent.thread !== e.thread ||
				parent.round !== e.round
			)
				throw new Error(`Padre ajeno al recorrido ${e.id}`);
			const index = (STAGES as readonly string[]).indexOf(parent.stage ?? "");
			const next =
				parent.action === "read" && index >= 0 ? STAGES[index + 1] : undefined;
			if (e.action === "leave" && (!next || e.stage !== next))
				throw new Error(`Etapa de salida incoherente ${e.id}`);
			if (e.action === "read") {
				const expected = parent.action === "expose" ? "headline" : next;
				if (!expected || e.stage !== expected)
					throw new Error(`Lectura fuera de secuencia ${e.id}`);
				priorRead.set(e.id, latest.get(e.person) ?? 0);
				latest.set(e.person, e.stance);
			}
			if (e.action === "shift") {
				const before =
					parent.action === "read"
						? priorRead.get(parent.id)
						: latest.get(e.person);
				if (
					before === undefined ||
					!["expose", "read"].includes(parent.action) ||
					!crossed(before, e.stance) ||
					(parent.action === "read" && parent.stance !== e.stance)
				)
					throw new Error(`Cambio sin cruce válido ${e.id}`);
				latest.set(e.person, e.stance);
			}
			if (e.action === "observe" && e.reason === "reexposure")
				latest.set(e.person, e.stance);
			if (
				e.action === "intent" &&
				(parent.action !== "read" || parent.stage !== "cta")
			)
				throw new Error(`Intención fuera de etapa ${e.id}`);
		}
		if (e.action === "expose") {
			if (
				e.reason === "direct" &&
				(e.round !== 1 || !recipients.delete(e.person))
			)
				throw new Error("Destinatario inicial inesperado");
			if (
				e.reason === "social" &&
				(!parent ||
					parent.thread !== e.thread ||
					parent.round !== e.round - 1 ||
					!paths.has(`${parent.person}>${e.person}`))
			)
				throw new Error(`Entrega imposible ${e.id}`);
		}
		if (publication.has(e.action)) {
			if (!e.thread) throw new Error("Publicación sin hilo");
			const turn = JSON.stringify([e.round, e.person, e.thread]);
			if (spoken.has(turn)) throw new Error("Turno público duplicado");
			spoken.add(turn);
			if (
				e.action === "reply" &&
				(!parent ||
					!publication.has(parent.action) ||
					e.thread !== parent.thread)
			)
				throw new Error("Respuesta sin mensaje previo del hilo");
			const items = posts.get(e.thread) ?? [];
			items.push(e.id);
			posts.set(e.thread, items);
		}
		ids.set(e.id, e);
	}
	if (recipients.size) throw new Error("Faltan destinatarios iniciales");
	for (const h of log.threads) {
		shape("hilo", h);
		if (
			h.arm !== arm ||
			h.run !== run ||
			h.root !== h.posts[0] ||
			ids.get(h.root)?.community !== h.community ||
			JSON.stringify(posts.get(h.id)) !== JSON.stringify(h.posts)
		)
			throw new Error(`Hilo incoherente ${h.id}`);
		posts.delete(h.id);
	}
	if (posts.size) throw new Error("Hilo ausente");
	const metrics = summarize(log.events, world.people.length);
	if (metrics.missing_first) throw new Error("Faltan primeras decisiones");
	const diffusion = cascades(log.events);
	if (
		diffusion.roots !== log.threads.length ||
		diffusion.socialImpressions !== metrics.impressions - metrics.initial
	)
		throw new Error("No coinciden los hilos o las entregas sociales");
	const voices = log.blocks.map(({ round }) => {
		const candidates = log.events.filter(
			(e) => e.round === round && publication.has(e.action),
		);
		return {
			round,
			eligible: candidates.length,
			selected: chooseVoices(candidates),
		};
	});
	return { ...log, metrics, diffusion, voices, digest: eventHash(log.events) };
}

export function runPair(source: Scenario, seed: number, bridges = true) {
	const spec = scenario(source);
	const world = makeWorld(spec, seed, { bridges });
	const clone = cloneWorlds(world);
	const run = `n${seed}-${fingerprint({ world: world.hash, spec }).slice(0, 16)}`;
	const one = (arm: "A" | "B") =>
		verifyLog(
			runWorld(clone[arm], { ...spec, run }),
			arm,
			world,
			run,
			spec.rounds,
		);
	const logs =
		Number.parseInt(
			fingerprint({ seed, experiment: "order" }).slice(0, 2),
			16,
		) % 2
			? { B: one("B"), A: one("A") }
			: { A: one("A"), B: one("B") };
	if (
		spec.headlines.A === spec.headlines.B &&
		(logs.A.digest !== logs.B.digest ||
			fingerprint(logs.A.metrics) !== fingerprint(logs.B.metrics))
	)
		throw new Error("El control A/A divergió");
	return { run, seed, bridges, spec, world, A: logs.A, B: logs.B };
}
export type Pair = ReturnType<typeof runPair>;
const indicators = [
	"progress",
	"attention",
	"silence",
	"reach",
	"initial_intent_rate",
	"first_social_rate",
] as const;
type ArmData = Pick<Metrics, (typeof indicators)[number]>;
export interface RecordPair {
	seed: number;
	A?: ArmData;
	B?: ArmData;
	excluded?: string;
}
export function compare(pairs: readonly RecordPair[]) {
	if (new Set(pairs.map((p) => p.seed)).size !== pairs.length)
		throw new Error("Semilla repetida");
	return indicators.map((metric) => {
		const rows = pairs.map((p) => {
			const a = p.A?.[metric],
				b = p.B?.[metric];
			const valid =
				!p.excluded &&
				a != null &&
				b != null &&
				Number.isFinite(a) &&
				Number.isFinite(b);
			return valid
				? { seed: p.seed, A: a, B: b, delta_pp: 100 * (b - a), excluded: null }
				: {
						seed: p.seed,
						A: a ?? null,
						B: b ?? null,
						delta_pp: null,
						excluded: p.excluded || "Pareja incompleta o sin base",
					};
		});
		const deltas = rows.flatMap((row) =>
			row.delta_pp === null ? [] : [row.delta_pp],
		);
		return {
			metric,
			rows,
			median_pp: median(deltas),
			min_pp: deltas.length ? Math.min(...deltas) : null,
			max_pp: deltas.length ? Math.max(...deltas) : null,
			positive: deltas.filter((v) => v > 0).length,
			excluded: rows.length - deltas.length,
		};
	});
}
export function incomplete(pair: Pair) {
	for (const arm of ["A", "B"] as const) {
		const log = pair[arm];
		if (
			log.stopReason === "cancelled" ||
			log.stopReason === "budget" ||
			(log.stopReason === "max_rounds" &&
				log.blocks.length !== pair.spec.rounds) ||
			log.threads.some((t) => !t.closed)
		)
			return `${arm} incompleto · ${log.stopReason}`;
	}
	return undefined;
}
export const asRow = (pair: Pair): RecordPair => ({
	seed: pair.seed,
	excluded: incomplete(pair),
	A: pair.A.metrics,
	B: pair.B.metrics,
});
