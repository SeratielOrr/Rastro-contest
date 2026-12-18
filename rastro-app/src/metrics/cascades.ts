export interface CascadeEvent {
	id: string;
	run: string;
	arm: string;
	action: string;
	person: string;
	community: string;
	reason: string;
	seq: number;
	round: number;
	parent: string | null;
	thread: string | null;
}

export interface CascadeTree {
	root: string;
	messages: number;
	depth: number;
	impressions: number;
	recipients: number;
	crossRecipients: number;
}

export interface CascadeResult {
	roots: number;
	maxDepth: number;
	socialImpressions: number;
	trees: CascadeTree[];
}

const PUBLICATION_ACTIONS: ReadonlySet<string> = new Set<string>([
	"comment",
	"reply",
	"ask",
	"criticize",
	"defend",
	"recommend",
	"share",
]);

interface EventInfo {
	action: string;
	thread: string | null;
	root: string | null;
	depth: number | null;
	round: number;
	community: string;
}

export function cascades(events: readonly CascadeEvent[]): CascadeResult {
	const infoById = new Map<string, EventInfo>();
	const seenIds = new Set<string>();
	const treeByRoot = new Map<string, CascadeTree>();
	const recipientsByRoot = new Map<string, Set<string>>();
	const crossRecipientsByRoot = new Map<string, Set<string>>();
	const trees: CascadeTree[] = [];

	let previousSeq: number | null = null;
	let worldRun: string | null = null;
	let worldArm: string | null = null;
	let maxDepth = 0;
	let socialImpressions = 0;

	for (const event of events) {
		if (worldRun === null) {
			worldRun = event.run;
			worldArm = event.arm;
		} else if (event.run !== worldRun || event.arm !== worldArm) {
			throw new Error("Mundos mezclados");
		}

		if (seenIds.has(event.id)) {
			throw new Error("Id repetido");
		}
		seenIds.add(event.id);

		if (
			!Number.isSafeInteger(event.seq) ||
			event.seq < 1 ||
			!Number.isSafeInteger(event.round) ||
			event.round < 1
		) {
			throw new Error("Secuencia inválida");
		}
		if (previousSeq !== null && event.seq <= previousSeq) {
			throw new Error("Secuencia inválida");
		}
		previousSeq = event.seq;

		const parentInfo: EventInfo | undefined =
			event.parent === null ? undefined : infoById.get(event.parent);

		if (event.parent !== null && parentInfo === undefined) {
			throw new Error("Padre ausente o futuro");
		}

		let root: string | null = null;
		let depth: number | null = null;

		if (PUBLICATION_ACTIONS.has(event.action)) {
			if (event.thread === null) {
				throw new Error("Mensaje sin hilo");
			}

			let treeRoot: string;
			let messageDepth: number;

			if (
				parentInfo !== undefined &&
				PUBLICATION_ACTIONS.has(parentInfo.action)
			) {
				if (parentInfo.thread !== event.thread) {
					throw new Error("Enlace entre hilos");
				}
				if (parentInfo.root === null || parentInfo.depth === null) {
					throw new Error("Enlace entre hilos");
				}
				treeRoot = parentInfo.root;
				messageDepth = parentInfo.depth + 1;
			} else {
				treeRoot = event.id;
				messageDepth = 1;
			}

			let tree = treeByRoot.get(treeRoot);
			if (tree === undefined) {
				tree = {
					root: treeRoot,
					messages: 0,
					depth: 0,
					impressions: 0,
					recipients: 0,
					crossRecipients: 0,
				};
				treeByRoot.set(treeRoot, tree);
				recipientsByRoot.set(treeRoot, new Set<string>());
				crossRecipientsByRoot.set(treeRoot, new Set<string>());
				trees.push(tree);
			}

			tree.messages += 1;
			if (messageDepth > tree.depth) {
				tree.depth = messageDepth;
			}
			if (messageDepth > maxDepth) {
				maxDepth = messageDepth;
			}

			root = treeRoot;
			depth = messageDepth;
		} else if (event.action === "expose" && event.reason === "social") {
			if (
				parentInfo === undefined ||
				!PUBLICATION_ACTIONS.has(parentInfo.action)
			) {
				throw new Error("Entrega social inválida");
			}
			if (event.thread === null || parentInfo.thread !== event.thread) {
				throw new Error("Entrega social inválida");
			}
			if (!(parentInfo.round < event.round)) {
				throw new Error("Entrega social inválida");
			}
			if (parentInfo.root === null) {
				throw new Error("Entrega social inválida");
			}

			const treeRoot: string = parentInfo.root;
			const tree = treeByRoot.get(treeRoot);
			const recipients = recipientsByRoot.get(treeRoot);
			const crossRecipients = crossRecipientsByRoot.get(treeRoot);

			if (
				tree === undefined ||
				recipients === undefined ||
				crossRecipients === undefined
			) {
				throw new Error("Entrega social inválida");
			}

			socialImpressions += 1;
			tree.impressions += 1;
			recipients.add(event.person);
			if (event.community !== parentInfo.community) {
				crossRecipients.add(event.person);
			}
			tree.recipients = recipients.size;
			tree.crossRecipients = crossRecipients.size;
		}

		infoById.set(event.id, {
			action: event.action,
			thread: event.thread,
			root,
			depth,
			round: event.round,
			community: event.community,
		});
	}

	return {
		roots: trees.length,
		maxDepth,
		socialImpressions,
		trees,
	};
}
