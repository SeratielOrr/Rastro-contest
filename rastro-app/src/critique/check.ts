export interface Reading {
	verdict: string;
	findings: readonly Finding[];
}

export interface Finding {
	arm: string;
	fact_id: string;
	claim: string;
	path: readonly string[];
	counterevidence: readonly string[];
	alternative: string;
	next_test: string;
}

export interface CitedEvent {
	id: string;
	arm: string;
	run: string;
	action: string;
	seq: number;
	round: number;
	thread: string | null;
	parent: string | null;
}

const PUBLICATION_ACTIONS: ReadonlySet<string> = new Set<string>([
	"comment",
	"reply",
	"ask",
	"criticize",
	"defend",
	"share",
	"recommend",
]);

function assertNonEmpty(value: string, field: string): void {
	if (value.trim().length === 0) {
		throw new Error(`El campo ${field} del hallazgo no puede estar vacío`);
	}
}

function resolveCitedEvent(
	id: string,
	arm: string,
	eventsById: ReadonlyMap<string, CitedEvent>,
	allowedIds: ReadonlySet<string>,
): CitedEvent {
	if (!allowedIds.has(id)) {
		throw new Error(`ID citado no permitido: ${id}`);
	}
	const event: CitedEvent | undefined = eventsById.get(id);
	if (event === undefined) {
		throw new Error(`ID citado inexistente: ${id}`);
	}
	if (!PUBLICATION_ACTIONS.has(event.action)) {
		throw new Error(`El evento citado no es una publicación: ${id}`);
	}
	if (event.arm !== arm) {
		throw new Error(`El evento citado no pertenece al brazo ${arm}: ${id}`);
	}
	if (event.thread === null) {
		throw new Error(`El evento citado no tiene hilo: ${id}`);
	}
	return event;
}

export function checkReading(
	report: Reading,
	events: readonly CitedEvent[],
	facts: readonly string[],
	allowed: readonly string[],
): void {
	const eventsById: Map<string, CitedEvent> = new Map<string, CitedEvent>();
	let run: string | undefined;
	for (const event of events) {
		if (eventsById.has(event.id)) {
			throw new Error(`ID de evento duplicado: ${event.id}`);
		}
		eventsById.set(event.id, event);
		if (run === undefined) {
			run = event.run;
		} else if (event.run !== run) {
			throw new Error(
				`Los eventos mezclan runs distintos: ${run} y ${event.run}`,
			);
		}
	}

	const hasFindings: boolean = report.findings.length > 0;
	if (report.verdict !== (hasFindings ? "evidence" : "insufficient")) {
		throw new Error("Veredicto incompatible con los hallazgos");
	}

	const knownFacts: ReadonlySet<string> = new Set<string>(facts);
	const allowedIds: ReadonlySet<string> = new Set<string>(allowed);

	for (const finding of report.findings) {
		if (finding.arm !== "A" && finding.arm !== "B") {
			throw new Error(`Brazo inválido en el hallazgo: ${finding.arm}`);
		}
		if (!knownFacts.has(finding.fact_id)) {
			throw new Error(`Hecho desconocido: ${finding.fact_id}`);
		}
		assertNonEmpty(finding.claim, "claim");
		assertNonEmpty(finding.alternative, "alternative");
		assertNonEmpty(finding.next_test, "next_test");

		if (finding.path.length < 2) {
			throw new Error("El path del hallazgo debe tener al menos dos IDs");
		}

		const seenInPath: Set<string> = new Set<string>();
		let previous: CitedEvent | undefined;
		for (const id of finding.path) {
			if (seenInPath.has(id)) {
				throw new Error(`ID repetido en el path: ${id}`);
			}
			seenInPath.add(id);
			const event: CitedEvent = resolveCitedEvent(
				id,
				finding.arm,
				eventsById,
				allowedIds,
			);
			if (previous !== undefined) {
				if (event.parent !== previous.id) {
					throw new Error(
						`El evento ${id} no apunta al anterior mediante parent`,
					);
				}
				if (event.thread !== previous.thread) {
					throw new Error(`El evento ${id} no comparte hilo con el anterior`);
				}
				if (event.seq <= previous.seq) {
					throw new Error(
						`El evento ${id} no aumenta seq respecto del anterior`,
					);
				}
				if (event.round <= previous.round) {
					throw new Error(
						`El evento ${id} no aumenta round respecto del anterior`,
					);
				}
			}
			previous = event;
		}

		for (const id of finding.counterevidence) {
			resolveCitedEvent(id, finding.arm, eventsById, allowedIds);
		}
	}
}
