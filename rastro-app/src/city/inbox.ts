import {
	byId,
	type CityEvent,
	CRITICISM,
	eventAt,
	type History,
	kindOf,
	SUPPORT,
	TEXT_ACTIONS,
} from "./history.ts";

// Corte temporal: todo evento con día <= day y, si se indica, secuencia <= seq.
export interface Cut {
	day: number;
	seq?: number;
}
export const within = (e: CityEvent, cut: Cut) =>
	e.round <= cut.day && (cut.seq === undefined || e.seq <= cut.seq);

const REACTIONS = new Set(["like", "dislike", "intent", "shift", "observe"]);
// Decisiones sociales posteriores a la lectura: voz o reacción pública.
const SOCIAL = new Set([...TEXT_ACTIONS, "like", "dislike"]);
const TRAJECTORY = new Set(["read", "leave", "ignore"]);

export interface Received {
	exposure: CityEvent;
	cause: "anuncio" | "social";
	// Publicación entregada (solo social) y su autor.
	post: CityEvent | null;
	// Recorrido sin voz que sigue a esta entrega (lectura, retiro, observación).
	trail: CityEvent[];
	// Decisiones sociales del mismo turno. Vacío = no respondió.
	responses: CityEvent[];
	joint: boolean;
}

export interface Inbox {
	person: string;
	received: Received[];
	published: { post: CityEvent; deliveries: CityEvent[] }[];
	reactions: CityEvent[];
	silent: Received[];
	// Postura sin voz: la última postura registrada en un evento sin texto.
	stance: number | null;
	firstContact: Received | null;
}

function descendants(h: History, id: string, cut: Cut, same: string) {
	const out: CityEvent[] = [];
	const stack = [...(h.children.get(id) ?? [])];
	while (stack.length) {
		const i = stack.shift() as number;
		const e = eventAt(h, i);
		if (!within(e, cut) || e.person !== same) continue;
		out.push(e);
		stack.push(...(h.children.get(e.id) ?? []));
	}
	return out.sort((a, b) => a.seq - b.seq);
}

// Consulta por persona sin barrer el mundo: solo su lista y sus hijos.
export function inboxOf(h: History, person: string, cut: Cut): Inbox {
	const own = (h.byPerson.get(person) ?? [])
		.map((i) => eventAt(h, i))
		.filter((e) => within(e, cut));
	const received: Received[] = [];
	const turns = new Map<number, Received[]>();
	for (const e of own) {
		if (e.action !== "expose") continue;
		const social = e.reason !== "direct" && e.parent !== null;
		const post = social && e.parent ? (byId(h, e.parent) ?? null) : null;
		const r: Received = {
			exposure: e,
			cause: social ? "social" : "anuncio",
			post,
			trail: descendants(h, e.id, cut, person).filter(
				(d) => !SOCIAL.has(d.action),
			),
			responses: [],
			joint: false,
		};
		received.push(r);
		const list = turns.get(e.round) ?? [];
		list.push(r);
		turns.set(e.round, list);
	}
	for (const e of own) {
		if (!SOCIAL.has(e.action)) continue;
		const turn = turns.get(e.round);
		// La decisión social del turno responde a la primera entrega del día.
		if (turn?.[0]) turn[0].responses.push(e);
	}
	for (const turn of turns.values()) {
		if (turn.length > 1) for (const r of turn) r.joint = true;
	}
	const published = own
		.filter((e) => kindOf(e) === "text")
		.map((post) => ({
			post,
			deliveries: (h.children.get(post.id) ?? [])
				.map((i) => eventAt(h, i))
				.filter((d) => d.action === "expose" && within(d, cut)),
		}));
	const reactions = own.filter((e) => REACTIONS.has(e.action));
	const quiet = own.filter(
		(e) => REACTIONS.has(e.action) || TRAJECTORY.has(e.action),
	);
	return {
		person,
		received,
		published,
		reactions,
		silent: received.filter((r) => r.responses.length === 0),
		stance: quiet.at(-1)?.stance ?? null,
		firstContact: received[0] ?? null,
	};
}

export interface Diffusion {
	thread: string;
	root: CityEvent | null;
	posts: CityEvent[];
	deliveries: CityEvent[];
	recipients: string[];
	// Acciones sin texto dentro del hilo.
	marks: CityEvent[];
	unanswered: CityEvent[];
	lastAuthor: string | null;
}

export function diffusion(h: History, thread: string, cut: Cut): Diffusion {
	const rows = (h.byThread.get(thread) ?? [])
		.map((i) => eventAt(h, i))
		.filter((e) => within(e, cut));
	const posts = rows.filter((e) => kindOf(e) === "text");
	const deliveries = rows.filter(
		(e) => e.action === "expose" && e.reason === "social",
	);
	const marks = rows.filter(
		(e) => e.action !== "expose" && kindOf(e) !== "text",
	);
	const repliedTurn = new Set(posts.map((p) => `${p.person}/${p.round}`));
	return {
		thread,
		root: posts[0] ?? null,
		posts,
		deliveries,
		recipients: [...new Set(deliveries.map((d) => d.person))],
		marks,
		unanswered: deliveries.filter(
			(d) => !repliedTurn.has(`${d.person}/${d.round}`),
		),
		lastAuthor: posts.at(-1)?.person ?? null,
	};
}

// Descendientes de una publicación en otras publicaciones, siguiendo entregas.
export function descendantsOfPost(h: History, id: string, cut: Cut) {
	const out: CityEvent[] = [];
	const queue = [id];
	const seen = new Set(queue);
	while (queue.length) {
		const cur = queue.shift() as string;
		for (const i of h.children.get(cur) ?? []) {
			const e = eventAt(h, i);
			if (!within(e, cut) || seen.has(e.id)) continue;
			seen.add(e.id);
			if (kindOf(e) === "text") out.push(e);
			if (e.action === "expose" || kindOf(e) === "text") queue.push(e.id);
		}
	}
	return out.sort((a, b) => a.seq - b.seq);
}

export const isSupport = (e: CityEvent) => SUPPORT.has(e.action);
export const isCriticism = (e: CityEvent) => CRITICISM.has(e.action);
