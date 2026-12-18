import type { Person } from "../world/person.ts";
import { draw, type DrawKey, RULES_VERSION } from "../world/random.ts";
import {
	affinity,
	assessment,
	attention,
	availability,
	bounded,
	clamp,
	continuation,
	crossed,
	derive,
	effort,
	friction,
	intention,
	NIMBO,
	type Signals,
	sigmoid,
} from "./rules.ts";

export const STAGES = [
	"headline",
	"value",
	"solution",
	"price",
	"cta",
] as const;
export type Stage = (typeof STAGES)[number];
export type Arm = "A" | "B";
export type EngineAction =
	| "expose"
	| "ignore"
	| "observe"
	| "read"
	| "leave"
	| "like"
	| "dislike"
	| "comment"
	| "criticize"
	| "ask"
	| "defend"
	| "reply"
	| "share"
	| "recommend"
	| "shift"
	| "intent";

export interface EngineEvent {
	id: string;
	run: string;
	arm: Arm;
	seq: number;
	round: number;
	person: string;
	community: string;
	action: EngineAction;
	stage: Stage | null;
	thread: string | null;
	parent: string | null;
	text: string;
	origin: "engine" | "template" | "savant" | "fixture";
	stance: number;
	reason: string;
}

interface Annotation {
	tags?: readonly string[];
	attributes?: readonly string[];
	need?: number;
	proof?: number;
}

export type FunnelContent = Record<Stage, string> & {
	priceMXN?: number;
	individual?: { match: number; readiness: number; availableMXN: number };
	// Fracciones entre 0 y 1. Su ausencia preserva las reglas históricas.
	message?: { clarity: number; proof: number; pressure: number };
	annotations?: Partial<Record<Stage, Annotation>>;
};

export interface FunnelInput {
	person: Person;
	seed: number;
	run: string;
	arm: Arm;
	round: number;
	startSeq: number;
	content: FunnelContent;
	signal?: number;
	source?: { parent: string; thread: string; anchor: string };
	repeat?: boolean;
	// Para ensayos de frontera. La ejecución ordinaria usa draw del mundo.
	random?: (key: DrawKey) => number;
}

export interface DecisionTrace {
	key: DrawKey;
	signals: Signals;
	logit: number | null;
	probability: number;
	u: number;
	passed: boolean;
}

export interface FunnelResult {
	events: EngineEvent[];
	trace: DecisionTrace[];
	read: boolean;
	lastRead: EngineEvent | null;
	stance: number;
	exposure: EngineEvent;
	decision: "read" | "observe" | "ignore";
	intent: boolean;
}

export function eventId(arm: Arm, seq: number) {
	if (!Number.isSafeInteger(seq) || seq < 1 || seq > 1_000_000)
		throw new RangeError("Secuencia de evento fuera de rango");
	return arm.toLowerCase() + seq;
}

function checkIdentifier(id: string) {
	if (typeof id !== "string" || !/^[a-z][a-z0-9_-]{0,39}$/.test(id))
		throw new Error("Identificador de evento o entidad inválido");
}

function alignment(values: readonly string[], attributes?: readonly string[]) {
	if (!attributes || !values.length) return NIMBO.neutral;
	return values.filter((v) => attributes.includes(v)).length / values.length;
}

// Solo se accede a la etapa que se acaba de alcanzar. Una salida evita por completo
// la lectura del texto, los atributos y el precio numérico de cualquier etapa oculta.
function reveal(
	content: FunnelContent,
	stage: Stage,
	person: Person,
	cost: number,
) {
	if (content.message) {
		const { clarity, proof, pressure } = content.message;
		const text = content[stage];
		const cta =
			stage === "cta"
				? text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
				: "";
		const urgent = /\b(hoy|ahora|ultima|ultimo|ya)\b/.test(cta);
		const commit =
			/\b(comprar|compra|pagar|paga|contratar|contrata|suscribirse|suscribete|reservar|reserva)\b/.test(
				cta,
			);
		const P = urgent ? pressure + 0.25 * (1 - pressure) : pressure;
		const resistance = P * person.modifiers.escepticismo;
		let L = cost;
		if (stage === "price") {
			const amount = content.priceMXN;
			if (amount === undefined || !Number.isFinite(amount) || amount < 0)
				throw Error("Precio de campaña inválido");
			L =
				amount === 0
					? 0
					: amount / (amount + (content.individual?.availableMXN ?? 200));
		}
		return {
			E:
				0.5 * effort(text) +
				0.3 * (1 - clarity) +
				0.1 * resistance +
				0.1 * Number(commit),
			F: content.individual?.match ?? 0.5,
			V: 0.5,
			N: 0.35 + 0.3 * clarity - 0.35 * resistance,
			Q: proof,
			L,
		};
	}
	const a = content.annotations?.[stage];
	return {
		E: effort(content[stage]),
		F: affinity(person, a?.tags),
		V: alignment(person.context.values, a?.attributes),
		N: bounded(a?.need ?? NIMBO.neutral),
		Q: bounded(a?.proof ?? NIMBO.neutral),
		L: stage === "price" ? friction(content.priceMXN ?? NIMBO.priceMXN) : cost,
	};
}

