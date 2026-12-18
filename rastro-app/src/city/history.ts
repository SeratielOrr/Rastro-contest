export interface CityEvent {
	id: string;
	run: string;
	arm: "A" | "B";
	seq: number;
	round: number;
	person: string;
	community: string;
	action: string;
	stage: string | null;
	thread: string | null;
	parent: string | null;
	text: string;
	origin: string;
	stance: number;
	reason: string;
}

export type Kind = "exposure" | "reading" | "decision" | "text" | "revision";

export const TEXT_ACTIONS = new Set([
	"comment",
	"criticize",
	"ask",
	"defend",
	"reply",
	"share",
	"recommend",
]);
export const SUPPORT = new Set(["like", "defend", "recommend"]);
export const CRITICISM = new Set(["dislike", "criticize"]);

export function kindOf(e: Pick<CityEvent, "action">): Kind {
	if (e.action === "expose") return "exposure";
	if (e.action === "read") return "reading";
	if (e.action === "shift") return "revision";
	if (TEXT_ACTIONS.has(e.action)) return "text";
	return "decision";
}

export class HistoryError extends Error {}

// Contrato de la historia (C03). Un índice por ejecución y variante.
export interface History {
	run: string;
	arm: "A" | "B";
	days: number;
	events: readonly CityEvent[];
	kinds: readonly Kind[];
	pos: ReadonlyMap<string, number>;
	byPerson: ReadonlyMap<string, readonly number[]>;
	children: ReadonlyMap<string, readonly number[]>;
	byThread: ReadonlyMap<string, readonly number[]>;
	// dayEnd[d] = cantidad de eventos con día <= d.
	dayEnd: readonly number[];
}

export function indexHistory(
	events: readonly CityEvent[],
	expected: { run: string; arm: "A" | "B"; days: number },
): History {
	const pos = new Map<string, number>();
	const byPerson = new Map<string, number[]>();
	const children = new Map<string, number[]>();
	const byThread = new Map<string, number[]>();
	const kinds: Kind[] = [];
	const dayEnd = new Array<number>(expected.days + 1).fill(0);
	const push = (m: Map<string, number[]>, k: string, i: number) => {
		const list = m.get(k);
		if (list) list.push(i);
		else m.set(k, [i]);
	};
	let lastSeq = 0,
		lastRound = 1;
	for (const [i, e] of events.entries()) {
		const where = `evento ${e.id ?? i}`;
		if (e.run !== expected.run || e.arm !== expected.arm)
			throw new HistoryError(`${where}: ejecución o variante ajena`);
		if (pos.has(e.id)) throw new HistoryError(`${where}: ID repetido`);
		if (!Number.isInteger(e.seq) || e.seq <= lastSeq)
			throw new HistoryError(`${where}: secuencia fuera de orden`);
		if (
			!Number.isInteger(e.round) ||
			e.round < lastRound ||
			e.round > expected.days
		)
			throw new HistoryError(`${where}: día fuera de orden`);
		if (e.parent !== null) {
			const p = pos.get(e.parent);
			// Un padre futuro todavía no está indexado: se rechaza igual que uno inexistente.
			if (p === undefined)
				throw new HistoryError(`${where}: padre inexistente o futuro`);
			const parent = events[p];
			if (parent?.thread && e.thread && parent.thread !== e.thread)
				throw new HistoryError(`${where}: hilo distinto del de su padre`);
			push(children, e.parent, i);
		}
		const kind = kindOf(e);
		if (kind === "text" && (!e.text || !e.thread))
			throw new HistoryError(`${where}: publicación sin texto o sin hilo`);
		if (kind !== "text" && e.text)
			throw new HistoryError(`${where}: texto en una acción sin voz`);
		lastSeq = e.seq;
		lastRound = e.round;
		pos.set(e.id, i);
		kinds.push(kind);
		push(byPerson, e.person, i);
		if (e.thread) push(byThread, e.thread, i);
	}
	let k = 0;
	for (let d = 0; d <= expected.days; d++) {
		while (k < events.length && (events[k]?.round ?? 0) <= d) k++;
		dayEnd[d] = k;
	}
	return {
		run: expected.run,
		arm: expected.arm,
		days: expected.days,
		events,
		kinds,
		pos,
		byPerson,
		children,
		byThread,
		dayEnd,
	};
}

export const visible = (h: History, i: number, day: number) =>
	i < (h.dayEnd[day] ?? h.events.length);

export function eventAt(h: History, i: number) {
	const e = h.events[i];
	if (!e) throw new HistoryError("Posición fuera del registro");
	return e;
}
export function byId(h: History, id: string) {
	const i = h.pos.get(id);
	return i === undefined ? undefined : h.events[i];
}
