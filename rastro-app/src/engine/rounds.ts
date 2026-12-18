import {
	canonicalJSON,
	type DrawKey,
	draw,
	type Edge,
	type Person,
	RULES_VERSION,
	type World,
} from "../world/index.ts";
import { compare, sha256 } from "../world/random.ts";
import { bounded } from "./rules.ts";
import {
	type DecisionTrace,
	type EngineEvent,
	eventId,
	type FunnelContent,
	type FunnelResult,
	runFunnel,
	type Stage,
} from "./funnel.ts";
import {
	chooseSocial,
	type Delivery,
	influence,
	type Post,
	published,
	type Random,
	remember,
	type SocialChoice,
	schedule,
	socialWeights,
	template,
} from "./social.ts";

export interface WorldConfig {
	run: string;
	rounds: number;
	headlines: Record<World["arm"], string>;
	shared: Pick<FunnelContent, "value" | "solution" | "price" | "cta">;
	priceMXN?: number;
	// Solo campañas. Cada miembro directo tiene un único día reservado.
	directDays?: ReadonlyMap<string, number>;
	individuals?: ReadonlyMap<string, NonNullable<FunnelContent["individual"]>>;
	message?: FunnelContent["message"];
	signal?: AbortSignal;
	shouldStop?: (round: number) => "cancelled" | "budget" | undefined;
	// Permite probar los límites de atención y publicación con un sorteo controlado.
	random?: Random;
}

export interface EngineThread {
	id: string;
	run: string;
	arm: World["arm"];
	community: string;
	root: string;
	posts: string[];
	closed: boolean;
}

export interface SocialTrace {
	round: number;
	person: string;
	visible: string[];
	signal: number;
	choice?: {
		key: DrawKey;
		u: number;
		weights: [SocialChoice, number][];
		action: SocialChoice;
	};
}
export type StopReason = "max_rounds" | "inactive" | "cancelled" | "budget";

export interface RunResult {
	events: EngineEvent[];
	threads: EngineThread[];
	trace: DecisionTrace[];
	socialTrace: SocialTrace[];
	stopReason: StopReason;
	blocks: { round: number; count: number; hash: string }[];
	hash: string;
}

function indexEdges(edges: Edge[], members: Map<string, Person>) {
	const outgoing = new Map<string, Edge[]>(),
		pairs = new Set<string>();
	for (const edge of edges) {
		const id = `${edge.src}/${edge.dst}`;
		if (
			edge.src === edge.dst ||
			pairs.has(id) ||
			!members.has(edge.src) ||
			!members.has(edge.dst)
		)
			throw new Error("Arista de entrega inválida");
		pairs.add(id);
		const list = outgoing.get(edge.src) ?? [];
		list.push(edge);
		outgoing.set(edge.src, list);
	}
	return outgoing;
}

// Las entregas simultáneas cuentan como impresiones distintas. Su señal agregada
// se evalúa una sola vez, en el recorrido del mensaje que obtuvo más puntos.
function appendTurn(
	inbox: readonly Delivery[],
	result: FunnelResult,
	events: EngineEvent[],
) {
	if (inbox.length <= 1) {
		events.push(...result.events);
		return result.lastRead;
	}
	const first = result.exposure;
	events.push(first);
	const additional: EngineEvent[] = [];
	for (const { post } of inbox.slice(1)) {
		const seq = events.length + 1;
		const exposure: EngineEvent = {
			...first,
			seq,
			id: eventId(first.arm, seq),
			parent: post.event.id,
			thread: post.thread,
		};
		events.push(exposure);
		additional.push(exposure);
	}
	for (const exposure of additional) {
		const seq = events.length + 1;
		events.push({
			...exposure,
			seq,
			id: eventId(first.arm, seq),
			action: "observe",
			parent: exposure.id,
			reason: "joint_signal",
		});
	}
	// Solo se desplazan las decisiones locales. Los padres de las entregas
	// pertenecen a bloques anteriores y nunca entran en este mapa.
	const local = new Map<string, EngineEvent>();
	for (const decision of result.events.slice(1)) {
		const seq = events.length + 1;
		const parent = decision.parent;
		const current = {
			...decision,
			seq,
			id: eventId(first.arm, seq),
			parent: parent === null ? null : (local.get(parent)?.id ?? parent),
		};
		local.set(decision.id, current);
		events.push(current);
	}
	return result.lastRead ? local.get(result.lastRead.id) : null;
}

