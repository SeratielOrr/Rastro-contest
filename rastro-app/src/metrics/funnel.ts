import { measureAudience, type AudienceEvent } from "./audience.ts";

export interface Observation extends AudienceEvent {
	stage: string | null;
	stance: number;
	thread: string | null;
	text: string;
}

export const stages = [
	"headline",
	"value",
	"solution",
	"price",
	"cta",
] as const;
export const publication = new Set([
	"comment",
	"criticize",
	"ask",
	"defend",
	"reply",
	"share",
	"recommend",
]);
export const rate = (numerator: number, denominator: number) =>
	denominator === 0 ? null : numerator / denominator;
export function median(values: number[]) {
	const sorted = [...values].sort((a, b) => a - b);
	const index = Math.floor(sorted.length / 2);
	const hi = sorted[index];
	if (hi === undefined) return null;
	return sorted.length % 2 ? hi : ((sorted[index - 1] ?? hi) + hi) / 2;
}

export function summarize(events: readonly Observation[], population: number) {
	const audience = measureAudience(events);
	const n = audience.unique_exposed;
	if (!Number.isSafeInteger(population) || population < n || population < 1)
		throw new Error("Población incompatible con el alcance");
	const seen = new Map<string, Observation>();
	const first = new Map<string, string>();
	const firstChoices = new Map<string, string>();
	const direct = new Set<string>();
	const stance = new Map<string, number>();
	const expressed = new Map<string, number>();
	const authors = new Set<string>();
	const relays = new Set<string>();
	const shifted = new Set<string>();
	const intent = new Set<string>();
	const evaluated = new Map<string, Set<number>>();
	const reads = new Map<string, Set<string>>();
	const leaves = new Map<string, Set<string>>();
	const depth = new Map<string, number>();
	for (const stage of stages) {
		reads.set(stage, new Set());
		leaves.set(stage, new Set());
	}
	let messages = 0;
	for (const e of events) {
		const p = e.person;
		const parent = e.parent === null ? undefined : seen.get(e.parent);
		seen.set(e.id, e);
		if (!Number.isFinite(e.stance) || Math.abs(e.stance) > 1)
			throw new Error("Postura inválida");
		if (e.action === "expose") {
			if (!first.has(p)) {
				first.set(p, e.id);
				if (e.reason === "direct") direct.add(p);
			}
			if (!stance.has(p)) stance.set(p, 0);
			continue;
		}
		if (
			["read", "observe", "ignore"].includes(e.action) &&
			e.parent === first.get(p)
		) {
			if (firstChoices.has(p)) throw new Error("Decisión inicial duplicada");
			firstChoices.set(p, e.action);
		}
		if (e.action === "read" || e.action === "shift") {
			const rounds = evaluated.get(p) ?? new Set<number>();
			rounds.add(e.round);
			evaluated.set(p, rounds);
			if (e.action === "shift") shifted.add(p);
		}
		if (e.action === "read" && e.stage) {
			const i = (stages as readonly string[]).indexOf(e.stage);
			const prev = stages[i - 1];
			if (i < 0 || (prev && !reads.get(prev)?.has(p)))
				throw new Error("Etapa de lectura sin antecedente");
			reads.get(e.stage)?.add(p);
			depth.set(p, Math.max(depth.get(p) ?? 0, i + 1));
		}
		if (e.action === "leave") {
			if (parent?.person !== p || parent.action !== "read" || !parent.stage)
				throw new Error("Salida sin lectura de origen");
			leaves.get(parent.stage)?.add(p);
		}
		if (e.action === "intent") {
			if (!reads.get("cta")?.has(p))
				throw new Error("Intención sin llamada a la acción");
			intent.add(p);
		}
		const posted = publication.has(e.action);
		if (posted || e.action === "like" || e.action === "dislike")
			expressed.set(p, e.stance);
		if (posted) {
			messages++;
			authors.add(p);
			if (e.action === "share" || e.action === "recommend") relays.add(p);
		}
		// Una reexposición se evalúa aun si el cambio no cruza ambos umbrales.
		// Las observaciones pasivas y los duplicados joint_signal no la sustituyen.
		if (
			posted ||
			(e.action === "observe" && e.reason === "reexposure") ||
			e.action === "read" ||
			e.action === "shift" ||
			e.action === "intent" ||
			e.action === "like" ||
			e.action === "dislike"
		)
			stance.set(p, e.stance);
	}
	function signs(values: Map<string, number>) {
		const all = [...values.values()];
		const positive = all.filter((s) => s >= 0.25).length;
		const negative = all.filter((s) => s <= -0.25).length;
		return { positive, negative, neutral: all.length - positive - negative };
	}
	const counts = signs(stance);
	const stagesRead = stages.map((stage, i) => {
		const readers = [...(reads.get(stage) ?? [])];
		const previous = stages[i - 1];
		const base = previous ? (reads.get(previous)?.size ?? 0) : n;
		const left = leaves.get(stage)?.size ?? 0;
		return {
			stage,
			readers: readers.length,
			initial: readers.filter((p) => direct.has(p)).length,
			denominator: base,
			retention: rate(readers.length, base),
			left,
			abandonment: rate(left, readers.length),
		};
	});
	const decisions = [...firstChoices.values()];
	const firstCount = (key: string) => decisions.filter((c) => c === key).length;
	const initialValue = stagesRead[1]?.initial ?? 0;
	const reevaluated = [...evaluated]
		.filter(([, rounds]) => rounds.size >= 2)
		.map(([p]) => p);
	const calls = reads.get("cta") ?? new Set<string>();
	const directIntent = [...intent].filter((p) => direct.has(p)).length;
	return {
		...audience,
		population,
		ignored_first: firstCount("ignore"),
		observed_first: firstCount("observe"),
		attended_first: firstCount("read"),
		missing_first: n - decisions.length,
		initial_headline_reads: stagesRead[0]?.initial ?? 0,
		initial_value_reads: initialValue,
		distinct_public_authors: authors.size,
		distinct_sharers: relays.size,
		public_messages: messages,
		intents: intent.size,
		read_headline: reads.get("headline")?.size ?? 0,
		read_value: reads.get("value")?.size ?? 0,
		read_solution: reads.get("solution")?.size ?? 0,
		read_price: reads.get("price")?.size ?? 0,
		read_cta: calls.size,
		price_conditional_intent: rate(intent.size, calls.size),
		shifts: shifted.size,
		positive_final: counts.positive,
		negative_final: counts.negative,
		neutral_final: counts.neutral,
		reevaluated: reevaluated.length,
		revision_rate: rate(
			reevaluated.filter((p) => shifted.has(p)).length,
			reevaluated.length,
		),
		reach: rate(n, population),
		attention: rate(firstCount("read"), n),
		silence: rate(audience.never_public, n),
		progress: rate(initialValue, direct.size),
		first_social_rate: rate(audience.first_social, n),
		public_stance: { ...signs(expressed), coverage: rate(expressed.size, n) },
		polarization: rate(4 * counts.positive * counts.negative, n * n),
		depth_median: median([...first.keys()].map((p) => depth.get(p) ?? 0)),
		direct_intents: directIntent,
		initial_intent_rate: rate(directIntent, direct.size),
		funnel: stagesRead,
	};
}
export type Metrics = ReturnType<typeof summarize>;
