export interface VoiceCandidate {
	id: string;
	arm: string;
	round: number;
	community: string;
	action: string;
	seq: number;
}

export function chooseVoices(
	rows: readonly VoiceCandidate[],
	limit: number = 12,
): string[] {
	if (!Number.isInteger(limit) || limit < 0 || limit > 12) {
		throw new Error("limit debe ser un entero entre 0 y 12.");
	}

	if (rows.length === 0) {
		return [];
	}

	const first: VoiceCandidate | undefined = rows[0];
	if (first === undefined) {
		return [];
	}

	const seenIds: Set<string> = new Set<string>();
	for (const row of rows) {
		if (!Number.isSafeInteger(row.round) || row.round < 1)
			throw new Error("Ronda inválida");
		if (row.arm !== first.arm) {
			throw new Error("No se pueden mezclar distintos valores de arm.");
		}
		if (row.round !== first.round) {
			throw new Error("No se pueden mezclar distintos valores de round.");
		}
		if (seenIds.has(row.id)) {
			throw new Error(`Id repetido: ${row.id}.`);
		}
		seenIds.add(row.id);
	}

	if (limit === 0) return [];
	const eligibleActions: ReadonlySet<string> = new Set<string>([
		"comment",
		"reply",
		"ask",
		"criticize",
		"defend",
		"share",
		"recommend",
	]);
	const highPriorityActions: ReadonlySet<string> = new Set<string>([
		"ask",
		"criticize",
		"reply",
	]);

	const groups: Map<string, VoiceCandidate[]> = new Map<
		string,
		VoiceCandidate[]
	>();
	for (const row of rows) {
		if (!eligibleActions.has(row.action)) {
			continue;
		}
		const group: VoiceCandidate[] | undefined = groups.get(row.community);
		if (group === undefined) {
			groups.set(row.community, [row]);
		} else {
			group.push(row);
		}
	}

	if (groups.size === 0) {
		return [];
	}

	const compareText: (a: string, b: string) => number = (
		a: string,
		b: string,
	): number => {
		if (a < b) {
			return -1;
		}
		if (a > b) {
			return 1;
		}
		return 0;
	};

	const compareSeq: (a: number, b: number) => number = (
		a: number,
		b: number,
	): number => {
		if (a < b) {
			return -1;
		}
		if (a > b) {
			return 1;
		}
		return 0;
	};

	const communities: string[] = Array.from(groups.keys()).sort(compareText);
	const orderedGroups: VoiceCandidate[][] = [];
	for (const community of communities) {
		const group: VoiceCandidate[] | undefined = groups.get(community);
		if (group === undefined) {
			continue;
		}
		const sortedGroup: VoiceCandidate[] = group.slice();
		sortedGroup.sort((a: VoiceCandidate, b: VoiceCandidate): number => {
			const aHigh: boolean = highPriorityActions.has(a.action);
			const bHigh: boolean = highPriorityActions.has(b.action);
			if (aHigh !== bHigh) {
				return aHigh ? -1 : 1;
			}
			const bySeq: number = compareSeq(a.seq, b.seq);
			if (bySeq !== 0) {
				return bySeq;
			}
			return compareText(a.id, b.id);
		});
		orderedGroups.push(sortedGroup);
	}

	const groupCount: number = orderedGroups.length;
	const rotation: number = Math.trunc(first.round - 1);
	const startIndex: number =
		((rotation % groupCount) + groupCount) % groupCount;
	const positions: number[] = new Array<number>(groupCount).fill(0);
	const selected: string[] = [];

	while (selected.length < limit) {
		let pickedInPass: boolean = false;
		for (
			let offset: number = 0;
			offset < groupCount && selected.length < limit;
			offset += 1
		) {
			const groupIndex: number = (startIndex + offset) % groupCount;
			const group: VoiceCandidate[] | undefined = orderedGroups[groupIndex];
			const position: number | undefined = positions[groupIndex];
			if (
				group === undefined ||
				position === undefined ||
				position >= group.length
			) {
				continue;
			}
			const candidate: VoiceCandidate | undefined = group[position];
			if (candidate === undefined) {
				continue;
			}
			positions[groupIndex] = position + 1;
			selected.push(candidate.id);
			pickedInPass = true;
		}
		if (!pickedInPass) {
			break;
		}
	}

	return selected;
}