export function runWorld(world: World, config: WorldConfig): RunResult {
	const { seed, arm } = world;
	const { run, rounds, random = draw } = config;
	if (!Number.isInteger(rounds) || rounds < 1 || rounds > 50)
		throw new RangeError("Número de rondas inválido");
	if (world.version !== RULES_VERSION)
		throw new Error("Versión de mundo incompatible");
	if (!/^[a-z][a-z0-9_-]{0,39}$/.test(run))
		throw new Error("ID de ejecución inválido");
	const members = new Map(world.people.map((person) => [person.id, person]));
	const direct = new Set(world.direct);
	if (
		members.size !== world.people.length ||
		direct.size !== world.direct.length ||
		world.direct.some((id) => !members.has(id))
	)
		throw new Error("Población o exposición directa inválida");
	const byDay = new Map<number, string[]>();
	let lastDirect = 1;
	if (config.directDays && config.directDays.size !== direct.size)
		throw new Error("Calendario directo incompleto");
	for (const id of world.direct) {
		const day = config.directDays ? config.directDays.get(id) : 1;
		if (day === undefined || !Number.isInteger(day) || day < 1 || day > rounds)
			throw new Error("Día de entrega directa inválido");
		lastDirect = Math.max(lastDirect, day);
		const ids = byDay.get(day) ?? [];
		ids.push(id);
		byDay.set(day, ids);
	}
	if (config.individuals) {
		for (const person of world.people) {
			const value = config.individuals.get(person.id);
			if (
				!value ||
				!Number.isFinite(value.availableMXN) ||
				value.availableMXN < 0
			)
				throw new Error("Falta perfil o presupuesto individual");
			bounded(value.match);
			bounded(value.readiness);
		}
	}
	const outgoing = indexEdges(world.edges, members);
	if (config.message)
		for (const value of Object.values(config.message)) bounded(value);
	const content: FunnelContent = {
		...config.shared,
		headline: config.headlines[arm],
		priceMXN: config.priceMXN,
		message: config.message,
	};
	const events: EngineEvent[] = [],
		trace: DecisionTrace[] = [],
		socialTrace: SocialTrace[] = [];
	const threads = new Map<string, EngineThread>();
	const exposed = new Set<string>(),
		seenThreads = new Map<string, string>();
	const blocks: RunResult["blocks"] = [];
	let posts: Post[] = [],
		empty = 0,
		stopReason: StopReason = "max_rounds";
	let hash = sha256(
		canonicalJSON({
			run,
			arm,
			seed,
			world: world.hash,
			version: RULES_VERSION,
			content,
			directDays: config.directDays && Object.fromEntries(config.directDays),
			individuals: config.individuals && Object.fromEntries(config.individuals),
		}),
	);

	for (let round = 1; round <= rounds; round++) {
		const stop = config.signal?.aborted
			? "cancelled"
			: config.shouldStop?.(round);
		if (stop) {
			stopReason = stop;
			break;
		}
		const start = events.length;
		const pending = schedule(
			posts,
			outgoing,
			members,
			seenThreads,
			seed,
			round,
			random,
			config.individuals,
		);
		// El primer contacto de la cohorte es directo. Hasta entonces se
		// descartan las entregas sociales, sin registrarlas como impresiones.
		if (config.directDays)
			for (const id of pending.keys()) if (direct.has(id)) pending.delete(id);
		for (const id of byDay.get(round) ?? []) {
			direct.delete(id);
			pending.set(id, []);
		}
		posts = [];
		const changes = new Map<Person, Person>();
		for (const id of [...pending.keys()].sort(compare)) {
			const original = members.get(id),
				inbox = pending.get(id);
			if (!original || !inbox) throw new Error("Bandeja sin destinatario");
			const person: Person = {
				...original,
				state: { ...original.state },
				memory: structuredClone(original.memory),
			};
			changes.set(original, person);
			const prior = inbox[0]?.post;
			const signal = influence(inbox);
			const turn: SocialTrace = {
				round,
				person: id,
				signal,
				visible: inbox.map((d) => d.post.event.id),
			};
			socialTrace.push(turn);
			const result = runFunnel({
				person,
				seed,
				run,
				arm,
				round,
				content: config.individuals
					? {
							...content,
							individual: config.individuals.get(person.id),
						}
					: content,
				startSeq: events.length + 1,
				signal,
				repeat: exposed.has(id),
				random,
				source: prior
					? {
							parent: prior.event.id,
							thread: prior.thread,
							anchor: prior.anchor,
						}
					: undefined,
			});
			exposed.add(id);
			const lastRead = appendTurn(inbox, result, events);
			trace.push(...result.trace);
			// Una entrada nueva por contacto. El ID resuelve los empates del mismo turno.
			for (const { post } of [...inbox].sort((a, b) =>
				compare(a.post.event.id, b.post.event.id),
			)) {
				remember(person.memory.seen, post.event.id, 8);
				remember(person.memory.contacts, post.event.person, 4);
			}
			if (prior) person.memory.summary = prior.event.text;
			if (!lastRead?.stage) continue;
			const stage: Stage = lastRead.stage;
			const key: DrawKey = [
				seed,
				RULES_VERSION,
				round,
				id,
				stage,
				"accion",
				prior?.anchor ?? "direct",
				0,
			];
			const u = random(key),
				weights = socialWeights(person, Boolean(prior), content.message?.proof);
			const action = chooseSocial(weights, u);
			turn.choice = { key, u, weights, action };
			if (action === "silence") continue;
			const seq = events.length + 1;
			const thread =
				prior?.thread ?? (published(action) ? `h${eventId(arm, seq)}` : null);
			const text = published(action) ? template(action, content[stage]) : "";
			const event: EngineEvent = {
				id: eventId(arm, seq),
				run,
				arm,
				seq,
				round,
				person: id,
				community: person.home,
				action,
				stage: null,
				thread,
				parent: prior?.event.id ?? lastRead.id,
				text,
				origin: text ? "template" : "engine",
				stance: result.stance,
				reason: "social_choice",
			};
			events.push(event);
			if (!published(action) || !thread) continue;
			const history = threads.get(thread) ?? {
				id: thread,
				run,
				arm,
				community: person.home,
				root: event.id,
				posts: [],
				closed: false,
			};
			history.posts.push(event.id);
			threads.set(thread, history);
			remember(person.memory.own, event.id, 3);
			person.memory.summary = text;
			seenThreads.set(event.id, thread);
			// Una sola decisión pública por autor y turno en 0.1. El ordinal estable es 0.
			posts.push({
				event,
				thread,
				origin: history.community,
				anchor: `${id}/${round}/0`,
			});
		}
		const batch = events.slice(start);
		for (const event of batch) Object.freeze(event);
		hash = sha256(canonicalJSON({ round, previous: hash, events: batch }));
		blocks.push(Object.freeze({ round, count: batch.length, hash }));
		for (const [original, next] of changes) {
			original.memory = next.memory;
			original.state = next.state;
		}
		empty = posts.length ? 0 : empty + 1;
		if (empty >= 2 && round >= lastDirect) {
			stopReason = "inactive";
			break;
		}
	}
	const closed = stopReason === "max_rounds" || stopReason === "inactive";
	for (const thread of threads.values()) thread.closed = closed;
	return {
		events,
		threads: [...threads.values()],
		trace,
		socialTrace,
		stopReason,
		blocks,
		hash,
	};
}
