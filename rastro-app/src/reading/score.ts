import type { corpus, Fragment } from "./corpus.ts";

type Chains = ReturnType<typeof corpus>["chains"];
type Dict = Record<string, unknown>;
function object(value: unknown): value is Dict {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function string(value: unknown) {
	return typeof value === "string" ? value : null;
}

export function evaluate(raw: string, expected: Chains, rows: Fragment[]) {
	const errors: string[] = [];
	let answer: Dict = {};
	try {
		const value: unknown = JSON.parse(raw.trim());
		if (object(value)) answer = value;
		else errors.push("Se esperaba un objeto JSON");
	} catch {
		errors.push("JSON inválido");
	}
	const index = new Map(rows.map((row) => [row.id, row]));
	const chains = expected.map((chain) => {
		const candidate = answer[chain.arm];
		const obj = object(candidate) ? candidate : {};
		if (!object(candidate)) errors.push(`Falta el objeto ${chain.arm}`);
		const verdict = string(obj.verdict);
		if (!["pierde", "conserva", "incierto"].includes(verdict ?? ""))
			errors.push(`Dictamen inválido en ${chain.arm}`);
		const links = chain.links.map((link) => {
			const item = obj[link.role];
			const citation = object(item) ? item : {};
			const id = string(citation.id);
			const quote = string(citation.quote);
			if (item !== null && (!id || !quote))
				errors.push(`Cita mal formada o ausente en ${chain.arm}/${link.role}`);
			const exact = id !== null && index.get(id)?.quote === quote;
			const correct = exact && id === link.id;
			return {
				role: link.role,
				id,
				quote,
				expectedId: link.id,
				expectedQuote: link.quote,
				parent: link.parent,
				available: index.has(link.id),
				exact,
				correct,
				falsePositive: item != null && !correct,
			};
		});
		const complete = verdict === chain.verdict && links.every((l) => l.correct);
		return {
			arm: chain.arm,
			headline: chain.headline,
			verdict,
			expectedVerdict: chain.verdict,
			complete,
			links,
		};
	});
	const links = chains.flatMap((c) => c.links);
	return {
		completeChains: chains.filter((c) => c.complete).length,
		totalChains: chains.length,
		availableChains: chains.filter((c) => c.links.every((l) => l.available))
			.length,
		correct: links.filter((l) => l.correct).length,
		total: links.length,
		available: links.filter((l) => l.available).length,
		falsePositives: links.filter((l) => l.falsePositive).length,
		chains,
		errors,
	};
}