// Un recorrido por primera exposición. El coordinador R06 entrega una vez cada
// señal recurrente e indica repeat. Solo se publican cambios locales al terminar.
export function runFunnel(input: FunnelInput): FunnelResult {
	const { person, seed, run, arm, round, startSeq, source } = input;
	for (const id of [person.id, person.home, run]) checkIdentifier(id);
	if (arm !== "A" && arm !== "B") throw new Error("Variante inválida");
	if (!Number.isSafeInteger(round) || round < 1 || round > 50)
		throw new RangeError("Ronda fuera de rango");
	if (input.repeat && !source)
		throw new Error("Una repetición requiere una entrega social");
	if (source) {
		checkIdentifier(source.parent);
		checkIdentifier(source.thread);
		if (!source.anchor) throw new Error("Falta el ancla lógica de la entrega");
	}
	const events: EngineEvent[] = [];
	const trace: DecisionTrace[] = [];
	const state = { ...person.state };
	const fixed = {
		...derive(person),
		S: bounded(input.signal ?? 0, -1, 1),
		curiosity: bounded(person.modifiers.curiosidad),
		pressure: bounded(person.modifiers.presion_social),
		skepticism: bounded(person.modifiers.escepticismo),
		stress: bounded(state.estres),
	};
	let stance = bounded(person.memory.stance, -1, 1);
	let lastRead: EngineEvent | null = null;
	let intent = false;
	function emit(
		action: EngineAction,
		stage: Stage | null,
		parent: string | null,
		reason: string,
	): EngineEvent {
		const seq = startSeq + events.length;
		const ev: EngineEvent = {
			id: eventId(arm, seq),
			run,
			arm,
			seq,
			round,
			person: person.id,
			community: person.home,
			action,
			stage,
			thread: source?.thread ?? null,
			parent,
			text: "",
			origin: "engine",
			stance,
			reason,
		};
		events.push(ev);
		return ev;
	}
	const exposure = emit(
		"expose",
		source ? null : "headline",
		source?.parent ?? null,
		source ? "social" : "direct",
	);

	function finish(decision: FunnelResult["decision"]): FunnelResult {
		person.state.tiempo = state.tiempo;
		person.state.energia = state.energia;
		person.memory.stance = stance;
		return {
			events,
			trace,
			read: lastRead !== null,
			lastRead,
			stance,
			exposure,
			decision,
			intent,
		};
	}
	function attempt(
		stage: Stage,
		decision: string,
		signals: Signals,
		logit: number | null,
		blocked = false,
	) {
		const key: DrawKey = [
			seed,
			RULES_VERSION,
			round,
			person.id,
			stage,
			decision,
			source?.anchor ?? "direct",
			0,
		];
		const u = (input.random ?? draw)(key);
		if (!(u > 0 && u < 1))
			throw new RangeError("El sorteo debe estar en (0, 1)");
		const probability = blocked
			? 0
			: logit === null
				? 0.25 + 0.5 * signals.T
				: sigmoid(logit);
		const passed = u < probability;
		trace.push({ key, signals, logit, probability, u, passed });
		return passed;
	}
	if (input.repeat) {
		// Una señal nueva no concede por sí sola otra lectura del producto.
		const before = stance;
		stance = assessment(
			{
				...fixed,
				F: input.content.individual?.match ?? affinity(person),
				V: 0.5,
				N: 0.5,
				Q: 0.5,
				E: 0,
				L: 0,
				T: availability({ state }),
				stance,
			},
			false,
		);
		if (crossed(before, stance)) emit("shift", null, exposure.id, "revision");
		else emit("observe", null, exposure.id, "reexposure");
		return finish("observe");
	}

	let visible = reveal(input.content, "headline", person, 0);
	const signals = (): Signals => ({
		...fixed,
		...visible,
		stance,
		T: availability({ state }),
	});
	const initial = signals();
	const readiness = input.content.individual?.readiness ?? 0.5;
	if (
		!attempt(
			"headline",
			"atencion",
			initial,
			attention(initial) + 0.55 * (readiness - 0.5),
		)
	) {
		const observe = attempt("headline", "observar", initial, null);
		const decision = observe ? "observe" : "ignore";
		emit(decision, "headline", exposure.id, "attention");
		return finish(decision);
	}

	for (const stage of STAGES) {
		if (lastRead) {
			const current = signals();
			if (!attempt(stage, "continuar", current, continuation(current))) {
				emit("leave", stage, lastRead.id, "effort");
				break;
			}
			visible = reveal(input.content, stage, person, visible.L);
		}
		const before = stance;
		stance = assessment(signals(), lastRead === null);
		lastRead = emit(
			"read",
			stage,
			lastRead?.id ?? exposure.id,
			stage === "headline" ? "attention" : "continue",
		);
		if (crossed(before, stance)) emit("shift", null, lastRead.id, "revision");
		state.tiempo = clamp(state.tiempo - 0.04);
		state.energia = clamp(state.energia - 0.02);
	}
	if (lastRead?.stage === "cta") {
		const current = signals();
		// Barrera de gasto distinta de la postura. No genera un evento de
		// rechazo; conserva el sorteo y fija en cero la probabilidad efectiva.
		const blocked =
			input.content.individual !== undefined &&
			(input.content.priceMXN ?? 0) > input.content.individual.availableMXN;
		intent = attempt(
			"cta",
			"intencion",
			current,
			intention(current) - (input.content.message ? 0.4 * current.E : 0),
			blocked,
		);
		if (intent) emit("intent", "cta", lastRead.id, "synthetic");
	}
	return finish("read");
}
