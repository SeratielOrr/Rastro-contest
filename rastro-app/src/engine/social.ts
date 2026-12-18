import type { Edge, Person } from "../world/index.ts";
import { compare, type DrawKey, RULES_VERSION } from "../world/random.ts";
import type { EngineEvent } from "./funnel.ts";
import { affinity, availability, bounded, clamp, derive } from "./rules.ts";

export type Random = (key: DrawKey) => number;
export type Publication =
	"comment" | "criticize" | "ask" | "reply" | "defend" | "share" | "recommend";
export type SocialChoice = Publication | "silence" | "like" | "dislike";
export const published = (choice: SocialChoice): choice is Publication =>
	choice !== "silence" && choice !== "like" && choice !== "dislike";

export interface Post {
	event: EngineEvent;
	thread: string;
	origin: string;
	anchor: string;
}
export interface Delivery {
	post: Post;
	weight: number;
	score: number;
	probability: number;
	u: number;
}

export function socialWeights(
	person: Person,
	prior: boolean,
	proof = 0.5,
): [SocialChoice, number][] {
	const { D, C } = derive(person);
	const T = availability(person);
	const stance = bounded(person.memory.stance, -1, 1);
	const pos = Math.max(stance, 0),
		neg = Math.max(-stance, 0);
	const weights: [SocialChoice, number][] = [
		["silence", 3],
		["like", pos],
		["dislike", neg],
		["comment", 0.4 * T],
		["criticize", D * neg],
		["ask", bounded(person.modifiers.curiosidad) * (1 - bounded(proof))],
		["reply", prior ? D * T : 0],
		["defend", prior ? pos * D : 0],
		["share", C * Math.abs(stance)],
		["recommend", C * pos],
	];
	return weights.filter(([, weight]) => weight > 0);
}

export function chooseSocial(
	weights: readonly [SocialChoice, number][],
	u: number,
): SocialChoice {
	if (!(u >= 0 && u < 1))
		throw new RangeError("Sorteo social fuera de intervalo");
	const sum = weights.reduce((prev, [, weight]) => prev + weight, 0);
	let end = 0;
	for (const [name, weight] of weights) {
		end += weight;
		if (u < end / sum) return name;
	}
	throw new Error("Pesos sociales inválidos");
}

export function brief(text: string) {
	const letters = Array.from(text.trim());
	return letters.length > 240
		? `${letters.slice(0, 239).join("")}…`
		: letters.join("");
}

// La plantilla se construye solo con texto ya visible. Nunca consulta el resto del anuncio.
export function template(action: Publication, seen: string) {
	const lines: Record<Publication, string> = {
		comment: "Me llamó la atención esto",
		criticize: "Esto no termina de convencerme",
		ask: "¿Cómo funcionaría esto en mi caso?",
		reply: "Yo entendí lo siguiente",
		defend: "Creo que vale la pena tener en cuenta esta parte",
		share: "Les paso lo que leí",
		recommend: "Esto podría servirnos",
	};
	return brief(`${lines[action]} «${seen}»`);
}

export function remember(list: string[], id: string, limit: number) {
	const old = list.indexOf(id);
	if (old >= 0) list.splice(old, 1);
	list.push(id);
	if (list.length > limit) list.splice(0, list.length - limit);
}

// El origen es la comunidad del hilo raíz aunque una voz lo haya difundido desde otra.
export function selectInbox(candidates: readonly Delivery[]) {
	const ranked = [...candidates].sort(
		(a, b) => b.score - a.score || compare(a.post.anchor, b.post.anchor),
	);
	const origins = new Set<string>(),
		threads = new Set<string>();
	const inbox: Delivery[] = [];
	for (const delivery of ranked) {
		const { origin, thread } = delivery.post;
		if (origins.has(origin) || threads.has(thread)) continue;
		inbox.push(delivery);
		origins.add(origin);
		threads.add(thread);
		if (inbox.length === 3) break;
	}
	return inbox;
}

export function influence(inbox: readonly Delivery[]) {
	const authors = new Set<string>();
	let sum = 0,
		total = 0;
	for (const { post, weight } of inbox) {
		if (authors.has(post.event.person)) continue;
		authors.add(post.event.person);
		sum += weight * post.event.stance;
		total += weight;
	}
	return total ? clamp(sum / total, -1, 1) : 0;
}

export function schedule(
	posts: readonly Post[],
	edges: ReadonlyMap<string, readonly Edge[]>,
	members: ReadonlyMap<string, Person>,
	seenThreads: ReadonlyMap<string, string>,
	seed: number,
	round: number,
	random: Random,
	individuals?: ReadonlyMap<string, { match: number }>,
) {
	const pending = new Map<string, Delivery[]>();
	const pairs = new Set<string>();
	for (const post of posts) {
		if (post.event.round !== round - 1)
			throw new Error("Publicación fuera del ciclo de entrega");
		for (const edge of edges.get(post.event.person) ?? []) {
			const person = members.get(edge.dst);
			if (!person || person.id === post.event.person)
				throw new Error("Destino social inválido");
			const pair = `${post.event.id}/${edge.dst}`;
			if (pairs.has(pair)) continue;
			pairs.add(pair);
			const F = individuals?.get(person.id)?.match ?? affinity(person),
				weight = bounded(edge.weight, 0.01, 1);
			const known = [...person.memory.seen, ...person.memory.own].some(
				(id) => seenThreads.get(id) === post.thread,
			);
			const probability = clamp(weight * (0.25 + 0.55 * F + (known ? 0 : 0.2)));
			const draw = (name: string) =>
				random([
					seed,
					RULES_VERSION,
					round,
					edge.dst,
					"social",
					name,
					post.anchor,
					0,
				]);
			const u = draw("entrega");
			if (u >= probability) continue;
			const score = 0.5 * F + 0.3 * weight + 0.2 * draw("prioridad");
			const list = pending.get(edge.dst) ?? [];
			list.push({ post, weight, score, probability, u });
			pending.set(edge.dst, list);
		}
	}
	for (const [id, list] of pending) pending.set(id, selectInbox(list));
	return pending;
}
